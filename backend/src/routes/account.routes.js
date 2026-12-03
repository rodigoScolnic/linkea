import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { actionUrl, issueEmailActionToken, sendActionEmail } from "../services/email.service.js";

const router = Router();
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

router.post("/verification/request", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: "Usuario no encontrado." });
    if (user.emailVerifiedAt) return res.json({ success: true, alreadyVerified: true });
    const token = await issueEmailActionToken(user.id, "VERIFY_EMAIL");
    const url = actionUrl("/verify-email", token);
    const sent = await sendActionEmail({ to: user.email, subject: "Verificá tu correo en Linkea", html: `<p>Hola,</p><p>Confirmá tu correo para proteger tu cuenta de Linkea.</p><p><a href="${url}">Verificar mi correo</a></p><p>El enlace vence en 24 horas.</p>` });
    if (!sent) return res.status(503).json({ error: "No está configurado el envío de correos. Contactá al equipo de Linkea." });
    res.json({ success: true });
  } catch (error) { next(error); }
});

router.post("/verification/resend", async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email().max(254) }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user && !user.emailVerifiedAt) {
      const token = await issueEmailActionToken(user.id, "VERIFY_EMAIL");
      const url = actionUrl("/verify-email", token);
      await sendActionEmail({ to: user.email, subject: "Verificá tu correo en Linkea", html: `<p>Confirmá tu correo para activar tu cuenta.</p><p><a href="${url}">Verificar mi correo</a></p>` });
    }
    res.json({ success: true, message: "Si la cuenta necesita verificación, enviamos un nuevo enlace." });
  } catch (error) { next(error); }
});

router.post("/verification/confirm", async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string().min(20) }).parse(req.body);
    const action = await prisma.emailActionToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!action || action.purpose !== "VERIFY_EMAIL" || action.usedAt || action.expiresAt < new Date()) return res.status(400).json({ error: "El enlace no es válido o venció. Solicitá uno nuevo." });
    await prisma.$transaction([
      prisma.user.update({ where: { id: action.userId }, data: { emailVerifiedAt: new Date() } }),
      prisma.emailActionToken.update({ where: { id: action.id }, data: { usedAt: new Date() } })
    ]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

router.post("/password/forgot", async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email().max(254) }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Always return the same response to avoid disclosing registered email addresses.
    if (user) {
      const token = await issueEmailActionToken(user.id, "RESET_PASSWORD");
      const url = actionUrl("/reset-password", token);
      const sent = await sendActionEmail({ to: user.email, subject: "Restablecé tu contraseña de Linkea", html: `<p>Recibimos un pedido para cambiar tu contraseña.</p><p><a href="${url}">Crear una nueva contraseña</a></p><p>El enlace vence en una hora. Si no fuiste vos, ignorá este mensaje.</p>` });
      if (!sent) return res.status(503).json({ error: "No está configurado el envío de correos. Contactá al equipo de Linkea." });
    }
    res.json({ success: true, message: "Si el correo está registrado, vas a recibir un enlace para restablecer la contraseña." });
  } catch (error) { next(error); }
});

router.post("/password/reset", async (req, res, next) => {
  try {
    const { token, password } = z.object({ token: z.string().min(20), password: z.string().min(8).max(72) }).parse(req.body);
    const action = await prisma.emailActionToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!action || action.purpose !== "RESET_PASSWORD" || action.usedAt || action.expiresAt < new Date()) return res.status(400).json({ error: "El enlace no es válido o venció. Solicitá uno nuevo." });
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: action.userId }, data: { passwordHash, passwordChangedAt: new Date() } }),
      prisma.emailActionToken.update({ where: { id: action.id }, data: { usedAt: new Date() } }),
      prisma.emailActionToken.updateMany({ where: { userId: action.userId, purpose: "RESET_PASSWORD", usedAt: null }, data: { usedAt: new Date() } })
    ]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

router.post("/reports", requireAuth, async (req, res, next) => {
  try {
    const data = z.object({ targetId: z.string().uuid(), reason: z.enum(["Perfil falso", "Acoso o conducta inapropiada", "Información engañosa", "Spam", "Otro"]), details: z.string().max(1500).optional().nullable() }).parse(req.body);
    if (data.targetId === req.user.id) return res.status(400).json({ error: "No podés denunciar tu propia cuenta." });
    const target = await prisma.user.findUnique({ where: { id: data.targetId }, select: { id: true } });
    if (!target) return res.status(404).json({ error: "La cuenta denunciada no existe." });
    const recent = await prisma.userReport.count({ where: { authorId: req.user.id, targetId: data.targetId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
    if (recent) return res.status(429).json({ error: "Ya enviaste una denuncia sobre esta cuenta en las últimas 24 horas." });
    const report = await prisma.userReport.create({ data: { authorId: req.user.id, targetId: data.targetId, reason: data.reason, details: data.details || null } });
    res.status(201).json({ report: { id: report.id, status: report.status } });
  } catch (error) { next(error); }
});

export default router;
