import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { profileApi } from "../services/api";
import { VOCAL_REGISTERS } from "../constants/vocalRegisters";
import { TALENT_INTERESTS } from "../constants/talentInterests";
import LocationPicker, { LanguagePicker } from "./LocationPicker.jsx";

const experiences=["Estudiante","Amateur","Semiprofesional","Profesional"];
const genders=["Masculino","Femenino","Prefiero no contestar"];

function TalentProfile() {
  const {token,refreshUser}=useAuth();
  const [form,setForm]=useState(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{let active=true;(async()=>{try{const r=await profileApi.get(token);const p=r.profile||{};if(active)setForm({displayName:p.displayName||"",vocalRegister:p.vocalRegister||"Aún no sé",bio:p.bio||"",city:p.city||"",country:p.country||"",birthDate:p.birthDate?p.birthDate.slice(0,10):"",interests:p.interests||[],gender:p.gender||"",languages:p.languages||[],experience:p.experience||"",repertoire:(p.repertoire||[]).join(", ")});}catch(e){if(active)setError(e.message||"No pudimos cargar tu perfil.");}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[token]);
  const update=(key,value)=>setForm(current=>({...current,[key]:value}));
  const toggleInterest=value=>update("interests",form.interests.includes(value)?form.interests.filter(x=>x!==value):form.interests.length<5?[...form.interests,value]:form.interests);
  async function save(event){event.preventDefault();setSaving(true);setError("");setNotice("");try{await profileApi.update(token,{...form,birthDate:form.birthDate?new Date(form.birthDate+"T12:00:00-03:00").toISOString():null,gender:form.gender||null,experience:form.experience||null,repertoire:form.repertoire.split(",").map(x=>x.trim()).filter(Boolean)});await refreshUser();setNotice("Tu perfil se actualizó correctamente.");}catch(e){setError(e.message||"No pudimos guardar los cambios.");}finally{setSaving(false);}}
  if(loading)return <section className="institution-profile-editor"><p>Cargando tu perfil...</p></section>;
  if(!form)return <section className="institution-profile-editor"><p className="institution-profile-error">{error}</p></section>;
  return <section className="institution-profile-editor talent-profile-editor">
    <header className="institution-profile-editor-heading"><span className="institution-welcome-eyebrow">TALENTOS</span><h1>Tu perfil profesional</h1><p>Actualizá tu información para que las instituciones puedan conocerte.</p></header>
    <details className="profile-editor-dropdown"><summary><span>Editar información de mi perfil</span><span aria-hidden="true">⌄</span></summary><form className="institution-profile-form" onSubmit={save}>
      <div className="institution-profile-form-heading"><div><h2>Información personal y artística</h2><p>Los datos que compartís en tu perfil público.</p></div></div>
      <label>Nombre artístico<input value={form.displayName} onChange={e=>update("displayName",e.target.value)} minLength={2} maxLength={60} required /></label>
      <label>Registro vocal<select value={form.vocalRegister} onChange={e=>update("vocalRegister",e.target.value)}>{VOCAL_REGISTERS.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Biografía<textarea value={form.bio} onChange={e=>update("bio",e.target.value)} maxLength={500} rows={4}/></label>
      <LocationPicker country={form.country} city={form.city} onCountryChange={v=>{update("country",v);update("city","");}} onCityChange={v=>update("city",v)} />
      <label>Fecha de nacimiento<input type="date" value={form.birthDate} onChange={e=>update("birthDate",e.target.value)}/></label>
      <label>Género<select value={form.gender} onChange={e=>update("gender",e.target.value)}><option value="">Sin especificar</option>{genders.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Experiencia<select value={form.experience} onChange={e=>update("experience",e.target.value)}><option value="">Seleccioná tu experiencia</option>{experiences.map(x=><option key={x}>{x}</option>)}</select></label>
      <div><strong className="talent-profile-label">Intereses (hasta cinco)</strong><div className="talent-profile-chips">{TALENT_INTERESTS.map(x=><button type="button" key={x} aria-pressed={form.interests.includes(x)} className={form.interests.includes(x)?"is-active":""} onClick={()=>toggleInterest(x)}>{x}</button>)}</div></div>
      <div><strong className="talent-profile-label">Idiomas</strong><LanguagePicker value={form.languages} onChange={v=>update("languages",v)}/></div>
      <label>Repertorio <span>(separado por coma)</span><textarea value={form.repertoire} onChange={e=>update("repertoire",e.target.value)} rows={3}/></label>
      {error&&<p className="institution-profile-error" role="alert">{error}</p>}
      {notice&&<p className="institution-profile-notice" role="status">{notice}</p>}
      <button className="institution-profile-save" type="submit" disabled={saving}>{saving?"Guardando...":"Guardar perfil"}</button>
    </form></details>
  </section>;
}
export default TalentProfile;
