import { Router } from "express";
import express from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const institutionTypes = ["Teatro", "Compañía", "Conservatorio", "Coro", "Agencia", "Otra"];
const imageTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const institutionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(institutionTypes),
  description: z.string().trim().max(1000).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  website: z.string().trim().max(255).nullable().optional().transform((value) => {
    if (!value) return null;
    const normalized = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    try { return new URL(normalized).toString(); } catch { return value; }
  }).refine((value) => {
    if (value === null) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Ingresá una dirección web válida."),
  specialties: z.array(z.string().trim().min(1).max(60)).max(20).default([])
});

async function requireInstitution(userId) {
  return prisma.user.findFirst({
    where: { id: userId, accountType: "INSTITUTION" },
    select: { id: true }
  });
}

router.get("/", requireAuth, async (req, res, next) => {
  try {
    if (!await requireInstitution(req.user.id)) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const institutionProfile = await prisma.institutionProfile.findUnique({ where: { userId: req.user.id } });
    res.json({ institutionProfile });
  } catch (error) { next(error); }
});

router.put("/", requireAuth, async (req, res, next) => {
  try {
    if (!await requireInstitution(req.user.id)) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const data = institutionSchema.parse(req.body);
    const institutionProfile = await prisma.institutionProfile.upsert({
      where: { userId: req.user.id },
      create: { ...data, userId: req.user.id },
      update: data
    });
    res.json({ institutionProfile });
  } catch (error) { next(error); }
});

router.put("/logo", requireAuth, express.raw({ type: Object.keys(imageTypes), limit: "5mb" }), async (req, res, next) => {
  try {
    if (!await requireInstitution(req.user.id)) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const contentType = req.headers["content-type"]?.split(";")[0]?.trim();
    const extension = imageTypes[contentType];
    if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: "Seleccioná un logo JPG, PNG o WEBP de hasta 5 MB." });
    }
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "linkea-avatars";
    if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: "Falta configurar el almacenamiento de archivos." });

    const filePath = `${req.user.id}/institution/logo-${randomUUID()}.${extension}`;
    const uploadResponse = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filePath}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey, "Content-Type": contentType, "x-upsert": "true" },
      body: req.body
    });
    if (!uploadResponse.ok) {
      const details = await uploadResponse.json().catch(() => null);
      console.error("Supabase institution logo upload error:", details || uploadResponse.statusText);
      return res.status(502).json({ error: "No se pudo guardar el logo." });
    }
    const logoUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${filePath}`;
    const institutionProfile = await prisma.institutionProfile.update({
      where: { userId: req.user.id },
      data: { logoUrl }
    });
    res.json({ logoUrl, institutionProfile });
  } catch (error) {
    if (error.status === 413) return res.status(413).json({ error: "El logo supera los 5 MB permitidos." });
    next(error);
  }
});

router.delete("/logo", requireAuth, async (req, res, next) => {
  try {
    if (!await requireInstitution(req.user.id)) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const institutionProfile = await prisma.institutionProfile.update({
      where: { userId: req.user.id },
      data: { logoUrl: null }
    });
    res.json({ institutionProfile });
  } catch (error) { next(error); }
});

export default router;
