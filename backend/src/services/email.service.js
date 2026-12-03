import crypto from "node:crypto";

export function createActionToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, tokenHash: crypto.createHash("sha256").update(token).digest("hex") };
}

export async function sendActionEmail({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("Email provider error:", response.status, detail);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Email provider request failed:", error?.message || error);
    return false;
  }
}

export function actionUrl(path, token) {
  const base = (process.env.FRONTEND_URL || "").split(",")[0].trim().replace(/\/$/, "");
  return `${base}${path}?token=${encodeURIComponent(token)}`;
}

export async function issueEmailActionToken(userId, purpose) {
  const { prisma } = await import("../db.js");
  const { token, tokenHash } = createActionToken();
  const expiresAt = new Date(Date.now() + (purpose === "VERIFY_EMAIL" ? 24 : 1) * 60 * 60 * 1000);
  await prisma.emailActionToken.updateMany({
    where: { userId, purpose, usedAt: null },
    data: { usedAt: new Date() }
  });
  await prisma.emailActionToken.create({ data: { userId, tokenHash, purpose, expiresAt } });
  return token;
}
