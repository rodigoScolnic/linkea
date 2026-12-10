import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { accountApi, discoveryApi, favoritesApi, invitationsApi, likesApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import genericUser from "../assets/images/genericUser.svg";
import ProfileMediaCarousel from "./ProfileMediaCarousel";
import { VOCAL_REGISTERS } from "../constants/vocalRegisters";
import { TALENT_INTERESTS } from "../constants/talentInterests";

const initialFilters = { vocalRegister: "", minAge: "", maxAge: "", city: "", country: "", gender: "", experience: "", language: "", interest: "", institutionType: "", specialty: "", verified: "" };
const RENDER_TIMESTAMP = Date.now();

function DiscoverPeople() {
  const { token, isGuest, user } = useAuth();
  const navigate = useNavigate();
  const isInstitution = user?.accountType === "INSTITUTION";
  const [people, setPeople] = useState([]);
  const [category, setCategory] = useState("TALENT");
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [likeError, setLikeError] = useState("");
  const [dailyLimitModalOpen, setDailyLimitModalOpen] = useState(false);
  const [matchResult, setMatchResult] = useState(null);
  const [notice, setNotice] = useState("");
  const [likingIds, setLikingIds] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [favoriteBusyIds, setFavoriteBusyIds] = useState([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTitle, setInviteTitle] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileActionNotice, setProfileActionNotice] = useState("");
  const [blockingProfile, setBlockingProfile] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadFavorites() {
      if (!isInstitution || !token) {
        setFavoriteIds([]);
        return;
      }
      try {
        const response = await favoritesApi.list(token);
        if (active) setFavoriteIds((response.favorites || []).map((item) => item.talentId));
      } catch (err) {
        if (active) setError(err.message || "No pudimos cargar tus favoritos.");
      }
    }
    loadFavorites();
    return () => { active = false; };
  }, [token, isInstitution]);

  useEffect(() => {
    let active = true;
    async function loadPeople() {
      if (!token || isGuest) { setLoading(false); return; }
      try {
        if (offset === 0) setLoading(true);
        else setLoadingMore(true);
        setError("");
        const response = await discoveryApi.list(token, 50, { ...appliedFilters, category }, offset);
        if (!active) return;
        setPeople((current) => offset === 0
          ? (response.users || [])
          : [...current, ...(response.users || [])]);
        setHasMore(Boolean(response.hasMore));
      } catch (err) {
        if (active) setError(err.message || "No pudimos cargar los perfiles.");
      } finally {
        if (active) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    }
    loadPeople();
    return () => { active = false; };
  }, [token, isGuest, appliedFilters, offset, category]);

  function changeCategory(nextCategory) {
    if (nextCategory === category) return;
    setCategory(nextCategory);
    setPeople([]);
    setOffset(0);
    setHasMore(false);
    setSelectedPerson(null);
    setInviteOpen(false);
    setInviteError("");
    setError("");
    setNotice("");
    setLikeError("");
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
  }

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function applyFilters(event) {
    event.preventDefault();
    setError("");
    setOffset(0);
    setAppliedFilters({ ...filters });
    setFiltersOpen(false);
  }

  function removeAppliedFilter(key) {
    const next = { ...appliedFilters, [key]: "" };
    setFilters(next);
    setAppliedFilters(next);
    setOffset(0);
  }

  function clearFilters() {
    setFilters(initialFilters);
    setOffset(0);
    setAppliedFilters(initialFilters);
  }

  async function toggleFavorite(person) {
    if (!token || favoriteBusyIds.includes(person.id)) return;
    const alreadySaved = favoriteIds.includes(person.id);
    setFavoriteBusyIds((current) => [...current, person.id]);
    setError("");
    try {
      if (alreadySaved) {
        await favoritesApi.remove(token, person.id);
        setFavoriteIds((current) => current.filter((id) => id !== person.id));
        window.dispatchEvent(new Event("linkea:favorites-changed"));
      } else {
        await favoritesApi.add(token, person.id);
        setFavoriteIds((current) => [...current, person.id]);
        window.dispatchEvent(new Event("linkea:favorites-changed"));
      }
    } catch (err) {
      setError(err.message || "No pudimos actualizar tus favoritos.");
    } finally {
      setFavoriteBusyIds((current) => current.filter((id) => id !== person.id));
    }
  }

  async function sendProfessionalInvitation(event) {
    event.preventDefault();
    if (!selectedPerson || !token || sendingInvite) return;
    setSendingInvite(true);
    setInviteError("");
    try {
      await invitationsApi.create(token, {
        talentId: selectedPerson.id,
        title: inviteTitle,
        message: inviteMessage
      });
      setNotice(`Invitación enviada a @${selectedPerson.username}.`);
      setInviteOpen(false);
      setInviteTitle("");
      setInviteMessage("");
    } catch (err) {
      setInviteError(err.message || "No pudimos enviar la invitación.");
    } finally {
      setSendingInvite(false);
    }
  }

  async function reportSelectedProfile() {
    if (!selectedPerson) return;
    const details = window.prompt("Contanos brevemente por qué querés denunciar este perfil:");
    if (details === null) return;
    try {
      await accountApi.report(token, { targetId: selectedPerson.id, reason: "Otro", details });
      setProfileActionNotice("Recibimos tu denuncia. El equipo de Linkea la revisará.");
      setProfileMenuOpen(false);
    } catch (err) {
      setProfileActionNotice(err.message || "No pudimos enviar la denuncia.");
    }
  }

  async function blockSelectedProfile() {
    if (!selectedPerson || blockingProfile) return;
    if (!window.confirm(`¿Querés bloquear a @${selectedPerson.username}? Dejará de aparecerte en Descubrir y no podrás abrir su perfil.`)) return;
    setBlockingProfile(true);
    try {
      await accountApi.block(token, selectedPerson.id);
      setPeople((current) => current.filter((person) => person.id !== selectedPerson.id));
      setSelectedPerson(null);
      setProfileMenuOpen(false);
      setProfileActionNotice("Cuenta bloqueada. Ya no aparecerá en tus búsquedas.");
    } catch (err) {
      setProfileActionNotice(err.message || "No pudimos bloquear esta cuenta.");
    } finally {
      setBlockingProfile(false);
    }
  }

  async function handleLike(person) {
    if (!token || likingIds.includes(person.id)) return;
    try {
      setLikeError("");
      setNotice("");
      setLikingIds((current) => [...current, person.id]);
      const response = await likesApi.like(token, person.id);
      setPeople((current) => current.filter((item) => item.id !== person.id));
      setSelectedPerson(null);
      if (response.matched) setMatchResult({ person, conversationId: response.match?.conversation?.id || null });
      else setNotice(`¡Le diste like a @${person.username}!`);
    } catch (err) {
      if (err.code === "DAILY_LIKE_LIMIT") {
        setLikeError("");
        setSelectedPerson(null);
        setDailyLimitModalOpen(true);
      } else {
        setLikeError(err.message || "No pudimos enviar el like. Intentá nuevamente.");
      }
    } finally {
      setLikingIds((current) => current.filter((id) => id !== person.id));
    }
  }

  return (
    <section className="discover-section" id="descubrir">
      <div className="discover-heading">
        <div>
          <p className="discover-eyebrow">Explorá la comunidad</p>
          <h2>Descubrir</h2>
          <p className="discover-subtitle">Encontrá artistas e instituciones para conectar.</p>
        </div>
        {!loading && !error && <span className="discover-count">{people.length} {people.length === 1 ? (category === "TALENT" ? "talento" : "institución") : (category === "TALENT" ? "talentos" : "instituciones")}</span>}
      </div>

      <div className="discover-category-switch" role="tablist" aria-label="Qué querés descubrir">
        <button type="button" role="tab" aria-selected={category === "TALENT"} className={category === "TALENT" ? "is-active" : ""} onClick={() => changeCategory("TALENT")}>
          <span aria-hidden="true">♪</span><strong>Talentos</strong>
        </button>
        <button type="button" role="tab" aria-selected={category === "INSTITUTION"} className={category === "INSTITUTION" ? "is-active" : ""} onClick={() => changeCategory("INSTITUTION")}>
          <span aria-hidden="true">▦</span><strong>Instituciones</strong>
        </button>
      </div>

      {!isGuest && (
        <>
          <div className="discover-filter-toolbar">
            <button
              type="button"
              className={`discover-filter-toggle ${filtersOpen ? "is-open" : ""}`}
              onClick={() => setFiltersOpen(true)}
              aria-expanded={filtersOpen}
              aria-controls="discover-filter-drawer"
            >
              <span aria-hidden="true">☷</span>
              Filtrar
              {Object.values(appliedFilters).some(Boolean) && <span className="discover-filter-active-dot" aria-label="Filtros activos" />}
              {Object.values(appliedFilters).filter(Boolean).length > 0 && <span className="discover-filter-count">{Object.values(appliedFilters).filter(Boolean).length}</span>}
            </button>
          </div>
          {filtersOpen && (
            <div className="discover-filter-overlay" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setFiltersOpen(false);
            }}>
              <aside
                className="discover-filter-drawer"
                id="discover-filter-drawer"
                role="dialog"
                aria-modal="true"
                aria-labelledby="discover-filter-title"
              >
                <div className="discover-filter-drawer-header">
                  <div>
                    <p className="discover-eyebrow">PERSONALIZÁ TU BÚSQUEDA</p>
                    <h3 id="discover-filter-title">Filtros</h3>
                  </div>
                  <button type="button" className="discover-filter-drawer-close" onClick={() => setFiltersOpen(false)} aria-label="Cerrar filtros">×</button>
                </div>
                <form className="discover-filters" onSubmit={applyFilters}>
                  <div className="discover-filters-heading">
                    <h3>{category === "TALENT" ? "Filtrar talentos" : "Filtrar instituciones"}</h3>
                    <span>{category === "TALENT" ? "Combiná criterios para encontrar el perfil que buscás" : "Encontrá organizaciones por ubicación"}</span>
                  </div>
                  {category === "TALENT" ? (
                    <div className="discover-filter-fields">
                      <label>
                        Registro vocal
                        <select name="vocalRegister" value={filters.vocalRegister} onChange={updateFilter}>
                          <option value="">Todos los registros</option>
                          {VOCAL_REGISTERS.map((register) => <option key={register} value={register}>{register}</option>)}
                        </select>
                      </label>
                      <label>
                        Edad mínima
                        <input name="minAge" type="number" min="18" max="100" placeholder="Desde" value={filters.minAge} onChange={updateFilter} />
                      </label>
                      <label>
                        Edad máxima
                        <input name="maxAge" type="number" min="18" max="100" placeholder="Hasta" value={filters.maxAge} onChange={updateFilter} />
                      </label>
                      <label>Ciudad o localidad<input name="city" type="text" maxLength="80" placeholder="Ej. San Martín" value={filters.city} onChange={updateFilter} /></label>
                      <label>País<input name="country" type="text" maxLength="80" placeholder="Ej. Argentina" value={filters.country} onChange={updateFilter} /></label>
                      <label>Experiencia<select name="experience" value={filters.experience} onChange={updateFilter}><option value="">Cualquier experiencia</option>{["Estudiante", "Amateur", "Semiprofesional", "Profesional"].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <label>Género<select name="gender" value={filters.gender} onChange={updateFilter}><option value="">Cualquiera</option>{["Masculino", "Femenino", "Prefiero no contestar"].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <label>Idioma<select name="language" value={filters.language} onChange={updateFilter}><option value="">Cualquier idioma</option>{["Español", "Inglés", "Italiano", "Francés", "Alemán", "Portugués"].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <label>Área artística<select name="interest" value={filters.interest} onChange={updateFilter}><option value="">Todas las áreas</option>{TALENT_INTERESTS.map((item) => <option key={item}>{item}</option>)}</select></label>
                    </div>
                  ) : (
                    <div className="discover-filter-fields discover-institution-filter-fields">
                      <label>Ciudad o localidad<input name="city" type="text" maxLength="80" placeholder="Ej. Buenos Aires" value={filters.city} onChange={updateFilter} /></label>
                      <label>País<input name="country" type="text" maxLength="80" placeholder="Ej. Argentina" value={filters.country} onChange={updateFilter} /></label>
                      <label>Tipo de institución<select name="institutionType" value={filters.institutionType} onChange={updateFilter}><option value="">Todos los tipos</option>{["Teatro", "Compañía", "Conservatorio", "Coro", "Agencia", "Otra"].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <label>Especialidad<input name="specialty" type="text" maxLength="80" placeholder="Ej. Ópera, formación vocal" value={filters.specialty} onChange={updateFilter} /></label>
                      <label>Verificación<select name="verified" value={filters.verified} onChange={updateFilter}><option value="">Todas las instituciones</option><option value="true">Solo verificadas</option><option value="false">Sin verificar</option></select></label>
                    </div>
                  )}
                  <div className="discover-filter-actions">
                    <button type="submit" className="discover-filter-apply">Aplicar filtros</button>
                    <button type="button" className="discover-filter-clear" onClick={clearFilters}>Limpiar</button>
                  </div>
                </form>
              </aside>
            </div>
          )}
        </>
      )}
      
      {Object.entries(appliedFilters).filter(([, value]) => Boolean(value)).length > 0 && (
        <div className="discover-filter-active-list" aria-label="Filtros aplicados">
          {Object.entries(appliedFilters).filter(([, value]) => Boolean(value)).map(([key, value]) => (
            <span className="discover-filter-chip" key={key}>
              {({ vocalRegister: "Registro", minAge: "Edad desde", maxAge: "Edad hasta", city: "Ciudad", country: "País", gender: "Género", experience: "Experiencia", language: "Idioma", interest: "Área", institutionType: "Tipo", specialty: "Especialidad", verified: "Verificación" })[key]}: {value === "true" ? "Verificada" : value === "false" ? "Sin verificar" : value}
              <button type="button" onClick={() => removeAppliedFilter(key)} aria-label={`Quitar filtro ${key}`}>×</button>
            </span>
          ))}
          <button type="button" className="discover-filter-clear-all" onClick={clearFilters}>Limpiar todos</button>
        </div>
      )}
      {notice && <p className="discover-like-notice" role="status">{notice}</p>}
      {likeError && !selectedPerson && <p className="discover-status discover-error" role="alert">{likeError}</p>}

      {isGuest ? (
        <div className="discover-message"><h3>Creá tu cuenta para descubrir personas</h3><p>Registrate o iniciá sesión para ver perfiles y empezar a conectar.</p></div>
      ) : loading ? (
        <p className="discover-status">Buscando perfiles...</p>
      ) : error ? (
        <p className="discover-status discover-error" role="alert">{error}</p>
      ) : people.length === 0 ? (
        <div className="discover-message"><h3>{category === "TALENT" ? "No encontramos talentos con esos filtros" : "Todavía no hay instituciones para mostrar"}</h3><p>{category === "TALENT" ? "Probá cambiar los criterios o limpiar los filtros para ver más artistas." : "Cuando haya instituciones registradas, vas a poder descubrirlas desde acá."}</p></div>
      ) : (
        <div className="discover-grid">
          {people.map((person) => {
            const profile = person.profile || {};
            const institution = person.institutionProfile || {};
            const isTalent = category === "TALENT";
            const name = isTalent ? (profile.displayName || person.username) : (institution.name || person.username);
            const imageUrl = isTalent ? profile.photoUrl : institution.logoUrl;
            const location = isTalent ? [profile.city, profile.country].filter(Boolean).join(", ") : [institution.city, institution.country].filter(Boolean).join(", ");
            const isLiking = likingIds.includes(person.id);
            const age = profile.birthDate ? Math.floor((RENDER_TIMESTAMP - new Date(profile.birthDate).getTime()) / 31557600000) : null;
            return (
              <article className={`discover-card discover-tinder-card ${!isTalent ? "discover-institution-card" : ""}`} key={person.id}>
                <button
                  type="button"
                  className="profile-card-link discover-profile-link discover-tinder-profile-link"
                  onClick={() => setSelectedPerson(person)}
                  aria-label={`Ver perfil de ${name}`}
                >
                  <img className="discover-card-photo" src={imageUrl || genericUser} alt="" loading="lazy" />
                  <span className="discover-card-shade" aria-hidden="true" />
                  <div className="discover-card-content">
                    <div className="discover-card-tags">
                      {isTalent && profile.vocalRegister && <span className="discover-card-register">{profile.vocalRegister}</span>}
                      {!isTalent && institution.type && <span className="discover-card-register">{institution.type}</span>}
                      {location && <span className="discover-card-location">{location}</span>}
                    </div>
                    <h3>{name}{isTalent && age !== null && <span className="discover-card-age">, {age}</span>}</h3>
                    <p className="discover-username">@{person.username}</p>
                    {(isTalent ? profile.bio : institution.description) && <p className="discover-bio">{isTalent ? profile.bio : institution.description}</p>}
                    {isTalent && profile.interests?.length > 0 && (
                      <div className="discover-interests">
                        {profile.interests.slice(0, 3).map((interest) => <span key={interest}>{interest}</span>)}
                      </div>
                    )}
                    {!isTalent && institution.specialties?.length > 0 && (
                      <div className="discover-interests">
                        {institution.specialties.slice(0, 3).map((specialty) => <span key={specialty}>{specialty}</span>)}
                      </div>
                    )}
                    <span className="profile-card-link-hint">Ver perfil completo <span aria-hidden="true">↗</span></span>
                  </div>
                </button>
                {isTalent && (
                  <div className="discover-card-actions">
                    {isInstitution ? (
                      <button type="button" className={`institution-favorite-button ${favoriteIds.includes(person.id) ? "is-saved" : ""}`} onClick={() => toggleFavorite(person)} disabled={favoriteBusyIds.includes(person.id)}>
                        {favoriteBusyIds.includes(person.id) ? "Guardando..." : favoriteIds.includes(person.id) ? "★ Guardado" : "☆ Guardar talento"}
                      </button>
                    ) : <button type="button" className="discover-like-button" onClick={() => handleLike(person)} disabled={isLiking}>{isLiking ? "Enviando..." : "♥ Me gusta"}</button>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && hasMore && (
        <div className="discover-load-more-wrap">
          <button type="button" className="discover-load-more" onClick={() => setOffset((current) => current + 50)} disabled={loadingMore}>
            {loadingMore ? "Cargando perfiles..." : "Cargar más perfiles"}
          </button>
        </div>
      )}

      {matchResult && (
        <div className="discover-modal-backdrop match-modal-backdrop" role="presentation" onClick={() => setMatchResult(null)}>
          <section className="match-celebration-modal" role="dialog" aria-modal="true" aria-labelledby="match-modal-title" onClick={(event) => event.stopPropagation()}>
            <button className="discover-modal-close" type="button" onClick={() => setMatchResult(null)} aria-label="Cerrar">×</button>
            <p className="discover-eyebrow">¡NUEVA CONEXIÓN!</p><h2 id="match-modal-title">¡Es un match!</h2>
            <div className="match-avatars"><img src={user?.profile?.photoUrl || genericUser} alt="Tu perfil" /><span aria-hidden="true">♥</span><img src={matchResult.person.profile?.photoUrl || matchResult.person.institutionProfile?.logoUrl || genericUser} alt="Nuevo match" /></div>
            <p>Vos y <strong>{matchResult.person.profile?.displayName || matchResult.person.institutionProfile?.name || matchResult.person.username}</strong> se gustan. ¡Ya pueden empezar a conversar!</p>
            <div className="match-modal-actions">
              {matchResult.conversationId && <button type="button" onClick={() => { const id = matchResult.conversationId; setMatchResult(null); navigate(`/home/mensajes?conversationId=${id}`); }}>Enviar mensaje</button>}
              <button type="button" className="match-modal-secondary" onClick={() => setMatchResult(null)}>Seguir descubriendo</button>
            </div>
          </section>
        </div>
      )}
      {dailyLimitModalOpen && (
        <div className="discover-modal-backdrop premium-limit-backdrop" role="presentation" onClick={() => setDailyLimitModalOpen(false)}>
          <section className="premium-limit-modal" role="dialog" aria-modal="true" aria-labelledby="daily-limit-title" onClick={(event) => event.stopPropagation()}>
            <button className="premium-limit-close" type="button" onClick={() => setDailyLimitModalOpen(false)} aria-label="Cerrar">×</button>
            <div className="premium-limit-icon" aria-hidden="true">♥</div>
            <p className="discover-eyebrow">Límite diario alcanzado</p>
            <h2 id="daily-limit-title">¡Por hoy ya diste todos tus likes!</h2>
            <p>Tu plan gratuito permite enviar 5 Me gusta por día. Podés volver mañana o pasar a Premium para enviar hasta 20.</p>
            <div className="premium-limit-actions">
              <button type="button" className="premium-limit-upgrade" onClick={() => { setDailyLimitModalOpen(false); navigate("/home/plan"); }}>Conocer Premium</button>
              <button type="button" className="premium-limit-dismiss" onClick={() => setDailyLimitModalOpen(false)}>Entendido</button>
            </div>
          </section>
        </div>
      )}

      {selectedPerson && (
        <div className="discover-modal-backdrop" role="presentation" onClick={() => { setSelectedPerson(null); setInviteOpen(false); setInviteError(""); }}>
          <section className="discover-modal" role="dialog" aria-modal="true" aria-labelledby="discover-modal-title" onClick={(event) => event.stopPropagation()}>
            <button className="discover-modal-close" type="button" onClick={() => { setSelectedPerson(null); setInviteOpen(false); setInviteError(""); }} aria-label="Cerrar">×</button>
            {user && user.id !== selectedPerson.id && <div className="discover-modal-profile-menu-wrap">
              <button type="button" className="public-profile-menu-trigger" aria-label="Más opciones del perfil" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}>···</button>
              {profileMenuOpen && <div className="public-profile-menu" role="menu">
                <button type="button" role="menuitem" onClick={reportSelectedProfile}>Denunciar perfil</button>
                <button type="button" role="menuitem" className="is-danger" disabled={blockingProfile} onClick={blockSelectedProfile}>{blockingProfile ? "Bloqueando..." : "Bloquear cuenta"}</button>
              </div>}
            </div>}
            {profileActionNotice && <p className="public-profile-feedback" role="status">{profileActionNotice}</p>}
            {category === "TALENT" ? (
              <>
                <ProfileMediaCarousel cover={selectedPerson.profile?.photoUrl} media={selectedPerson.profile?.media || []} alt={`Foto de ${selectedPerson.profile?.displayName || selectedPerson.username}`} />
                <p className="discover-eyebrow">Perfil artístico</p>
                <h2 id="discover-modal-title">{selectedPerson.profile?.displayName || selectedPerson.username}</h2>
                <p className="discover-username">@{selectedPerson.username}</p>
                {selectedPerson.profile?.city && <p className="discover-city">{selectedPerson.profile.city}</p>}
                {selectedPerson.profile?.vocalRegister && <p className="discover-vocal-register">{selectedPerson.profile.vocalRegister}</p>}
                {selectedPerson.profile?.bio && <p className="discover-modal-bio">{selectedPerson.profile.bio}</p>}
                {selectedPerson.profile?.gender && <p className="discover-city">Género: {selectedPerson.profile.gender}</p>}
                {selectedPerson.profile?.experience && <p className="discover-city">Experiencia: {selectedPerson.profile.experience}</p>}
                {selectedPerson.profile?.languages?.length > 0 && <p className="discover-city">Idiomas: {selectedPerson.profile.languages.join(", ")}</p>}
                {selectedPerson.profile?.repertoire?.length > 0 && <div className="discover-modal-repertoire"><strong>Repertorio</strong><p>{selectedPerson.profile.repertoire.join(" · ")}</p></div>}
                {selectedPerson.profile?.interests?.length > 0 && <div className="discover-interests discover-modal-interests">{selectedPerson.profile.interests.map((interest) => <span key={interest}>{interest}</span>)}</div>}
                
              </>
            ) : (
              <>
                <ProfileMediaCarousel cover={selectedPerson.institutionProfile?.logoUrl} media={selectedPerson.institutionProfile?.media || []} alt={`Logo de ${selectedPerson.institutionProfile?.name || selectedPerson.username}`} />
                <p className="discover-eyebrow">Institución</p>
                <h2 id="discover-modal-title">{selectedPerson.institutionProfile?.name || selectedPerson.username}</h2>
                <p className="discover-username">@{selectedPerson.username}</p>
                {selectedPerson.institutionProfile?.type && <p className="discover-vocal-register">{selectedPerson.institutionProfile.type}</p>}
                {(selectedPerson.institutionProfile?.city || selectedPerson.institutionProfile?.country) && <p className="discover-city">{[selectedPerson.institutionProfile.city, selectedPerson.institutionProfile.country].filter(Boolean).join(", ")}</p>}
                {selectedPerson.institutionProfile?.description && <p className="discover-modal-bio">{selectedPerson.institutionProfile.description}</p>}
                {selectedPerson.institutionProfile?.specialties?.length > 0 && <div className="discover-interests discover-modal-interests">{selectedPerson.institutionProfile.specialties.map((specialty) => <span key={specialty}>{specialty}</span>)}</div>}
                {selectedPerson.institutionProfile?.website && <a className="discover-institution-website" href={selectedPerson.institutionProfile.website} target="_blank" rel="noreferrer">Visitar sitio web ↗</a>}
                {selectedPerson.institutionProfile?.isVerified && <p className="discover-institution-verified">✓ Institución verificada</p>}
              </>
            )}
            {likeError && <p className="discover-status discover-error" role="alert">{likeError}</p>}
            {category === "TALENT" && (isInstitution ? (
              <>
                <button type="button" className={`institution-favorite-button discover-modal-favorite-button ${favoriteIds.includes(selectedPerson.id) ? "is-saved" : ""}`} onClick={() => toggleFavorite(selectedPerson)} disabled={favoriteBusyIds.includes(selectedPerson.id)}>
                  {favoriteBusyIds.includes(selectedPerson.id) ? "Guardando..." : favoriteIds.includes(selectedPerson.id) ? "★ Guardado en favoritos" : "☆ Guardar en favoritos"}
                </button>
                {!inviteOpen ? (
                  <button type="button" className="professional-invite-button" onClick={() => { setInviteError(""); setInviteOpen(true); }}>Enviar invitación profesional</button>
                ) : (
                  <form className="professional-invite-form" onSubmit={sendProfessionalInvitation}>
                    <h3>Invitar a colaborar</h3>
                    <label>Asunto
                      <input value={inviteTitle} onChange={(event) => setInviteTitle(event.target.value)} minLength={3} maxLength={120} required placeholder="Ej. Audición para próxima temporada" />
                    </label>
                    <label>Mensaje
                      <textarea value={inviteMessage} onChange={(event) => setInviteMessage(event.target.value)} minLength={10} maxLength={2000} required rows={4} placeholder="Contale al artista de qué se trata la propuesta..." />
                    </label>
                    {inviteError && <p className="discover-status discover-error" role="alert">{inviteError}</p>}
                    <div className="professional-invite-actions">
                      <button type="submit" disabled={sendingInvite}>{sendingInvite ? "Enviando..." : "Enviar invitación"}</button>
                      <button type="button" onClick={() => setInviteOpen(false)}>Cancelar</button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <button type="button" className="discover-like-button discover-modal-like-button" onClick={() => handleLike(selectedPerson)} disabled={likingIds.includes(selectedPerson.id)}>
                {likingIds.includes(selectedPerson.id) ? "Enviando..." : "♥ Me gusta"}
              </button>
            ))}
          </section>
        </div>
      )}
    </section>
  );
}

export default DiscoverPeople;
