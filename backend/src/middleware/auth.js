import jwt from "jsonwebtoken";
import { prisma } from "../db.js";

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Tenés que iniciar sesión." });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, suspendedAt: true, passwordChangedAt: true } });
    if (!user) return res.status(401).json({ error: "La sesión no es válida o venció." });
    if (user.suspendedAt) return res.status(403).json({ error: "Tu cuenta está suspendida. Contactá al equipo de Linkea." });
    if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) return res.status(401).json({ error: "Tu contraseña cambió. Iniciá sesión nuevamente." });
    req.user = { id: user.id };
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") return res.status(401).json({ error: "La sesión no es válida o venció." });
    next(error);
  }
}