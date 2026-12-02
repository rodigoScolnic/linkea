import { Router } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "../db.js";
import { mercadoPagoRequest } from "../services/mercadopago.service.js";

const router = Router();

function validSignature(req, resourceId) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return false;

  const signature = req.headers["x-signature"];
  const requestId = req.headers["x-request-id"];
  if (!signature || !requestId || !resourceId) return false;

  const parts = Object.fromEntries(
    String(signature).split(",").map((part) => {
      const [key, ...value] = part.trim().split("=");
      return [key, value.join("=")];
    })
  );
  if (!parts.ts || !parts.v1) return false;

  const manifest = `id:${String(resourceId).toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const receivedBuffer = Buffer.from(parts.v1, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  return receivedBuffer.length === expectedBuffer.length
    && timingSafeEqual(receivedBuffer, expectedBuffer);
}

function periodEndFrom(preapproval) {
  const nextPayment = preapproval.next_payment_date
    ? new Date(preapproval.next_payment_date)
    : null;
  if (nextPayment && !Number.isNaN(nextPayment.getTime())) return nextPayment;

  const start = preapproval.date_created ? new Date(preapproval.date_created) : new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return end;
}

async function syncPreapproval(preapprovalId) {
  const preapproval = await mercadoPagoRequest(`/preapproval/${encodeURIComponent(preapprovalId)}`);
  const userId = preapproval.external_reference;
  if (!userId) return;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, accountType: true }
  });
  if (!user) return;

  const plan = user.accountType === "TALENT" ? "TALENT_PREMIUM" : "INSTITUTION_PREMIUM";
  const existing = await prisma.subscription.findUnique({ where: { userId } });
  // Ignore late notifications belonging to an older checkout for this account.
  if (existing?.providerSubscriptionId && existing.providerSubscriptionId !== preapproval.id) return;

  const status = preapproval.status === "authorized"
    ? "ACTIVE"
    : preapproval.status === "cancelled" || preapproval.status === "canceled"
      ? "CANCELED"
      : "PAST_DUE";
  const periodEnd = (status === "CANCELED" && existing?.currentPeriodEnd)
    || (preapproval.next_payment_date ? new Date(preapproval.next_payment_date) : null)
    || periodEndFrom(preapproval);
  const keepPaidPeriod = status === "CANCELED"
    && Boolean(existing?.currentPeriodEnd && existing.currentPeriodEnd > new Date())
    && (existing.status === "ACTIVE" || (existing.status === "CANCELED" && existing.cancelAtPeriodEnd));

  await prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      plan,
      status,
      provider: "MERCADO_PAGO",
      providerSubscriptionId: preapproval.id,
      currentPeriodStart: preapproval.date_created ? new Date(preapproval.date_created) : new Date(),
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: keepPaidPeriod
    },
    update: {
      plan,
      status,
      provider: "MERCADO_PAGO",
      providerSubscriptionId: preapproval.id,
      currentPeriodStart: preapproval.date_created ? new Date(preapproval.date_created) : undefined,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: keepPaidPeriod
    }
  });
}

router.post("/", async (req, res) => {
  const topic = req.query.type || req.query.topic || req.body?.type;
  const resourceId = req.query["data.id"] || req.body?.data?.id || req.body?.id;

  if (!process.env.MERCADOPAGO_WEBHOOK_SECRET) {
    return res.status(503).json({ error: "Webhook de Mercado Pago sin configurar." });
  }
  if (!validSignature(req, resourceId)) {
    return res.status(401).json({ error: "Firma de notificación inválida." });
  }

  // Acknowledge only supported subscription notifications. Mercado Pago retries
  // failed deliveries, while each event is reconciled against its API resource.
  try {
    if (topic === "subscription_preapproval" || topic === "preapproval") {
      await syncPreapproval(resourceId);
    } else if (topic === "subscription_authorized_payment") {
      const payment = await mercadoPagoRequest(`/authorized_payments/${encodeURIComponent(resourceId)}`);
      if (payment.preapproval_id) {
        if (payment.status === "approved" || payment.status === "processed") {
          await syncPreapproval(payment.preapproval_id);
        } else if (["rejected", "cancelled", "canceled"].includes(payment.status)) {
          await prisma.subscription.updateMany({
            where: { provider: "MERCADO_PAGO", providerSubscriptionId: payment.preapproval_id, status: "ACTIVE" },
            data: { status: "PAST_DUE" }
          });
        }
      }
    }
    return res.sendStatus(200);
  } catch (error) {
    console.error("Error procesando webhook de Mercado Pago:", error.message);
    return res.sendStatus(500);
  }
});

export default router;
