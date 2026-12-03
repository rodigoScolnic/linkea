import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/admin.js";
import { getIO } from "../realtime.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/overview", async (req, res, next) => {
  try {
    const [users, talents, institutions, pendingVerifications, openReports, suspendedUsers] = await Promise.all([
      prisma.user.count(), prisma.user.count({ where: { accountType: "TALENT" } }),
      prisma.user.count({ where: { accountType: "INSTITUTION" } }),
      prisma.institutionProfile.count({ where: { verificationStatus: "PENDING" } }),
      prisma.userReport.count({ where: { status: "OPEN" } }),
      prisma.user.count({ where: { suspendedAt: { not: null } } })
    ]);
    res.json({ overview: { users, talents, institutions, pendingVerifications, openReports, suspendedUsers } });
  } catch (error) { next(error); }
});

router.get("/institutions", async (req, res, next) => {
  try {
    const institutions = await prisma.institutionProfile.findMany({
      where: { verificationStatus: req.query.status ? String(req.query.status) : "PENDING" },
      include: { user: { select: { id: true, email: true, username: true, createdAt: true } } },
      orderBy: { verificationRequestedAt: "asc" }, take: 100
    });
    res.json({ institutions });
  } catch (error) { next(error); }
});

router.patch("/institutions/:id/verification", async (req, res, next) => {
  try {
    const data = z.object({ decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().max(1000).optional().nullable() }).parse(req.body);
    const institution = await prisma.institutionProfile.findUnique({ where: { id: req.params.id } });
    if (!institution) return res.status(404).json({ error: "Institución no encontrada." });
    const updated = await prisma.institutionProfile.update({
      where: { id: institution.id },
      data: {
        verificationStatus: data.decision, isVerified: data.decision === "APPROVED",
        verificationReviewedAt: new Date(), verificationNote: data.note || null
      },
      include: { user: { select: { id: true, username: true, email: true } } }
    });
    await prisma.notification.create({
      data: {
        recipientId: updated.userId, type: "APPLICATION_UPDATE",
        title: data.decision === "APPROVED" ? "Institución verificada" : "Solicitud de verificación revisada",
        message: data.decision === "APPROVED" ? "Tu institución ya cuenta con la insignia de verificación." : (data.note || "Tu solicitud fue rechazada. Podés corregir los datos y volver a solicitarla.")
      }
    });
    res.json({ institution: updated });
  } catch (error) { next(error); }
});

router.get("/users", async (req, res, next) => {
  try {
    const search = String(req.query.q || "").trim();
    const users = await prisma.user.findMany({
      where: search ? { OR: [{ email: { contains: search, mode: "insensitive" } }, { username: { contains: search, mode: "insensitive" } }] } : {},
      select: {
        id: true, email: true, username: true, accountType: true, createdAt: true,
        emailVerifiedAt: true, suspendedAt: true, suspensionReason: true,
        profile: { select: { displayName: true } },
        institutionProfile: { select: { name: true, isVerified: true, verificationStatus: true } }
      },
      orderBy: { createdAt: "desc" }, take: 100
    });
    res.json({ users });
  } catch (error) { next(error); }
});

router.patch("/users/:id/suspension", async (req, res, next) => {
  try {
    const data = z.object({ suspended: z.boolean(), reason: z.string().max(500).optional().nullable() }).parse(req.body);
    if (req.params.id === req.user.id) return res.status(400).json({ error: "No podés suspender tu propia cuenta." });
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { suspendedAt: data.suspended ? new Date() : null, suspensionReason: data.suspended ? (data.reason || "Cuenta suspendida por administración.") : null },
      select: { id: true, username: true, email: true, suspendedAt: true, suspensionReason: true }
    });
    if (data.suspended) getIO()?.in(`user:${user.id}`).disconnectSockets(true);
    res.json({ user });
  } catch (error) { next(error); }
});

router.get("/reports", async (req, res, next) => {
  try {
    const reports = await prisma.userReport.findMany({
      where: req.query.status ? { status: String(req.query.status) } : { status: { in: ["OPEN", "REVIEWING"] } },
      include: {
        author: { select: { id: true, username: true, email: true } },
        target: { select: { id: true, username: true, email: true, accountType: true, suspendedAt: true, profile: { select: { displayName: true } }, institutionProfile: { select: { name: true } } } }
      },
      orderBy: { createdAt: "asc" }, take: 100
    });
    res.json({ reports });
  } catch (error) { next(error); }
});

router.patch("/reports/:id", async (req, res, next) => {
  try {
    const data = z.object({ status: z.enum(["REVIEWING", "RESOLVED", "DISMISSED"]), adminNote: z.string().max(1000).optional().nullable() }).parse(req.body);
    const report = await prisma.userReport.update({ where: { id: req.params.id }, data });
    res.json({ report });
  } catch (error) { next(error); }
});

export default router;
