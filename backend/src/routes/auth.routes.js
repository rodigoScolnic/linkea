import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { VOCAL_REGISTERS } from "../constants/vocal-registers.js";
import { actionUrl, issueEmailActionToken, sendActionEmail } from "../services/email.service.js";
import { TALENT_INTERESTS } from "../constants/talent-interests.js";
import { hasValidFileSignature } from "../utils/file-signature.js";
import { randomUUID } from "node:crypto";

const router = Router();
const vocalRegisters = VOCAL_REGISTERS;
const institutionTypes = ["Teatro", "Compañía", "Conservatorio", "Coro", "Agencia", "Otra"];

const genders = ["Masculino", "Femenino", "Prefiero no contestar"];
const experiences = ["Estudiante", "Amateur", "Semiprofesional", "Profesional"];
const imageTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const registerSchema = z.object({
  accountType: z.enum(["TALENT", "INSTITUTION"]),
  email: z.string().trim().email().max(254),
  username: z.string().trim().min(3).max(30).transform((value) => value.normalize("NFC").replace(/\s+/gu, " ").toLocaleLowerCase("es")).refine((value) => /^[\p{L}\p{M}\p{N}_. -]+$/u.test(value), "Usá letras, números, espacios, tildes, puntos o guiones."),
  password: z.string().min(8).max(72),
  photoBase64: z.string().min(100).max(7_000_000),
  photoMimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  displayName: z.string().trim().min(2).max(60).optional(),
  vocalRegister: z.enum(vocalRegisters).optional(),
  gender: z.enum(genders).optional(),
  bio: z.string().trim().min(20).max(500).optional(),
  city: z.string().trim().min(2).max(100),
  experience: z.enum(experiences).optional(),
  interests: z.array(z.enum(TALENT_INTERESTS)).min(1).max(5).optional(),
  languages: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  repertoire: z.array(z.string().trim().min(1).max(120)).max(100).optional().default([]),
  institutionName: z.string().trim().min(2).max(100).optional(),
  institutionType: z.enum(institutionTypes).optional(),
  description: z.string().trim().min(20).max(1000).optional(),
  country: z.string().trim().min(2).max(100).optional(),
  website: z.string().trim().max(255).optional().nullable(),
  specialties: z.array(z.string().trim().min(1).max(60)).min(1).max(20).optional()
}).superRefine((data, ctx) => {
  if (data.accountType === "TALENT") {
    for (const field of ["displayName", "vocalRegister", "gender", "bio", "experience", "interests"]) {
      if (data[field] === undefined || data[field] === "") ctx.addIssue({ code: "custom", path: [field], message: "Este campo es obligatorio." });
    }
  } else {
    for (const field of ["institutionName", "institutionType", "description", "country", "specialties"]) {
      if (data[field] === undefined || data[field] === "") ctx.addIssue({ code: "custom", path: [field], message: "Este campo es obligatorio." });
    }
  }
});

const loginSchema = z.object({ identifier: z.string().min(1), password: z.string().min(1) });
const tokenFor = user => jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
const safeUser = ({ passwordHash, ...user }) => ({ ...user, isAdmin: (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).includes(String(user.email || "").toLowerCase()) });

const userIncludes = {
  profile: { include: { media: { orderBy: { createdAt: "desc" } } } },
  institutionProfile: { include: { media: { orderBy: { createdAt: "desc" } } } }
};

router.post("/register", async (req, res, next) => {
  let createdUserId = null;
  try {
    const data = registerSchema.parse(req.body);
    const imageBuffer = Buffer.from(data.photoBase64, "base64");
    const extension = imageTypes[data.photoMimeType];
    if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024 || !hasValidFileSignature(data.photoMimeType, imageBuffer)) {
      return res.status(400).json({ error: "La foto debe ser una imagen JPG, PNG o WEBP válida de hasta 5 MB." });
    }
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "linkea-avatars";
    if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: "El almacenamiento de fotos no está configurado." });

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        username: data.username,
        passwordHash,
        accountType: data.accountType,
        ...(data.accountType === "TALENT"
          ? { profile: { create: {
              displayName: data.displayName, vocalRegister: data.vocalRegister, gender: data.gender,
              bio: data.bio, city: data.city, country: data.country || null, experience: data.experience,
              interests: data.interests, languages: data.languages, repertoire: data.repertoire
            } } }
          : { institutionProfile: { create: {
              name: data.institutionName, type: data.institutionType, description: data.description,
              city: data.city, country: data.country, website: data.website || null, specialties: data.specialties
            } } })
      },
      include: userIncludes
    });
    createdUserId = user.id;
    const folder = data.accountType === "TALENT" ? "profile" : "institution";
    const fileName = data.accountType === "TALENT" ? "avatar" : "logo";
    const filePath = `${user.id}/${folder}/${fileName}-${randomUUID()}.${extension}`;
    const uploadResponse = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filePath}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey, "Content-Type": data.photoMimeType, "x-upsert": "true" },
      body: imageBuffer
    });
    if (!uploadResponse.ok) {
      const details = await uploadResponse.json().catch(() => null);
      console.error("Registration profile image upload error:", details || uploadResponse.statusText);
      await prisma.user.delete({ where: { id: user.id } });
      createdUserId = null;
      return res.status(502).json({ error: "No se pudo guardar la foto de perfil. Intentá nuevamente." });
    }
    const photoUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${filePath}`;
    const updatedUser = data.accountType === "TALENT"
      ? await prisma.user.update({ where: { id: user.id }, data: { profile: { update: { photoUrl } } }, include: userIncludes })
      : await prisma.user.update({ where: { id: user.id }, data: { institutionProfile: { update: { logoUrl: photoUrl } } }, include: userIncludes });
    const actionToken = await issueEmailActionToken(user.id, "VERIFY_EMAIL");
    const verificationUrl = actionUrl("/verify-email", actionToken);
    const emailSent = await sendActionEmail({ to: user.email, subject: "Verificá tu correo en Linkea", html: `<p>¡Bienvenido/a a Linkea!</p><p>Confirmá tu correo para activar tu cuenta.</p><p><a href="${verificationUrl}">Verificar mi correo</a></p><p>El enlace vence en 24 horas.</p>` });
    res.status(201).json({ user: safeUser(updatedUser), requiresEmailVerification: true, emailSent });
  } catch (error) {
    if (createdUserId) {
      try { await prisma.user.delete({ where: { id: createdUserId } }); } catch (cleanupError) { console.error("Registration cleanup error:", cleanupError); }
    }
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { identifier, password } = loginSchema.parse(req.body);
    const value = identifier.trim().normalize("NFC").replace(/\s+/gu, " ").toLocaleLowerCase("es");
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: value }, { username: value }] },
      include: userIncludes
    });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Usuario o contraseña incorrectos." });
    }
    if (user.suspendedAt) return res.status(403).json({ error: "Tu cuenta está suspendida. Contactá al equipo de Linkea." });
    if (!user.emailVerifiedAt) return res.status(403).json({ code: "EMAIL_NOT_VERIFIED", error: "Verificá tu correo antes de iniciar sesión." });
    res.json({ user: safeUser(user), token: tokenFor(user) });
  } catch (error) { next(error); }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true, email: true, username: true, accountType: true, createdAt: true, emailVerifiedAt: true,
        profile: { include: { media: { orderBy: { createdAt: "desc" } } } },
        institutionProfile: { include: { media: { orderBy: { createdAt: "desc" } } } }
      }
    });
    if (!user) return res.status(404).json({ error: "Usuario no encontrado." });
    res.json({ user: { ...user, isAdmin: (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).includes(user.email.toLowerCase()) } });
  } catch (error) { next(error); }
});

export default router;
