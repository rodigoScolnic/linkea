import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const targetSchema = z.object({ targetId: z.string().uuid() });

router.post("/", requireAuth, async (req, res, next) => {
  try {
    const { targetId } = targetSchema.parse(req.body);
    if (targetId === req.user.id) return res.status(400).json({ error: "No podés bloquear tu propia cuenta." });
    const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
    if (!target) return res.status(404).json({ error: "La cuenta no existe." });
    await prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId: req.user.id, blockedId: targetId } },
      create: { blockerId: req.user.id, blockedId: targetId },
      update: {}
    });
    res.status(201).json({ success: true });
  } catch (error) { next(error); }
});

router.delete("/:targetId", requireAuth, async (req, res, next) => {
  try {
    const { targetId } = targetSchema.parse({ targetId: req.params.targetId });
    await prisma.userBlock.deleteMany({ where: { blockerId: req.user.id, blockedId: targetId } });
    res.json({ success: true });
  } catch (error) { next(error); }
});

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const blocks = await prisma.userBlock.findMany({
      where: { blockerId: req.user.id },
      select: { blockedId: true, createdAt: true, blocked: { select: { username: true, accountType: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json({ blocks });
  } catch (error) { next(error); }
});

export default router;
