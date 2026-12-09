import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { discoveryApi, invitationsApi, accountApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import ProfileMediaCarousel from "../components/ProfileMediaCarousel";
import { TALENT_INTERESTS } from "../constants/talentInterests";

function PublicProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const isInstitutionViewer = user?.accountType === "INSTITUTION";
  const [person, setPerson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTitle, setInviteTitle] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteNotice, setInviteNotice] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [reportNotice, setReportNotice] = useState("");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [blockNotice, setBlockNotice] = useState("");
  const [blocking, setBlocking] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      setError("");
      try {
        const response = await discoveryApi.get(token, id);
        if (active) setPerson(response.user);
      } catch (err) {
        if (active) setError(err.message || "No pudimos cargar este perfil.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProfile();
    return () => { active = false; };
  }, [token, id]);

  async function reportProfile() {
    const details = window.prompt("Contanos brevemente por qué querés denunciar este perfil:");
    if (details === null) return;
    try { await accountApi.report(token, { targetId: person.id, reason: "Otro", details }); setReportNotice("Recibimos tu denuncia. El equipo de Linkea la revisará."); }
    catch (err) { setReportNotice(err.message || "No pudimos enviar la denuncia."); }
  }

  async function blockProfile() {
    if (!person || blocking) return;
    if (!window.confirm(`¿Querés bloquear a @${person.username}? Dejará de aparecerte en Descubrir y no podrás abrir su perfil.`)) return;
    setBlocking(true);
    setBlockNotice("");
    try {
      await accountApi.block(token, person.id);
      setBlockNotice("Cuenta bloqueada. Ya no aparecerá en tus búsquedas.");
      setProfileMenuOpen(false);
    } catch (err) {
      setBlockNotice(err.message || "No pudimos bloquear esta cuenta.");
    } finally {
      setBlocking(false);
    }
  }

  async function sendInvitation(event) {
    event.preventDefault();
    if (!person || sendingInvite) return;
    setSendingInvite(true);
    setInviteError("");
    setInviteNotice("");
    try {
      await invitationsApi.create(token, { talentId: person.id, title: inviteTitle, message: inviteMessage });
      setInviteNotice("Invitación enviada correctamente.");
      setInviteOpen(false);
      setInviteTitle("");
      setInviteMessage("");
    } catch (err) {
      setInviteError(err.message || "No pudimos enviar la invitación.");
    } finally {
      setSendingInvite(false);
    }
  }
  if (loading) return <section className="public-profile-page"><p className="professional-empty">Cargando perfil...</p></section>;
  if (error || !person) return <section className="public-profile-page"><button className="public-profile-back" onClick={() => navigate(-1)}>← Volver</button><p className="discover-status discover-error">{error || "Perfil no encontrado."}</p></section>;

  const profile = person.profile || {};
  const institution = person.institutionProfile || {};
  const isInstitution = person.accountType === "INSTITUTION";
  const name = isInstitution ? institution.name : profile.displayName || person.username;
  const media = isInstitution ? (institution.media || []) : (profile.media || []);

  return (
    <section className="public-profile-page">
      <div className="public-profile-heading">
        <button className="public-profile-back" type="button" onClick={() => navigate(-1)}>← Volver</button>
        <div className="public-profile-heading-actions"><span className="discover-eyebrow">PERFIL</span>{user && user.id !== person?.id && <div className="public-profile-menu-wrap"><button type="button" className="public-profile-menu-trigger" aria-label="Más opciones del perfil" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}>···</button>{profileMenuOpen && <div className="public-profile-menu" role="menu"><button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); reportProfile(); }}>Denunciar perfil</button><button type="button" role="menuitem" className="is-danger" disabled={blocking} onClick={blockProfile}>{blocking ? "Bloqueando..." : "Bloquear cuenta"}</button></div>}</div>}</div>
      </div>
      <article className="public-profile-card">
        <div className="public-profile-details">
          <ProfileMediaCarousel cover={isInstitution ? institution.logoUrl : profile.photoUrl} media={media} alt={`Foto de ${name}`} />
          <h1>{name} {isInstitution && institution.isVerified && <span className="institution-verified-badge" title="Institución verificada">✓ Verificada</span>}</h1>
          <p className="discover-username">@{person.username}</p>
          {isInstitution ? (
            <>
              {institution.type && <p className="public-profile-meta">{institution.type}</p>}
              {institution.city && <p className="public-profile-meta">{[institution.city, institution.country].filter(Boolean).join(", ")}</p>}
              {institution.description && <p className="public-profile-bio">{institution.description}</p>}
              {institution.website && <a className="public-profile-website" href={institution.website} target="_blank" rel="noreferrer">Visitar sitio web</a>}
              {institution.specialties?.length > 0 && <div className="discover-interests">{institution.specialties.map((item) => <span key={item}>{item}</span>)}</div>}
            </>
          ) : (
            <>
              {(profile.city || profile.country) && <p className="public-profile-meta">{[profile.city, profile.country].filter(Boolean).join(", ")}</p>}
              {profile.vocalRegister && <p className="public-profile-meta">Registro vocal: <strong>{profile.vocalRegister}</strong></p>}
              {profile.bio && <p className="public-profile-bio">{profile.bio}</p>}
              {profile.gender && <p className="public-profile-meta">Género: {profile.gender}</p>}
              {profile.experience && <p className="public-profile-meta">Experiencia: {profile.experience}</p>}
              {profile.languages?.length > 0 && <p className="public-profile-meta">Idiomas: {profile.languages.join(", ")}</p>}
              {profile.repertoire?.length > 0 && <div className="public-profile-meta"><strong>Repertorio</strong><p>{profile.repertoire.join(" · ")}</p></div>}
              {profile.interests?.filter((item) => TALENT_INTERESTS.includes(item)).length > 0 && <div className="discover-interests">{profile.interests.filter((item) => TALENT_INTERESTS.includes(item)).map((item) => <span key={item}>{item}</span>)}</div>}
              {isInstitutionViewer && !isInstitution && (
                <div className="public-profile-invitation">
                  {inviteNotice && <p className="professional-notice">{inviteNotice}</p>}
                  {!inviteOpen ? <button type="button" className="professional-invite-button" onClick={() => setInviteOpen(true)}>Enviar invitación profesional</button> : (
                    <form className="professional-invite-form" onSubmit={sendInvitation}>
                      <h3>Invitar a colaborar</h3>
                      <label>Asunto<input value={inviteTitle} onChange={(event) => setInviteTitle(event.target.value)} minLength={3} maxLength={120} required placeholder="Ej. Audición para próxima temporada" /></label>
                      <label>Mensaje<textarea value={inviteMessage} onChange={(event) => setInviteMessage(event.target.value)} minLength={10} maxLength={2000} required rows={3} placeholder="Contale al artista de qué se trata la propuesta..." /></label>
                      {inviteError && <p className="discover-status discover-error" role="alert">{inviteError}</p>}
                      <div className="professional-invite-actions">
                        <button type="submit" disabled={sendingInvite}>{sendingInvite ? "Enviando..." : "Enviar invitación"}</button>
                        <button type="button" onClick={() => setInviteOpen(false)}>Cancelar</button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {(reportNotice || blockNotice) && <div className="public-profile-feedback" role="status">{blockNotice || reportNotice}</div>}
      </article>
    </section>
  );
}

export default PublicProfilePage;
