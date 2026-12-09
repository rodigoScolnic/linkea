import { useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { institutionProfileApi, accountApi } from "../services/api";
import genericUser from "../assets/images/genericUser.svg";
import LocationPicker from "./LocationPicker.jsx";

const institutionTypes = ["Teatro", "Compañía", "Conservatorio", "Coro", "Agencia", "Otra"];
const splitSpecialties = (value) => value.split(",").map((item) => item.trim()).filter(Boolean);

function InstitutionProfile() {
  const { user, token, refreshUser } = useAuth();
  const institution = user?.institutionProfile || {};
  const logoInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const [form, setForm] = useState({
    name: institution.name || "",
    type: institution.type || "Teatro",
    description: institution.description || "",
    city: institution.city || "",
    country: institution.country || "",
    website: institution.website || "",
    specialties: (institution.specialties || []).join(", ")
  });
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verificationMessage, setVerificationMessage] = useState(institution.verificationMessage || "");
  const [verificationWebsite, setVerificationWebsite] = useState(institution.verificationWebsite || institution.website || "");
  const [requestingVerification, setRequestingVerification] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await institutionProfileApi.update(token, {
        name: form.name.trim(),
        type: form.type,
        description: form.description.trim() || null,
        city: form.city.trim() || null,
        country: form.country.trim() || null,
        website: form.website.trim() || null,
        specialties: splitSpecialties(form.specialties)
      });
      await refreshUser();
      setNotice("El perfil institucional se guardó correctamente.");
    } catch (err) {
      setError(err.message || "No pudimos guardar los cambios.");
    } finally {
      setSaving(false);
    }
  }

  async function requestVerification(event) {
    event.preventDefault(); setRequestingVerification(true); setError(""); setNotice("");
    try { await accountApi.requestVerification(token, verificationMessage, verificationWebsite || null); await refreshUser(); setNotice("Solicitud enviada. El equipo de Linkea la revisará."); }
    catch (err) { setError(err.message || "No pudimos enviar la solicitud."); }
    finally { setRequestingVerification(false); }
  }

  async function uploadLogo(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Elegí un logo JPG, PNG o WEBP de hasta 5 MB.");
      return;
    }
    setUploadingLogo(true);
    setError("");
    setNotice("");
    try {
      await institutionProfileApi.uploadLogo(token, file);
      await refreshUser();
      setNotice("El logo se actualizó correctamente.");
    } catch (err) {
      setError(err.message || "No pudimos subir el logo.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function uploadMedia(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"].includes(file.type) || file.size > 50 * 1024 * 1024) { setError("Elegí una foto o video compatible de hasta 50 MB."); return; }
    setUploadingMedia(true); setError(""); setNotice("");
    try { await institutionProfileApi.uploadMedia(token, file); await refreshUser(); setNotice("El archivo se agregó a tu perfil."); }
    catch (err) { setError(err.message || "No pudimos subir el archivo."); }
    finally { setUploadingMedia(false); }
  }

  async function deleteMedia(mediaId) {
    try { await institutionProfileApi.deleteMedia(token, mediaId); await refreshUser(); }
    catch (err) { setError(err.message || "No pudimos eliminar el archivo."); }
  }
  return (
    <section className="institution-profile-editor">
      <header className="institution-profile-editor-heading">
        <span className="institution-welcome-eyebrow">INSTITUCIONES</span>
        <h1>Tu perfil institucional</h1>
        <p>Presentá tu organización para que artistas y profesionales conozcan tu trabajo.</p>
      </header>

      <section className="institution-verification-box">
        <div><strong>{institution.isVerified ? "Institución verificada" : institution.verificationStatus === "PENDING" ? "Verificación en revisión" : institution.verificationStatus === "REJECTED" ? "Solicitud rechazada" : "Verificá tu institución"}</strong><p>{institution.isVerified ? "Tu perfil muestra la insignia de institución verificada." : institution.verificationStatus === "PENDING" ? "Ya recibimos tu solicitud. Te avisaremos cuando haya una resolución." : institution.verificationNote || "Completá los datos y contanos cómo podemos comprobar la identidad de tu organización."}</p></div>
        {!institution.isVerified && institution.verificationStatus !== "PENDING" && <form onSubmit={requestVerification}><label>Sitio web institucional<input type="url" value={verificationWebsite} onChange={e=>setVerificationWebsite(e.target.value)} placeholder="https://..." /></label><label>Información para verificar<textarea value={verificationMessage} onChange={e=>setVerificationMessage(e.target.value)} minLength={20} maxLength={1000} required placeholder="Contanos dónde podemos corroborar la actividad de la institución..." /></label><button type="submit" disabled={requestingVerification}>{requestingVerification ? "Enviando..." : "Solicitar verificación"}</button></form>}
      </section>

      <div className="institution-profile-editor-layout">
        <aside className="institution-profile-preview">
          <img src={institution.logoUrl || genericUser} alt={`Logo de ${institution.name || "tu institución"}`} />
          <h2>{institution.name || "Nombre de tu institución"}</h2>
          <span>{institution.type || "Tipo de institución"}</span>
          <p>{institution.city || "Localidad"}{institution.country ? `, ${institution.country}` : ""}</p>
          {institution.description && <p className="institution-profile-preview-description">{institution.description}</p>}
          {institution.specialties?.length > 0 && <div className="institution-profile-specialties">{institution.specialties.map((item) => <span key={item}>{item}</span>)}</div>}
          {institution.website && <a href={institution.website} target="_blank" rel="noreferrer">Visitar sitio web ↗</a>}
          <button type="button" onClick={() => logoInputRef.current?.click()} disabled={uploadingLogo}>
            {uploadingLogo ? "Subiendo logo..." : institution.logoUrl ? "Cambiar logo" : "Agregar logo"}
          </button>
          <input ref={logoInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadLogo} hidden />
          <small>JPG, PNG o WEBP · máximo 5 MB</small>
          <div className="institution-media-manager"><h3>Fotos y videos del perfil</h3><button type="button" onClick={() => mediaInputRef.current?.click()} disabled={uploadingMedia}>{uploadingMedia ? "Subiendo..." : "Agregar foto o video"}</button><input ref={mediaInputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={uploadMedia} hidden /><div className="institution-media-list">{(institution.media || []).map((item) => <div key={item.id}>{item.type === "video" ? <video src={item.url} controls /> : <img src={item.url} alt={item.fileName || "Foto institucional"} />}<button type="button" onClick={() => deleteMedia(item.id)}>Eliminar</button></div>)}</div></div>
        </aside>

        <details className="profile-editor-dropdown institution-profile-dropdown"><summary><span>Editar información de la institución</span><span aria-hidden="true">⌄</span></summary><form className="institution-profile-form" onSubmit={saveProfile}>
          <div className="institution-profile-form-heading">
            <div><h2>Información de la institución</h2><p>Estos datos se mostrarán en tu perfil público.</p></div>
            {institution.isVerified && <span className="institution-profile-verified">Institución verificada</span>}
          </div>
          <label>Nombre de la institución<input name="name" value={form.name} onChange={updateField} minLength={2} maxLength={100} required /></label>
          <label>Tipo de institución<select name="type" value={form.type} onChange={updateField}>{institutionTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
          <label>Presentación<textarea name="description" value={form.description} onChange={updateField} maxLength={1000} rows={5} placeholder="Contá quiénes son, qué actividades realizan y qué proyectos desarrollan..." /></label>
          <LocationPicker country={form.country} city={form.city} onCountryChange={value=>setForm(current=>({...current,country:value,city:""}))} onCityChange={value=>setForm(current=>({...current,city:value}))} />
          <label>Sitio web<input name="website" type="text" value={form.website} onChange={updateField} maxLength={255} placeholder="www.tuinstitucion.org" /></label>
          <label>Especialidades <span>(separadas por coma)</span><input name="specialties" value={form.specialties} onChange={updateField} placeholder="Ópera, Conciertos, Formación vocal" /></label>
          {error && <p className="institution-profile-error" role="alert">{error}</p>}
          {notice && <p className="institution-profile-notice" role="status">{notice}</p>}
          <button className="institution-profile-save" type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar perfil"}</button>
        </form></details>
      </div>
    </section>
  );
}

export default InstitutionProfile;
