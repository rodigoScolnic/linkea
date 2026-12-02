import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { buildEntitlements } from "../services/entitlements.js";
import { getApiPublicUrl, getFrontendBaseUrl, getPremiumPrice, mercadoPagoRequest } from "../services/mercadopago.service.js";

const router = Router();

function requireDevelopmentSubscriptionTools(req, res, next) {
  const enabled = process.env.NODE_ENV === "development"
    && process.env.ENABLE_DEV_SUBSCRIPTIONS === "true";
  if (!enabled) return res.status(404).json({ error: "Ruta no encontrada." });
  return next();
}

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, accountType: true }
    });
    if (!user) return res.status(404).json({ error: "Usuario no encontrado." });

    const subscription = await prisma.subscription.findUnique({ where: { userId: user.id } });
    const entitlements = buildEntitlements(user, subscription);
    let usage = null;

    if (user.accountType === "TALENT") {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Argentina/Buenos_Aires",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(new Date());
      const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
      const dayStart = new Date(`${date.year}-${date.month}-${date.day}T03:00:00.000Z`);
      const [dailyLikes, activeApplications, photos, videos] = await Promise.all([
        prisma.like.count({ where: { fromUserId: user.id, createdAt: { gte: dayStart } } }),
        prisma.application.count({
          where: { talentId: user.id, status: { in: ["SUBMITTED", "REVIEWING", "SELECTED"] } }
        }),
        prisma.profileMedia.count({ where: { type: "image", profile: { is: { userId: user.id } } } }),
        prisma.profileMedia.count({ where: { type: "video", profile: { is: { userId: user.id } } } })
      ]);
      usage = { dailyLikes, activeApplications, photos, videos };
    }

    return res.json({
      subscription: { ...entitlements, provider: subscription?.provider || null },
      usage,
      monthlyPrice: getPremiumPrice()
    });
  } catch (error) {
    return next(error);
  }
});

// Creates a recurring monthly subscription. Premium remains locked until MP confirms it.
router.post("/checkout", requireAuth, async (req, res, next) => {
  try {
    const [user, existing] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, email: true, accountType: true }
      }),
      prisma.subscription.findUnique({ where: { userId: req.user.id } })
    ]);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado." });

    const entitlements = buildEntitlements(user, existing);
    if (entitlements.isPremium) {
      return res.status(409).json({ error: "Tu cuenta ya tiene Premium activo." });
    }
    if (user.accountType === "INSTITUTION") {
      return res.status(409).json({ error: "Premium para instituciones estará disponible cuando estén listas sus herramientas avanzadas." });
    }

    const price = getPremiumPrice();
    if (!price) {
      return res.status(503).json({ error: "El precio de Premium todavía no está configurado." });
    }
    if (!process.env.MERCADOPAGO_ACCESS_TOKEN || !process.env.MERCADOPAGO_WEBHOOK_SECRET || !getApiPublicUrl()) {
      return res.status(503).json({ error: "Falta configurar Mercado Pago, la URL pública de la API o la clave del webhook." });
    }

    const frontendUrl = getFrontendBaseUrl();
    const apiUrl = getApiPublicUrl();
    const planName = user.accountType === "TALENT" ? "Talento Premium" : "Institución Premium";
    const checkout = await mercadoPagoRequest("/preapproval", {
      method: "POST",
      body: {
        reason: `Linkea · ${planName}`,
        external_reference: user.id,
        payer_email: user.email,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: price,
          currency_id: "ARS"
        },
        back_url: `${frontendUrl}/home?payment=return`,
        notification_url: `${apiUrl}/api/webhooks/mercadopago`
      }
    });

    await prisma.subscription.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        plan: user.accountType === "TALENT" ? "TALENT_PREMIUM" : "INSTITUTION_PREMIUM",
        status: "PAST_DUE",
        provider: "MERCADO_PAGO",
        providerSubscriptionId: checkout.id
      },
      update: {
        plan: user.accountType === "TALENT" ? "TALENT_PREMIUM" : "INSTITUTION_PREMIUM",
        status: "PAST_DUE",
        provider: "MERCADO_PAGO",
        providerCustomerId: null,
        providerSubscriptionId: checkout.id,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false
      }
    });

    if (!checkout.init_point) {
      return res.status(502).json({ error: "Mercado Pago no devolvió el enlace de pago." });
    }
    return res.status(201).json({ checkoutUrl: checkout.init_point });
  } catch (error) {
    return next(error);
  }
});

router.post("/cancel", requireAuth, async (req, res, next) => {
  try {
    const subscription = await prisma.subscription.findUnique({ where: { userId: req.user.id } });
    if (!subscription || subscription.provider !== "MERCADO_PAGO" || !subscription.providerSubscriptionId) {
      return res.status(404).json({ error: "No encontramos una suscripción de Mercado Pago para cancelar." });
    }

    const remote = await mercadoPagoRequest(
      `/preapproval/${encodeURIComponent(subscription.providerSubscriptionId)}`,
      { method: "PUT", body: { status: "canceled" } }
    );
    const endDate = subscription.currentPeriodEnd && subscription.currentPeriodEnd > new Date()
      ? subscription.currentPeriodEnd
      : (remote.next_payment_date ? new Date(remote.next_payment_date) : subscription.currentPeriodEnd);

    const updated = await prisma.subscription.update({
      where: { userId: req.user.id },
      data: {
        status: "CANCELED",
        cancelAtPeriodEnd: Boolean(endDate && endDate > new Date()),
        ...(endDate ? { currentPeriodEnd: endDate } : {})
      }
    });

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, accountType: true }
    });
    return res.json({
      message: "La renovación fue cancelada.",
      subscription: { ...buildEntitlements(user, updated), provider: updated.provider }
    });
  } catch (error) {
    return next(error);
  }
});

// Development-only fake Premium helpers. Never available in production.
router.post("/dev/activate", requireAuth, requireDevelopmentSubscriptionTools, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, accountType: true }
    });
    if (!user) return res.status(404).json({ error: "Usuario no encontrado." });

    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const plan = user.accountType === "TALENT" ? "TALENT_PREMIUM" : "INSTITUTION_PREMIUM";
    const subscription = await prisma.subscription.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id, plan, status: "ACTIVE", provider: "DEVELOPMENT",
        currentPeriodStart: now, currentPeriodEnd: periodEnd, cancelAtPeriodEnd: false
      },
      update: {
        plan, status: "ACTIVE", provider: "DEVELOPMENT",
        providerCustomerId: null, providerSubscriptionId: null,
        currentPeriodStart: now, currentPeriodEnd: periodEnd, cancelAtPeriodEnd: false
      }
    });
    return res.json({
      message: "Premium de prueba activado por 30 días.",
      subscription: buildEntitlements(user, subscription)
    });
  } catch (error) { return next(error); }
});

router.delete("/dev/cancel", requireAuth, requireDevelopmentSubscriptionTools, async (req, res, next) => {
  try {
    await prisma.subscription.deleteMany({ where: { userId: req.user.id, provider: "DEVELOPMENT" } });
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, accountType: true }
    });
    if (!user) return res.status(404).json({ error: "Usuario no encontrado." });
    return res.json({
      message: "Premium de prueba desactivado.",
      subscription: buildEntitlements(user, null)
    });
  } catch (error) { return next(error); }
});

export default router;
