import { prisma } from "../db.js";

export async function requireAdmin(req, res, next) {
  try {
    const configured = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
    if (!configured.length) return res.status(503).json({ error: "El panel administrativo todavía no está configurado." });
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } });
    if (!user || !configured.includes(user.email.toLowerCase())) {
      return res.status(403).json({ error: "No tenés permisos para acceder al panel administrativo." });
    }
    next();
  } catch (error) { next(error); }
}
