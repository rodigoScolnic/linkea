import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./db.js";
import { setIO } from "./realtime.js";
import { getUserEntitlements } from "./services/user-entitlements.js";

const participantFilter = (userId) => ({
  OR: [
    { match: { is: { OR: [{ userAId: userId }, { userBId: userId }] } } },
    { invitation: { is: { OR: [{ institutionId: userId }, { talentId: userId }] } } }
  ]
});

async function getConversationForUser(conversationId, userId) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, ...participantFilter(userId) },
    include: {
      match: { select: { userAId: true, userBId: true } },
      invitation: { select: { institutionId: true, talentId: true } }
    }
  });
  if (!conversation) return null;
  const otherId = getOtherParticipant(conversation, userId);
  if (otherId && await prisma.userBlock.findFirst({
    where: { OR: [{ blockerId: userId, blockedId: otherId }, { blockerId: otherId, blockedId: userId }] }
  })) return null;
  return conversation;
}

function getOtherParticipant(conversation, userId) {
  if (conversation.match) {
    return conversation.match.userAId === userId
      ? conversation.match.userBId
      : conversation.match.userAId;
  }
  if (conversation.invitation) {
    return conversation.invitation.institutionId === userId
      ? conversation.invitation.talentId
      : conversation.invitation.institutionId;
  }
  return null;
}

const onlineSocketCounts = new Map();
async function getContactIds(userId) {
  const rows = await prisma.conversation.findMany({ where: participantFilter(userId), select: { match: { select: { userAId: true, userBId: true } }, invitation: { select: { institutionId: true, talentId: true } } } });
  return [...new Set(rows.map((row) => row.match ? (row.match.userAId === userId ? row.match.userBId : row.match.userAId) : row.invitation ? (row.invitation.institutionId === userId ? row.invitation.talentId : row.invitation.institutionId) : null).filter(Boolean))];
}
export function initializeSocket(server) {
  const allowedOrigins = [...new Set([
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    ...(process.env.FRONTEND_URL || "").split(",").map((origin) => origin.trim()).filter(Boolean)
  ])];

  const io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No autorizado."));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (!payload.sub) return next(new Error("Sesión inválida."));
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, suspendedAt: true, passwordChangedAt: true }
      });
      if (!user || user.suspendedAt) return next(new Error("La cuenta no está habilitada para conectarse."));
      if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
        return next(new Error("La sesión venció. Iniciá sesión nuevamente."));
      }
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error("La sesión no es válida o venció."));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId;
    socket.join(`user:${userId}`);
    const previousCount = onlineSocketCounts.get(userId) || 0;
    onlineSocketCounts.set(userId, previousCount + 1);
    getContactIds(userId).then((ids) => {
      socket.emit('presence:snapshot', { userIds: ids.filter((id) => (onlineSocketCounts.get(id) || 0) > 0) });
      if (!previousCount) ids.forEach((id) => io.to(`user:${id}`).emit('presence:update', { userId, online: true }));
    }).catch(() => {});

    socket.on("conversation:join", async (payload, acknowledge = () => {}) => {
      try {
        const parsed = z.object({ conversationId: z.string().uuid() }).parse(payload);
        const conversation = await getConversationForUser(parsed.conversationId, userId);
        if (!conversation) return acknowledge({ ok: false, error: "Conversación no encontrada." });
        socket.join(`conversation:${parsed.conversationId}`);
        const otherId = getOtherParticipant(conversation, userId);
        socket.emit("presence:conversation", { userId: otherId, online: Boolean(otherId && (onlineSocketCounts.get(otherId) || 0) > 0) });
        acknowledge({ ok: true });
      } catch {
        acknowledge({ ok: false, error: "No pudimos abrir esta conversación." });
      }
    });

    socket.on("conversation:leave", (payload) => {
      const parsed = z.object({ conversationId: z.string().uuid() }).safeParse(payload);
      if (parsed.success) socket.leave(`conversation:${parsed.conversationId}`);
    });

    socket.on('typing:start', async (payload) => {
      const parsed = z.object({ conversationId: z.string().uuid() }).safeParse(payload);
      if (!parsed.success) return;
      const room = `conversation:${parsed.data.conversationId}`;
      if (!socket.rooms.has(room) || !await getConversationForUser(parsed.data.conversationId, userId)) return;
      socket.to(room).emit('typing:update', { conversationId: parsed.data.conversationId, userId, isTyping: true });
    });
    socket.on('typing:stop', (payload) => {
      const parsed = z.object({ conversationId: z.string().uuid() }).safeParse(payload);
      if (!parsed.success) return;
      const room = `conversation:${parsed.data.conversationId}`;
      if (socket.rooms.has(room)) socket.to(room).emit('typing:update', { conversationId: parsed.data.conversationId, userId, isTyping: false });
    });
    socket.on("message:send", async (payload, acknowledge = () => {}) => {
      try {
        const parsed = z.object({
          conversationId: z.string().uuid(),
          content: z.string().trim().min(1).max(2000)
        }).parse(payload);
        const room = `conversation:${parsed.conversationId}`;
        const conversation = await getConversationForUser(parsed.conversationId, userId);
        if (!conversation) return acknowledge({ ok: false, error: "Conversación no encontrada." });
        const recipientId = getOtherParticipant(conversation, userId);
        if (!recipientId) return acknowledge({ ok: false, error: "No se pudo identificar al destinatario." });

        const senderResult = await getUserEntitlements(userId);
        const [sender, recipient] = await Promise.all([
          prisma.user.findUnique({ where: { id: userId }, select: { id: true, suspendedAt: true } }),
          prisma.user.findUnique({ where: { id: recipientId }, select: { id: true, accountType: true, suspendedAt: true } })
        ]);
        if (!senderResult || !sender || sender.suspendedAt || !recipient || recipient.suspendedAt) {
          return acknowledge({ ok: false, error: "No se pudo validar a los participantes." });
        }

        if (
          senderResult.user.accountType === "TALENT"
          && recipient.accountType === "INSTITUTION"
          && !senderResult.entitlements.limits.canInitiateInstitutionChats
        ) {
          const institutionInvited = conversation.invitation?.institutionId === recipientId;
          const institutionAlreadyMessaged = institutionInvited || await prisma.message.findFirst({
            where: { conversationId: parsed.conversationId, senderId: recipientId },
            select: { id: true }
          });
          if (!institutionAlreadyMessaged) {
            return acknowledge({
              ok: false,
              code: "PREMIUM_REQUIRED",
              error: "Con el plan gratuito podés responder a instituciones que te escriban primero. Premium te permite iniciar la conversación."
            });
          }
        }

        const roomSockets = await io.in(room).fetchSockets();
        const recipientInRoom = roomSockets.some((connectedSocket) => connectedSocket.data.userId === recipientId);
        const deliveredAt = recipientInRoom ? new Date() : null;
        const result = await prisma.$transaction(async (tx) => {
          const message = await tx.message.create({
            data: {
              conversationId: parsed.conversationId,
              senderId: userId,
              content: parsed.content,
              deliveredAt
            },
            include: { sender: { select: { id: true, username: true } } }
          });
          const notification = await tx.notification.create({
            data: {
              recipientId,
              actorId: userId,
              type: "CHAT_MESSAGE",
              title: "Nuevo mensaje",
              message: parsed.content.length > 120
                ? `${parsed.content.slice(0, 117)}...`
                : parsed.content,
              link: `/home/mensajes?conversationId=${encodeURIComponent(parsed.conversationId)}`
            }
          });
          return { message, notification };
        });

        io.to(room).emit("message:new", result.message);
        if (result.message.deliveredAt) io.to(room).emit("messages:delivered", { conversationId: parsed.conversationId, messageId: result.message.id, deliveredAt: result.message.deliveredAt.toISOString() });
        io.to(`user:${recipientId}`).emit("notification:new", result.notification);
        acknowledge({ ok: true, message: result.message });
      } catch (error) {
        acknowledge({
          ok: false,
          error: error?.issues?.[0]?.message || "No pudimos enviar el mensaje."
        });
      }
    });

    socket.on("conversation:read", async (payload, acknowledge = () => {}) => {
      try {
        const parsed = z.object({ conversationId: z.string().uuid() }).parse(payload);
        const room = `conversation:${parsed.conversationId}`;
        if (!socket.rooms.has(room)) return acknowledge({ ok: false, error: "Conversación no abierta." });
        const conversation = await getConversationForUser(parsed.conversationId, userId);
        if (!conversation) return acknowledge({ ok: false, error: "Conversación no encontrada." });
        const now = new Date();
        await prisma.message.updateMany({
          where: {
            conversationId: parsed.conversationId,
            senderId: { not: userId },
            readAt: null
          },
          data: { readAt: now }
        });
        io.to(room).emit("messages:read", {
          conversationId: parsed.conversationId,
          readerId: userId,
          readAt: now.toISOString()
        });
        acknowledge({ ok: true });
      } catch {
        acknowledge({ ok: false, error: "No pudimos marcar los mensajes como leídos." });
      }
    });
    socket.on('disconnect', async () => {
      const count = Math.max(0, (onlineSocketCounts.get(userId) || 1) - 1);
      if (count) { onlineSocketCounts.set(userId, count); return; }
      onlineSocketCounts.delete(userId);
      socket.rooms.forEach((room) => {
        if (room.startsWith('conversation:')) io.to(room).emit('typing:update', { conversationId: room.slice('conversation:'.length), userId, isTyping: false });
      });
      try {
        const ids = await getContactIds(userId);
        ids.forEach((id) => io.to(`user:${id}`).emit('presence:update', { userId, online: false }));
      } catch { /* Presence is best-effort. */ }
    });
  });

  setIO(io);
  return io;
}
