const MP_API = "https://api.mercadopago.com";

export function getPremiumPrice() {
  const price = Number(process.env.PREMIUM_PRICE_ARS);
  return Number.isFinite(price) && Number.isInteger(price) && price > 0 ? price : null;
}

export function getFrontendBaseUrl() {
  const configured = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0].trim().replace(/\/$/, "");
  return configured;
}

export function getApiPublicUrl() {
  return (process.env.API_PUBLIC_URL || "").trim().replace(/\/$/, "");
}

export async function mercadoPagoRequest(path, { method = "GET", body } = {}) {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    const error = new Error("La pasarela de pagos todavía no está configurada.");
    error.status = 503;
    throw error;
  }

  const response = await fetch(`${MP_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || "Mercado Pago no pudo procesar la solicitud.");
    error.status = response.status >= 500 ? 502 : 400;
    error.providerStatus = response.status;
    throw error;
  }
  return data;
}
