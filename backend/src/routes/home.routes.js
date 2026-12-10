import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/overview", requireAuth, async (req, res, next) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const now = new Date();

    const [weeklyLikes, weeklyFavorites, activeInstitutionCounts, activeOpportunities, latestOpportunities] = await Promise.all([
      prisma.like.groupBy({
        by: ["toUserId"],
        where: { createdAt: { gte: weekAgo }, toUser: { is: { accountType: "TALENT" } } },
        _count: { _all: true }
      }),
      prisma.institutionFavorite.groupBy({
        by: ["talentId"],
        where: { createdAt: { gte: weekAgo } },
        _count: { _all: true }
      }),
      prisma.opportunity.groupBy({
        by: ["institutionId"],
        where: { status: "OPEN", OR: [{ deadline: null }, { deadline: { gte: now } }] },
        _count: { _all: true },
        orderBy: { _count: { institutionId: "desc" } },
        take: 6
      }),
      prisma.opportunity.findMany({
        where: { status: "OPEN", OR: [{ deadline: null }, { deadline: { gte: now } }] },
        select: { vocalRegisters: true }
      }),
      prisma.opportunity.findMany({
        where: { status: "OPEN", OR: [{ deadline: null }, { deadline: { gte: now } }] },
        include: {
          institution: { select: { id: true, username: true, institutionProfile: { select: { name: true, logoUrl: true } } } }
        },
        orderBy: { createdAt: "desc" },
        take: 5
      })
    ]);

    const talentScores = new Map();
    for (const item of weeklyLikes) talentScores.set(item.toUserId, (talentScores.get(item.toUserId) || 0) + item._count._all);
    for (const item of weeklyFavorites) talentScores.set(item.talentId, (talentScores.get(item.talentId) || 0) + item._count._all);
    const topTalentIds = [...talentScores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => id);

    const [topTalentUsers, institutionUsers] = await Promise.all([
      topTalentIds.length ? prisma.user.findMany({
        where: { id: { in: topTalentIds }, accountType: "TALENT" },
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true, vocalRegister: true, city: true, photoUrl: true, bio: true } }
        }
      }) : Promise.resolve([]),
      activeInstitutionCounts.length ? prisma.user.findMany({
        where: { id: { in: activeInstitutionCounts.map((item) => item.institutionId) }, accountType: "INSTITUTION" },
        select: {
          id: true,
          username: true,
          institutionProfile: { select: { name: true, type: true, city: true, logoUrl: true } }
        }
      }) : prisma.user.findMany({
        where: { accountType: "INSTITUTION", institutionProfile: { isNot: null } },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          username: true,
          institutionProfile: { select: { name: true, type: true, city: true, logoUrl: true } }
        }
      })
    ]);

    const topTalents = topTalentUsers
      .map((user) => ({ ...user, weeklyInterest: talentScores.get(user.id) || 0 }))
      .sort((a, b) => b.weeklyInterest - a.weeklyInterest);

    const institutionsById = new Map(institutionUsers.map((user) => [user.id, user]));
    const institutionsFallback = activeInstitutionCounts.length === 0;
    const topInstitutions = institutionsFallback
      ? institutionUsers.map((institution) => ({ ...institution, activeOpportunities: 0 }))
      : activeInstitutionCounts
          .map((item) => ({ ...institutionsById.get(item.institutionId), activeOpportunities: item._count._all }))
          .filter((item) => item.id);

    const registerCounts = new Map();
    for (const opportunity of activeOpportunities) {
      for (const register of opportunity.vocalRegisters || []) {
        registerCounts.set(register, (registerCounts.get(register) || 0) + 1);
      }
    }
    const requestedRegisters = [...registerCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    res.json({
      period: { from: weekAgo.toISOString(), to: now.toISOString() },
      topTalents,
      topInstitutions,
      institutionsFallback,
      requestedRegisters,
      latestOpportunities,
      activeOpportunitiesCount: await prisma.opportunity.count({
        where: { status: "OPEN", OR: [{ deadline: null }, { deadline: { gte: now } }] }
      })
    });
  } catch (error) {
    next(error);
  }
});

export default router;
