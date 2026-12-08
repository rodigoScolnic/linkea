import { Router } from "express";
import express from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { hasValidFileSignature } from "../utils/file-signature.js";

const router = Router();
const institutionTypes = ["Teatro", "Compañía", "Conservatorio", "Coro", "Agencia", "Otra"];
const imageTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const mediaTypes = { ...imageTypes, "video/mp4": "mp4", "video/webm": "webm" };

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

router.post("/verification", requireAuth, async (req, res, next) => {
  try {
    if (!await requireInstitution(req.user.id)) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const data = z.object({ message: z.string().trim().min(20).max(1000), website: z.string().url().max(255).optional().nullable() }).parse(req.body);
    const institutionProfile = await prisma.institutionProfile.update({ where: { userId: req.user.id }, data: { verificationStatus: "PENDING", verificationMessage: data.message, verificationWebsite: data.website || null, verificationRequestedAt: new Date(), verificationReviewedAt: null, verificationNote: null, isVerified: false } });
    res.status(201).json({ institutionProfile });
  } catch (error) { next(error); }
});

router.get("/", requireAuth, async (req, res, next) => {
  try {
    if (!await requireInstitution(req.user.id)) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const institutionProfile = await prisma.institutionProfile.findUnique({ where: { userId: req.user.id }, include: { media: { orderBy: { createdAt: "desc" } } } });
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
    if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0 || !hasValidFileSignature(contentType, req.body)) {
      return res.status(400).json({ error: "Seleccioná un logo JPG, PNG o WEBP válido de hasta 5 MB." });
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


router.post("/media", requireAuth, express.raw({ type: Object.keys(mediaTypes), limit: "50mb" }), async (req, res, next) => {
  try {
    const institution = await prisma.institutionProfile.findUnique({ where: { userId: req.user.id } });
    if (!institution) return res.status(403).json({ error: "Esta sección es exclusiva para instituciones." });
    const contentType = req.headers["content-type"]?.split(";")[0]?.trim();
    const extension = mediaTypes[contentType];
    if (!extension || !Buffer.isBuffer(req.body) || !req.body.length || !hasValidFileSignature(contentType, req.body)) return res.status(400).json({ error: "Formato no válido. Usá archivos JPG, PNG, WEBP, MP4 o WEBM válidos." });
    const isVideo = contentType.startsWith("video/");
    const type = isVideo ? "video" : "image";
    const limit = isVideo ? 5 : 10;
    const used = await prisma.institutionMedia.count({ where: { type, institutionProfileId: institution.id } });
    if (used >= limit) return res.status(429).json({ code: isVideo ? "VIDEO_LIMIT" : "PHOTO_LIMIT", error: `Tu plan permite hasta ${limit} ${isVideo ? "videos" : "fotos"} en el perfil institucional.` });
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "linkea-avatars";
    if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: "Falta configurar el almacenamiento." });
    const filePath = `${req.user.id}/institution/media/${randomUUID()}.${extension}`;
    const uploadResponse = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filePath}`, { method: "POST", headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey, "Content-Type": contentType, "x-upsert": "true" }, body: req.body });
    if (!uploadResponse.ok) return res.status(502).json({ error: "No se pudo guardar el archivo." });
    const url = `${supabaseUrl}/storage/v1/object/public/${bucket}/${filePath}`;
    const media = await prisma.institutionMedia.create({ data: { institutionProfileId: institution.id, url, type, fileName: req.headers["x-file-name"] || null } });
    return res.status(201).json({ media });
  } catch (error) { if (error.status === 413) return res.status(413).json({ error: "El archivo supera los 50 MB permitidos." }); next(error); }
});

router.delete("/media/:id", requireAuth, async (req, res, next) => {
  try {
    const media = await prisma.institutionMedia.findFirst({ where: { id: req.params.id, institutionProfile: { userId: req.user.id } } });
    if (!media) return res.status(404).json({ error: "Archivo no encontrado." });
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "linkea-avatars";
    const marker = `/storage/v1/object/public/${bucket}/`;
    const filePath = media.url.split(marker)[1];
    if (filePath && supabaseUrl && serviceKey) await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filePath}`, { method: "DELETE", headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey } });
    await prisma.institutionMedia.delete({ where: { id: media.id } });
    res.json({ success: true });
  } catch (error) { next(error); }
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
