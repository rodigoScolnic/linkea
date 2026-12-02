import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router";

function BenefitIcon({ name }) {
  const paths = {
    heart: <><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    play: <><circle cx="12" cy="12" r="9" /><path d="m10 8 6 4-6 4Z" /></>,
    star: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    filter: <><path d="M4 6h16M7 12h10m-7 6h4" /></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
    theater: <><path d="M3 5h18v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" /><path d="M8 10h.01M16 10h.01M8 14c2 2 6 2 8 0" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>
  };
  return <svg className="premium-benefit-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.star}</svg>;
}

function PremiumPlanPage() {
  const { user, subscription } = useAuth();
  const navigate = useNavigate();
  const isTalent = user?.accountType === "TALENT";
  const isPremium = Boolean(subscription?.isPremium);
  const endDate = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString("es-AR")
    : null;

  return (
    <section className="premium-management-section">
      <button type="button" className="premium-back-link" onClick={() => navigate("/home/perfil")}>← Volver a mi perfil</button>
      <p className="discover-eyebrow">TU CUENTA · PLAN</p>
      <h1>Administrar mi plan</h1>
      <p className="discover-subtitle">Gestioná tu plan y el acceso a sus herramientas.</p>
      <article className="premium-management-card">
        <div className="premium-management-top">
          <div><span className={isPremium ? "premium-plan-chip is-premium" : "premium-plan-chip"}>{isPremium ? "✦ Premium activo" : "Plan gratuito"}</span>
            <h2>{isPremium ? (isTalent ? "Talento Premium" : "Institución Premium") : "Plan gratuito"}</h2>
          </div>
          {isPremium && <span className="premium-management-sparkle">✦</span>}
        </div>
        <p>{isPremium
          ? (isTalent ? "Los beneficios Premium de tu perfil de talento están activos. La gestión de pagos y cancelaciones todavía no está disponible desde Linkea." : "Tu cuenta tiene el plan Premium. Las herramientas avanzadas para instituciones todavía están en preparación y la gestión de pagos aún no está disponible desde Linkea.")
          : "Estás usando el plan gratuito. La contratación de Premium y los pagos todavía no están habilitados desde Linkea."}</p>
        {endDate && <p className="premium-period-label">Período vigente hasta el {endDate}{subscription?.cancelAtPeriodEnd ? " · Cancelación al finalizar el período" : ""}</p>}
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
          {isPremium
            ? <p className="premium-payment-note">Podés usar los beneficios que figuran como activos, pero todavía no es posible administrar pagos ni cancelaciones desde la app.</p>
            : <><button type="button" className="opportunity-primary-button" disabled>Próximamente: activar Premium</button><p className="premium-payment-note">Por ahora no es posible contratar Premium desde la app. Podés seguir usando todas las funciones disponibles del plan gratuito.</p></>}
        </div>
      </article>
    </section>
  );
}
export default PremiumPlanPage;
