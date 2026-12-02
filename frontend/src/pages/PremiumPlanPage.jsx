import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { subscriptionApi } from "../services/api";
import { useNavigate } from "react-router";

function BenefitIcon({ name }) {
  const paths = {
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    play: <><circle cx="12" cy="12" r="9" /><path d="m10 8 6 4-6 4Z" /></>,
    star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    filter: <path d="M4 6h16M7 12h10m-7 6h4" />,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
    theater: <><path d="M3 5h18v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" /><path d="M8 10h.01M16 10h.01M8 14c2 2 6 2 8 0" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>
  };
  return <svg className="premium-benefit-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.star}</svg>;
}

function PremiumPlanPage() {
  const { user, token, subscription, refreshSubscription } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState("info");
  const isTalent = user?.accountType === "TALENT";
  const isInstitution = user?.accountType === "INSTITUTION";
  const isPremium = Boolean(subscription?.isPremium);
  const isMercadoPago = subscription?.provider === "MERCADO_PAGO";
  const endDate = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString("es-AR")
    : null;
  const monthlyPrice = Number.isFinite(Number(subscription?.monthlyPrice)) && subscription?.monthlyPrice != null
    ? new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(subscription.monthlyPrice))
    : null;

  async function startCheckout() {
    setBusy(true);
    setFeedback("");
    try {
      const response = await subscriptionApi.checkout(token);
      if (!response?.checkoutUrl) throw new Error("Mercado Pago no devolvió el enlace de pago.");
      window.location.assign(response.checkoutUrl);
    } catch (error) {
      setFeedback(error.message || "No se pudo iniciar el pago.");
      setFeedbackType("error");
      setBusy(false);
    }
  }

  async function refreshPaymentStatus() {
    setBusy(true);
    setFeedback("");
    try {
      const updated = await refreshSubscription();
      if (updated?.isPremium) {
        setFeedback("¡Pago confirmado! Premium ya está activo en tu cuenta.");
        setFeedbackType("success");
      } else {
        setFeedback("Todavía estamos esperando la confirmación de Mercado Pago. Probá nuevamente en unos instantes.");
        setFeedbackType("info");
      }
    } catch (error) {
      setFeedback(error.message || "No se pudo actualizar el estado del pago.");
      setFeedbackType("error");
    } finally {
      setBusy(false);
    }
  }

  async function cancelSubscription() {
    if (!window.confirm("¿Querés cancelar la renovación de Premium? Vas a conservar el acceso hasta el final del período ya abonado, si corresponde.")) return;
    setBusy(true);
    setFeedback("");
    try {
      await subscriptionApi.cancel(token);
      await refreshSubscription();
      setFeedback("La renovación fue cancelada. Tu acceso se mantendrá hasta la fecha indicada.");
      setFeedbackType("success");
    } catch (error) {
      setFeedback(error.message || "No se pudo cancelar la suscripción.");
      setFeedbackType("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="premium-management-section">
      <button type="button" className="premium-back-link" onClick={() => navigate("/home/perfil")}>← Volver a mi perfil</button>
      <p className="discover-eyebrow">TU CUENTA · PLAN</p>
      <h1>Administrar mi plan</h1>
      <p className="discover-subtitle">Gestioná tu plan y el acceso a sus herramientas.</p>
      <article className="premium-management-card">
        <div className="premium-management-top">
          <div>
            <span className={isPremium ? "premium-plan-chip is-premium" : "premium-plan-chip"}>{isPremium ? "✦ Premium activo" : "Plan gratuito"}</span>
            <h2>{isPremium ? (isTalent ? "Talento Premium" : "Institución Premium") : "Plan gratuito"}</h2>
          </div>
          {isPremium && <span className="premium-management-sparkle">✦</span>}
        </div>
        <p>{isPremium
          ? (isTalent ? "Los beneficios Premium de tu perfil de talento están activos." : "Tu cuenta tiene Premium. Algunas herramientas avanzadas para instituciones todavía están en preparación.")
          : "Estás usando el plan gratuito. Podés contratar Premium desde esta sección."}</p>
        {endDate && <p className="premium-period-label">Período vigente hasta el {endDate}{subscription?.cancelAtPeriodEnd ? " · Renovación cancelada" : ""}</p>}
        {isTalent ? <div className="premium-benefits-grid">
          <div className="premium-benefit-item"><BenefitIcon name="heart" /><span>{isPremium ? "20" : "5"} Me gusta por día</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="send" /><span>{isPremium ? "10" : "2"} postulaciones simultáneas</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="image" /><span>{isPremium ? "10" : "2"} fotos de portfolio</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="play" /><span>{isPremium ? "5" : "1"} videos de portfolio</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="star" /><span>{isPremium ? "Likes recibidos habilitados" : "Likes recibidos con Premium"}</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="mail" /><span>{isPremium ? "Podés iniciar chats institucionales" : "Iniciar chats institucionales con Premium"}</span></div>
        </div> : <div className="premium-benefits-grid">
          <div className="premium-benefit-item"><BenefitIcon name="filter" /><span>Filtros avanzados de talentos · En preparación</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="list" /><span>Listas de talentos · En preparación</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="theater" /><span>Herramientas de casting · En preparación</span></div>
          <div className="premium-benefit-item"><BenefitIcon name="users" /><span>Funciones para equipos · En preparación</span></div>
        </div>}
        <div className="premium-management-actions">
          {!isPremium && isTalent && <>
            <div className="premium-price-line">
              <strong>{monthlyPrice || "Precio a definir"}</strong>
              <span>por mes · renovación automática</span>
            </div>
            <button type="button" className="opportunity-primary-button" onClick={startCheckout} disabled={busy || !monthlyPrice}>
              {busy ? "Conectando con Mercado Pago…" : "Contratar Premium"}
            </button>
            <p className="premium-payment-note">El pago se procesa de forma segura en Mercado Pago. Podés cancelar la renovación cuando quieras.</p>
          </>}
          {!isPremium && isInstitution && <p className="premium-payment-note">La contratación para instituciones se habilitará cuando estén disponibles sus herramientas Premium.</p>}
          {!isPremium && isMercadoPago && <button type="button" className="opportunity-secondary-button" onClick={refreshPaymentStatus} disabled={busy}>{busy ? "Consultando…" : "Ya pagué · Actualizar estado"}</button>}
          {isPremium && isMercadoPago && !subscription?.cancelAtPeriodEnd && <>
            <button type="button" className="opportunity-secondary-button" onClick={cancelSubscription} disabled={busy}>
              {busy ? "Procesando…" : "Cancelar renovación"}
            </button>
            <p className="premium-payment-note">La cancelación se gestiona con Mercado Pago. No se realizarán nuevos cobros.</p>
          </>}
          {isPremium && subscription?.cancelAtPeriodEnd && <p className="premium-payment-note">La renovación está cancelada. Vas a conservar Premium hasta el final del período abonado.</p>}
          {isPremium && !isMercadoPago && <p className="premium-payment-note">Tu Premium está activo mediante un entorno de prueba. La gestión de pagos reales todavía no corresponde a esta suscripción.</p>}
          {feedback && <p className={`premium-payment-feedback is-${feedbackType}`} role="status">{feedback}</p>}
        </div>
      </article>
    </section>
  );
}
export default PremiumPlanPage;
