import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { homeApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import genericUser from "../assets/images/genericUser.svg";

function HomeDashboard() {
  const { token, isGuest, user } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadOverview() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await homeApi.overview(token);
        if (active) setOverview(data);
      } catch (err) {
        if (active) setError(err.message || "No pudimos cargar las novedades de Linkea.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadOverview();
    return () => { active = false; };
  }, [token]);

  const maxRegisterCount = Math.max(1, ...(overview?.requestedRegisters || []).map((item) => item.count));

  return (
    <section className="home-dashboard">
      <div className="home-dashboard-hero">
        <div className="home-dashboard-hero-copy">
          <span className="home-dashboard-eyebrow">COMUNIDAD LÍRICA</span>
          <h1>{user?.accountType === "INSTITUTION" ? <>Encontrá las voces para <em>tu próximo proyecto.</em></> : <>El mundo lírico, <em>en movimiento.</em></>}</h1>
          <p>{user?.accountType === "INSTITUTION" ? "Descubrí cantantes, guardá talentos y publicá convocatorias para tus producciones." : "Descubrí oportunidades, presentá tu portfolio y conectá con instituciones del mundo lírico."}</p>
          <div className="home-dashboard-actions">
            <button type="button" className="home-dashboard-primary" onClick={() => navigate("/home/descubrir")}>{user?.accountType === "INSTITUTION" ? "Buscar talentos" : "Descubrir artistas"} <span>→</span></button>
            {!isGuest && <button type="button" className="home-dashboard-secondary" onClick={() => navigate(user?.accountType === "INSTITUTION" ? "/home/oportunidades" : "/home/postulaciones")}>{user?.accountType === "INSTITUTION" ? "Gestionar convocatorias" : "Mis postulaciones"}</button>}
          </div>
        </div>
        <div className="home-dashboard-hero-art" aria-hidden="true">
          <div className="home-dashboard-art-orbit"></div>
          <span className="home-dashboard-art-note">♪</span>
          <span className="home-dashboard-art-label">TALENTO · ESCENA · CONEXIÓN</span>
        </div>
      </div>

      <nav className="home-quick-actions" aria-label="Accesos rápidos">
        {(isGuest
          ? [
              { icon: "♪", eyebrow: "COMUNIDAD", title: "Descubrir perfiles", detail: "Conocé la comunidad lírica", to: "/home/descubrir" },
              { icon: "✦", eyebrow: "TU ESPACIO", title: "Crear una cuenta", detail: "Activá tu perfil profesional", to: "/" },
              { icon: "♬", eyebrow: "LINK​​EA", title: "Empezar a conectar", detail: "Explorá talentos e instituciones", to: "/home/descubrir" }
            ]
          : user?.accountType === "INSTITUTION"
          ? [
              { icon: "♬", eyebrow: "COMUNIDAD", title: "Encontrar voces", detail: "Explorá perfiles artísticos", to: "/home/descubrir" },
              { icon: "＋", eyebrow: "PRODUCCIÓN", title: "Publicar convocatoria", detail: "Abrí una nueva búsqueda", to: "/home/oportunidades" },
              { icon: "☆", eyebrow: "SELECCIÓN", title: "Talentos guardados", detail: "Volvé a tus favoritos", to: "/home/favoritos" }
            ]
          : [
              { icon: "⌕", eyebrow: "NETWORKING", title: "Conocer instituciones", detail: "Ampliá tu red profesional", to: "/home/descubrir" },
              { icon: "✦", eyebrow: "CASTINGS", title: "Ver oportunidades", detail: "Encontrá tu próximo proyecto", to: "/home/oportunidades" },
              { icon: "♫", eyebrow: "PORTFOLIO", title: "Mi perfil artístico", detail: "Actualizá tu presentación", to: "/home/perfil" }
            ]).map((action, index) => (
              <button className="home-quick-action" type="button" key={action.title} onClick={() => navigate(action.to)}>
                <span className="home-quick-action-icon" aria-hidden="true">{action.icon}</span>
                <span className="home-quick-action-copy"><small>{action.eyebrow}</small><strong>{action.title}</strong><span>{action.detail}</span></span>
                <span className="home-quick-action-arrow" aria-hidden="true">↗</span>
              </button>
            ))}
      </nav>

      {error && <p className="home-dashboard-error" role="alert">{error}</p>}
      {loading ? (
        <p className="home-dashboard-loading">Estamos preparando lo más destacado...</p>
      ) : (
        <>
          <div className="home-dashboard-section-heading">
            <div><span className="home-dashboard-eyebrow">LO QUE ESTÁ PASANDO</span><h2>La comunidad esta semana</h2></div>
            <span className="home-dashboard-period">Últimos 7 días</span>
          </div>

          <div className="home-dashboard-feature-grid">
            <section className="home-dashboard-panel home-dashboard-talents">
              <div className="home-dashboard-panel-heading">
                <div><span className="home-dashboard-kicker">TALENTOS</span><h3>Artistas que generan interés</h3><p>Perfiles que recibieron más likes y favoritos esta semana.</p></div>
                <button type="button" onClick={() => navigate("/home/descubrir")}>Ver todos <span>→</span></button>
              </div>
              {overview?.topTalents?.length ? (
                <div className="home-dashboard-talent-list">
                  {overview.topTalents.map((talent, index) => (
                    <button type="button" className="home-dashboard-talent" key={talent.id} onClick={() => navigate(`/home/talento/${talent.id}`)}>
                      <span className="home-dashboard-rank">{String(index + 1).padStart(2, "0")}</span>
                      <img src={talent.profile?.photoUrl || genericUser} alt="" />
                      <span className="home-dashboard-person-copy"><strong>{talent.profile?.displayName || talent.username}</strong><small>{[talent.profile?.vocalRegister, talent.profile?.city].filter(Boolean).join(" · ") || "Artista"}</small></span>
                      <span className="home-dashboard-interest">{talent.weeklyInterest}<small>interés</small></span>
                    </button>
                  ))}
                </div>
              ) : <div className="home-dashboard-empty"><strong>La comunidad está empezando a moverse.</strong><p>Cuando los artistas reciban likes y favoritos, vas a ver acá los perfiles que más interés generan.</p></div>}
            </section>

            <section className="home-dashboard-panel home-dashboard-institutions">
              <div className="home-dashboard-panel-heading">
                <div><span className="home-dashboard-kicker">INSTITUCIONES</span><h3>Las más activas</h3><p>Organizaciones con más convocatorias abiertas.</p></div>
                <button type="button" onClick={() => navigate("/home/descubrir")}>Descubrir <span>→</span></button>
              </div>
              {overview?.topInstitutions?.length ? (
                <div className="home-dashboard-institution-list">
                  {overview.topInstitutions.map((institution, index) => (
                    <div className="home-dashboard-institution" key={institution.id}>
                      <span className="home-dashboard-institution-rank">{index + 1}</span>
                      <img src={institution.institutionProfile?.logoUrl || genericUser} alt="" />
                      <span className="home-dashboard-person-copy"><strong>{institution.institutionProfile?.name || institution.username}</strong><small>{[institution.institutionProfile?.type, institution.institutionProfile?.city].filter(Boolean).join(" · ")}</small></span>
                      <span className="home-dashboard-opportunity-count">{institution.activeOpportunities}<small>abiertas</small></span>
                    </div>
                  ))}
                </div>
              ) : <div className="home-dashboard-empty"><strong>Todavía no hay convocatorias activas.</strong><p>Las instituciones que publiquen oportunidades van a aparecer destacadas en esta sección.</p></div>}
            </section>
          </div>

          <div className="home-dashboard-lower-grid">
            <section className="home-dashboard-panel home-dashboard-registers">
              <div className="home-dashboard-panel-heading"><div><span className="home-dashboard-kicker">DEMANDA VOCAL</span><h3>Registros más solicitados</h3><p>Según las convocatorias abiertas.</p></div></div>
              {overview?.requestedRegisters?.length ? (
                <div className="home-dashboard-register-list">
                  {overview.requestedRegisters.map((register) => (
                    <div className="home-dashboard-register" key={register.name}>
                      <div><strong>{register.name}</strong><span>{register.count} {register.count === 1 ? "convocatoria" : "convocatorias"}</span></div>
                      <div className="home-dashboard-register-track"><span style={{ width: `${Math.max(8, (register.count / maxRegisterCount) * 100)}%` }} /></div>
                    </div>
                  ))}
                </div>
              ) : <div className="home-dashboard-empty"><strong>La demanda vocal aparecerá acá.</strong><p>Mostraremos qué registros buscan las instituciones a medida que publiquen convocatorias.</p></div>}
            </section>

            <section className="home-dashboard-panel home-dashboard-opportunities">
              <div className="home-dashboard-panel-heading"><div><span className="home-dashboard-kicker">OPORTUNIDADES</span><h3>Recién publicadas</h3><p>{overview?.activeOpportunitiesCount || 0} convocatorias abiertas.</p></div><button type="button" onClick={() => navigate("/home/oportunidades")}>Ver todas <span>→</span></button></div>
              {overview?.latestOpportunities?.length ? (
                <div className="home-dashboard-opportunity-list">
                  {overview.latestOpportunities.map((opportunity) => (
                    <button type="button" className="home-dashboard-opportunity" key={opportunity.id} onClick={() => navigate("/home/oportunidades")}>
                      <span className="home-dashboard-opportunity-icon">♫</span>
                      <span className="home-dashboard-person-copy"><strong>{opportunity.title}</strong><small>{opportunity.institution?.institutionProfile?.name || opportunity.institution?.username} · {(opportunity.vocalRegisters || []).join(", ") || "Todos los registros"}</small></span>
                      <span className="home-dashboard-opportunity-arrow">→</span>
                    </button>
                  ))}
                </div>
              ) : <div className="home-dashboard-empty"><strong>Por ahora no hay convocatorias abiertas.</strong><p>Volvé pronto para conocer nuevas oportunidades.</p></div>}
            </section>
          </div>
        </>
      )}
    </section>
  );
}

export default HomeDashboard;
