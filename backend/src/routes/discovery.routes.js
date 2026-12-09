import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { VOCAL_REGISTERS } from "../constants/vocal-registers.js";
import { TALENT_INTERESTS } from "../constants/talent-interests.js";

const router = Router();
const vocalRegisters = VOCAL_REGISTERS;
const visibleTalent = (user) => user?.profile ? { ...user, profile: { ...user.profile, interests: (user.profile.interests || []).filter((item) => TALENT_INTERESTS.includes(item)) } } : user;

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const take = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
    const skip = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
    const currentUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { accountType: true }
    });
    if (!currentUser) return res.status(404).json({ error: "Usuario no encontrado." });
    const category = req.query.category === "INSTITUTION" ? "INSTITUTION" : "TALENT";
    const blockFilter = { NOT: { OR: [
      { blocksMade: { some: { blockedId: req.user.id } } },
      { blocksReceived: { some: { blockerId: req.user.id } } }
    ] } };
    const isInstitution = currentUser.accountType === "INSTITUTION";
    const { vocalRegister, city, country, gender, experience, language, interest } = req.query;

    if (category === "INSTITUTION") {
      const institutionWhere = {};
      if (city?.trim()) institutionWhere.city = { contains: city.trim(), mode: "insensitive" };
      if (country?.trim()) institutionWhere.country = { contains: country.trim(), mode: "insensitive" };
      if (req.query.institutionType?.trim()) institutionWhere.type = req.query.institutionType.trim();
      if (req.query.specialty?.trim()) institutionWhere.specialties = { has: req.query.specialty.trim() };
      if (req.query.verified === "true") institutionWhere.isVerified = true;
      if (req.query.verified === "false") institutionWhere.isVerified = false;
      const foundInstitutions = await prisma.user.findMany({
        where: {
          id: { not: req.user.id },
          ...blockFilter,
          accountType: "INSTITUTION",
          suspendedAt: null,
          institutionProfile: { is: institutionWhere }
        },
        select: {
          id: true,
          username: true,
          institutionProfile: {
            select: {
              name: true,
              type: true,
              description: true,
              city: true,
              country: true,
              website: true,
              logoUrl: true,
              specialties: true,
              isVerified: true,
              media: { orderBy: { createdAt: "desc" } }
            }
          }
        },
        take: take + 1,
        skip,
        orderBy: { createdAt: "desc" }
      });
      const hasMore = foundInstitutions.length > take;
      const users = hasMore ? foundInstitutions.slice(0, take) : foundInstitutions;
      return res.json({ users, hasMore });
    }
    const minAge = req.query.minAge === "" || req.query.minAge == null ? null : Number(req.query.minAge);
    const maxAge = req.query.maxAge === "" || req.query.maxAge == null ? null : Number(req.query.maxAge);

    if (vocalRegister && !vocalRegisters.includes(vocalRegister)) {
      return res.status(400).json({ error: "El registro vocal seleccionado no es válido." });
    }
    if (minAge !== null && (!Number.isInteger(minAge) || minAge < 18 || minAge > 100)) {
      return res.status(400).json({ error: "La edad mínima debe estar entre 18 y 100." });
    }
    if (maxAge !== null && (!Number.isInteger(maxAge) || maxAge < 18 || maxAge > 100)) {
      return res.status(400).json({ error: "La edad máxima debe estar entre 18 y 100." });
    }
    if (minAge !== null && maxAge !== null && minAge > maxAge) {
      return res.status(400).json({ error: "La edad mínima no puede superar la máxima." });
    }

    const today = new Date();
    const birthDate = {};
    if (minAge !== null) birthDate.lte = new Date(Date.UTC(today.getUTCFullYear() - minAge, today.getUTCMonth(), today.getUTCDate()));
    if (maxAge !== null) birthDate.gte = new Date(Date.UTC(today.getUTCFullYear() - maxAge - 1, today.getUTCMonth(), today.getUTCDate() + 1));

    const profileWhere = {};
    if (vocalRegister) profileWhere.vocalRegister = vocalRegister;
    if (city?.trim()) profileWhere.city = { contains: city.trim(), mode: "insensitive" };
    if (country?.trim()) profileWhere.country = { contains: country.trim(), mode: "insensitive" };
    if (gender?.trim()) profileWhere.gender = gender.trim();
    if (experience?.trim()) profileWhere.experience = experience.trim();
    if (language?.trim()) profileWhere.languages = { has: language.trim() };
    if (interest?.trim()) profileWhere.interests = { has: interest.trim() };
    if (Object.keys(birthDate).length) profileWhere.birthDate = birthDate;

    const foundUsers = await prisma.user.findMany({
      where: {
        id: { not: req.user.id },
        ...blockFilter,
        accountType: "TALENT",
        suspendedAt: null,
        ...(isInstitution ? {} : {
          likesReceived: { none: { fromUserId: req.user.id } }
        }),
        profile: { is: profileWhere }
      },
      select: {
        id: true,
        username: true,
        profile: { select: { displayName: true, bio: true, city: true, country: true, birthDate: true, vocalRegister: true, interests: true, photoUrl: true, gender: true, languages: true, experience: true, repertoire: true, media: { orderBy: { createdAt: "desc" } } } }
      },
      take: take + 1,
      skip,
      orderBy: { createdAt: "desc" }
    });
    const hasMore = foundUsers.length > take;
    const users = (hasMore ? foundUsers.slice(0, take) : foundUsers).map(visibleTalent);
    res.json({ users, hasMore });
  } catch (error) { next(error); }
});


router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        accountType: true,
        suspendedAt: true,
        profile: { include: { media: { orderBy: { createdAt: "desc" } } } },
        institutionProfile: { include: { media: { orderBy: { createdAt: "desc" } } } }
      }
    });
    const blocked = id !== req.user.id ? await prisma.userBlock.findFirst({ where: { OR: [{ blockerId: req.user.id, blockedId: id }, { blockerId: id, blockedId: req.user.id }] } }) : null;
    if (!user || blocked || user.suspendedAt || (user.accountType === "TALENT" && !user.profile) || (user.accountType === "INSTITUTION" && !user.institutionProfile)) {
      return res.status(404).json({ error: "No encontramos ese perfil." });
    }
    if (id !== req.user.id) await prisma.profileView.create({ data: { ownerId: id, viewerId: req.user.id } });
    res.json({ user: visibleTalent(user) });
  } catch (error) { next(error); }
});

export default router;
