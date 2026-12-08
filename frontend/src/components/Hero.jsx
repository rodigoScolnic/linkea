import { useEffect, useRef, useState } from "react";
import gUser from "../assets/images/genericUser.png";
import { useAuth } from "../context/AuthContext";
import { profileApi, accountApi } from "../services/api";
import { useNavigate } from "react-router";
import { VOCAL_REGISTERS } from "../constants/vocalRegisters";
import { TALENT_INTERESTS } from "../constants/talentInterests";

const emptyForm = { displayName: "", bio: "", city: "", vocalRegister: "", gender: "", languages: "", experience: "", repertoire: "", interests: [] };
const splitList = (value) => value.split(",").map((item) => item.trim()).filter(Boolean);

const Hero = ({ user }) => {
  const { token, refreshUser, refreshSubscription, subscription } = useAuth();
  const navigate = useNavigate();
  const isTalent = user?.accountType === "TALENT";
  const mediaInputRef = useRef(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [deletingMedia, setDeletingMedia] = useState("");
  const [galleryPage, setGalleryPage] = useState(0);
  const [profileStats, setProfileStats] = useState(null);

  useEffect(() => {
    if (isTalent && token) refreshSubscription().catch(() => {});
  }, [token, isTalent, refreshSubscription]);

  useEffect(() => {
    if (isTalent && token) accountApi.profileStats(token).then((data) => setProfileStats(data.stats)).catch(() => {});
  }, [token, isTalent]);

  if (!user) return (
    <section className="hero" id="mi-perfil"><article className="profile-preview guest-preview">
      <img className="profile-avatar" src={gUser} alt="Perfil de visitante" />
      <div className="profile-content"><p className="profile-eyebrow">Modo visitante</p><h1>¡Bienvenido!</h1>
        <p className="profile-bio">Estás explorando como visitante. Creá una cuenta o iniciá sesión para completar tu perfil y empezar a conectar.</p>
      </div>
    </article></section>
  );

  const profile = user.profile || {};
  const legacyInterests = (profile.interests || []).filter((item) => !TALENT_INTERESTS.includes(item));
  const isPremium = Boolean(subscription?.isPremium);
  const limits = subscription?.limits;

  const displayName = profile.displayName || user.username || "Tu perfil";
  const media = profile.media || [];
  const galleryPageSize = 4;
  const galleryPageCount = Math.max(1, Math.ceil(media.length / galleryPageSize));
  const visibleMedia = media.slice(galleryPage * galleryPageSize, (galleryPage + 1) * galleryPageSize);

  function startEditing() {
    setForm({
      displayName: profile.displayName || user.username || "", bio: profile.bio || "", city: profile.city || "",
      vocalRegister: profile.vocalRegister || "", gender: profile.gender || "",
      languages: (profile.languages || []).join(", "), experience: profile.experience || "",
      repertoire: (profile.repertoire || []).join(", "), interests: (profile.interests || []).filter((item) => TALENT_INTERESTS.includes(item))
    });
    setProfileError(""); setProfileNotice(""); setEditing(true);
  }
  function updateField(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  function toggleInterest(interest) {
    setForm((current) => ({ ...current, interests: current.interests.includes(interest)
      ? current.interests.filter((item) => item !== interest)
      : current.interests.length < 5 ? [...current.interests, interest] : current.interests }));
  }

  async function saveProfile(event) {
    event.preventDefault(); setProfileError(""); setProfileNotice("");
    try {
      await profileApi.update(token, {
        displayName: form.displayName.trim(), bio: form.bio.trim() || null, city: form.city.trim() || null,
        vocalRegister: form.vocalRegister || null, gender: form.gender || null,
        languages: splitList(form.languages), experience: form.experience || null,
        repertoire: splitList(form.repertoire), interests: form.interests
      });
      await refreshUser(); setEditing(false); setProfileNotice("Tu perfil se actualizó correctamente.");
    } catch (error) { setProfileError(error.message || "No pudimos guardar los cambios."); }
  }


  async function handleMediaChange(event) {
    const selected = Array.from(event.target.files || []); event.target.value = ""; if (!selected.length) return;
    const valid = selected.filter((file) => (["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm"].includes(file.type)) && file.size <= 50 * 1024 * 1024);
    setMediaError(valid.length !== selected.length ? "Se aceptan imágenes, videos y audios MP3, M4A, WAV, OGG o WEBM de hasta 50 MB." : "");
    if (!valid.length) return;
    setUploadingMedia(true);
    try { for (const file of valid) await profileApi.uploadMedia(token, file); await refreshUser(); await refreshSubscription(); }
    catch (error) { setMediaError(error.message || "No se pudo subir el archivo."); }
    finally { setUploadingMedia(false); }
  }

  async function removeMedia(item) {
    if (!window.confirm("¿Querés eliminar este archivo de tu galería?")) return;
    setDeletingMedia(item.id); setMediaError("");
    try { await profileApi.deleteMedia(token, item.id); await refreshUser(); await refreshSubscription(); setGalleryPage(0); }
    catch (error) { setMediaError(error.message || "No se pudo eliminar el archivo."); }
    finally { setDeletingMedia(""); }
  }

  return (
    <section className="hero" id="mi-perfil">
      <article className="profile-preview profile-preview-expanded">
        <div className="profile-content">
          <p className="profile-eyebrow">Mi perfil</p><h1>{displayName}</h1><p className="profile-username">@{user.username}</p>
          {isTalent && <div className={`premium-plan-chip ${isPremium ? "is-premium" : ""}`}>{isPremium ? "✦ Premium" : "Plan gratuito"}</div>}
          {isTalent && limits && <section className="premium-usage-card" aria-label="Uso de tu plan">
            <div className="premium-usage-heading"><strong>Tu plan</strong><button type="button" onClick={() => navigate("/home/plan")}>Administrar plan <span aria-hidden="true">→</span></button></div>
            <div className="premium-usage-stats">
              <span><strong>{subscription.usage?.dailyLikes ?? 0}/{limits.dailyLikes}</strong><small>Me gusta hoy</small></span>
              <span><strong>{subscription.usage?.activeApplications ?? 0}/{limits.simultaneousApplications}</strong><small>Convocatorias activas</small></span>
              <span><strong>{(subscription.usage?.photos ?? media.filter((item) => item.type !== "video").length)}/{limits.photos}</strong><small>Fotos</small></span>
              <span><strong>{(subscription.usage?.videos ?? media.filter((item) => item.type === "video").length)}/{limits.videos}</strong><small>Videos</small></span>
            </div>
          </section> }
          {profile.city && <p className="profile-city">{profile.city}</p>}
          {profile.vocalRegister && <div className="profile-vocal-register"><span className="profile-vocal-register-icon" aria-hidden="true">♫</span><span className="profile-vocal-register-copy"><small>REGISTRO VOCAL</small><strong>{profile.vocalRegister}</strong></span></div>}
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile.gender && <p className="profile-meta-line">Género: {profile.gender}</p>}
          {profile.experience && <p className="profile-meta-line">Experiencia: {profile.experience}</p>}
          {profile.languages?.length > 0 && <p className="profile-meta-line">Idiomas: {profile.languages.join(", ")}</p>}
          {profile.repertoire?.length > 0 && <div className="profile-extra-list"><strong>Repertorio</strong><p>{profile.repertoire.join(" · ")}</p></div>}
          {profile.interests?.filter((interest) => TALENT_INTERESTS.includes(interest)).length > 0 && <div className="profile-interests">{profile.interests.filter((interest) => TALENT_INTERESTS.includes(interest)).map((interest) => <span key={interest}>{interest}</span>)}</div>}
          <div className="profile-details"><span>Correo</span><p>{user.email} {user.emailVerifiedAt && <small className="email-verified-label">· Verificado</small>}</p></div>
          {profileStats && <section className="profile-stats-card"><div><strong>{profileStats.totalViews}</strong><span>Visitas al perfil</span></div><div><strong>{profileStats.recentViews}</strong><span>Últimos 30 días</span></div><div><strong>{profileStats.institutionVisitors}</strong><span>Instituciones interesadas</span></div><div><strong>{profileStats.receivedLikes}</strong><span>Likes recibidos</span></div><div><strong>{profileStats.matches}</strong><span>Conexiones</span></div><div><strong>{profileStats.applications}</strong><span>Postulaciones</span></div></section>}
          <button type="button" className="profile-edit-button" onClick={startEditing}>Editar mi perfil</button>
          {profileNotice && <p className="profile-success" role="status">{profileNotice}</p>}
          {profileError && !editing && <p className="profile-photo-error" role="alert">{profileError}</p>}
        </div>

        {editing && <form className="profile-edit-form" onSubmit={saveProfile}>
          <h2>Editar perfil</h2>
          <label>Nombre visible<input name="displayName" value={form.displayName} onChange={updateField} minLength="2" maxLength="60" required /></label>
          <label>Género<select name="gender" value={form.gender} onChange={updateField}><option value="">Sin especificar</option><option>Masculino</option><option>Femenino</option><option>Prefiero no contestar</option></select></label>
          <label>Registro vocal<select name="vocalRegister" value={form.vocalRegister} onChange={updateField}><option value="">Sin especificar</option>{VOCAL_REGISTERS.map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Ciudad o localidad<input name="city" value={form.city} onChange={updateField} maxLength="100" /></label>
          <label>Presentación<textarea name="bio" value={form.bio} onChange={updateField} maxLength="500" rows="3" /></label>
          <label>Idiomas <span>(separados por coma)</span><input name="languages" value={form.languages} onChange={updateField} placeholder="Español, Italiano, Inglés" /></label>
          <label>Experiencia<select name="experience" value={form.experience} onChange={updateField}><option value="">Sin especificar</option>{["Estudiante","Amateur","Semiprofesional","Profesional"].map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Repertorio <span>(separá las obras por coma)</span><textarea name="repertoire" value={form.repertoire} onChange={updateField} rows="3" placeholder="La Traviata, Don Giovanni..." /></label>
          <fieldset className="profile-interest-picker"><legend>Intereses artísticos <span>(elegí hasta 5)</span></legend><div className="profile-interest-options">{TALENT_INTERESTS.map((interest) => <label className={`profile-interest-option ${form.interests.includes(interest) ? "is-selected" : ""}`} key={interest}><input type="checkbox" checked={form.interests.includes(interest)} onChange={() => toggleInterest(interest)} disabled={!form.interests.includes(interest) && form.interests.length >= 5} /><span>{interest}</span></label>)}</div><small>{form.interests.length} de 5 seleccionados</small>{legacyInterests.length > 0 && <p className="profile-interest-legacy-note">Las etiquetas anteriores que no estén en esta lista dejarán de mostrarse y se reemplazarán por las categorías que elijas al guardar.</p>}</fieldset>
          {profileError && <p className="profile-photo-error" role="alert">{profileError}</p>}
          <div className="profile-edit-actions"><button type="submit">Guardar cambios</button><button type="button" onClick={() => setEditing(false)}>Cancelar</button></div>
        </form>}

        <section className="profile-gallery">
          <div className="profile-gallery-heading"><div><h2>Mi galería</h2><p>Compartí fotos, videos y muestras de audio de tu trabajo artístico.</p>{isTalent && limits && <p className="profile-gallery-quota">{(subscription.usage?.photos ?? media.filter((item) => item.type !== "video").length)}/{limits.photos} fotos · {(subscription.usage?.videos ?? media.filter((item) => item.type === "video").length)}/{limits.videos} videos utilizados</p>}</div>
            <button type="button" className="profile-photo-button" onClick={() => mediaInputRef.current?.click()} disabled={uploadingMedia}>{uploadingMedia ? "Subiendo..." : "Agregar archivos"}</button>
            <input ref={mediaInputRef} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/ogg,audio/webm" multiple onChange={handleMediaChange} />
          </div>
          <p className="profile-gallery-hint">JPG, PNG, WEBP, MP4, WEBM, MP3, M4A, WAV u OGG. Hasta 50 MB por archivo.</p>
          {mediaError && <p className="profile-photo-error" role="alert">{mediaError}</p>}
          {media.length ? <div className="profile-gallery-grid">{visibleMedia.map((item) => <div className="profile-gallery-item" key={item.id}>
            {item.type === "video" ? <video src={item.url} controls preload="metadata" /> : item.type === "audio" ? <div className="profile-audio-item"><span>♫</span><strong>{item.fileName || "Muestra vocal"}</strong><audio src={item.url} controls preload="metadata" /></div> : <img src={item.url} alt={item.fileName || "Imagen de la galería"} loading="lazy" />}
            <button type="button" onClick={() => removeMedia(item)} disabled={deletingMedia === item.id}>{deletingMedia === item.id ? "Eliminando..." : "Eliminar"}</button>
          </div>)}</div> : <p className="profile-gallery-empty">Todavía no agregaste contenido a tu portfolio.</p>}
          {media.length > galleryPageSize && <div className="profile-gallery-pagination">
            <button type="button" onClick={() => setGalleryPage((page) => Math.max(0, page - 1))} disabled={galleryPage === 0}>Anterior</button>
            <span>{galleryPage + 1} / {galleryPageCount}</span>
            <button type="button" onClick={() => setGalleryPage((page) => Math.min(galleryPageCount - 1, page + 1))} disabled={galleryPage >= galleryPageCount - 1}>Siguiente</button>
          </div>}
        </section>
      </article>
    </section>
  );
};
export default Hero;