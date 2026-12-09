import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { VOCAL_REGISTERS } from "../constants/vocalRegisters";
import { authApi } from "../services/api";

const AuthForm = () => {
  const { login, register, enterGuest } = useAuth();
  const navigate = useNavigate();

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [accountType, setAccountType] = useState("TALENT");
  const [registerStep, setRegisterStep] = useState(1);
  const [gender, setGender] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [experience, setExperience] = useState("");
  const [interests, setInterests] = useState([]);
  const [languages, setLanguages] = useState("");
  const [repertoire, setRepertoire] = useState("");
  const [institutionDescription, setInstitutionDescription] = useState("");
  const [country, setCountry] = useState("");
  const [website, setWebsite] = useState("");
  const [specialties, setSpecialties] = useState("");
  const [profilePhoto, setProfilePhoto] = useState(null);

  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [institutionName, setInstitutionName] = useState("");
  const [institutionType, setInstitutionType] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [vocalRegister, setVocalRegister] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [accountNotice, setAccountNotice] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryNotice, setRecoveryNotice] = useState("");

  useEffect(() => {
    if (!isRegisterOpen) return undefined;
    function handleEscape(event) {
      if (event.key === "Escape" && !submitting) closeRegister();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isRegisterOpen, submitting]);

  function closeRegister() {
    setIsRegisterOpen(false);
    setError("");
  }

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(identifier.trim(), loginPassword);
      navigate("/home", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "No se pudo iniciar sesión.");
      if (requestError.code === "EMAIL_NOT_VERIFIED") {
        setRecoveryEmail(identifier.includes("@") ? identifier.trim() : "");
        setAccountNotice("Tu correo todavía no está verificado. Ingresá el email de tu cuenta y reenviamos el enlace.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    setError("");
    if (!profilePhoto) { setError("La foto de perfil es obligatoria."); return; }
    if (profilePhoto.size > 5 * 1024 * 1024) { setError("La foto no puede superar los 5 MB."); return; }
    setSubmitting(true);
    try {
      const photoBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(new Error("No se pudo leer la foto seleccionada."));
        reader.readAsDataURL(profilePhoto);
      });
      const split = value => value.split(",").map(item => item.trim()).filter(Boolean);
      const userData = {
        accountType, email: email.trim(), username: username.trim(), password: registerPassword,
        photoBase64, photoMimeType: profilePhoto.type,
        ...(accountType === "TALENT" ? {
          displayName: displayName.trim(), vocalRegister, gender, bio: bio.trim(), city: city.trim(),
          experience, interests, languages: split(languages), repertoire: split(repertoire)
        } : {
          institutionName: institutionName.trim(), institutionType, description: institutionDescription.trim(),
          city: city.trim(), country: country.trim(), website: website.trim() || null, specialties: split(specialties)
        })
      };
      const registration = await register(userData);
      closeRegister();
      setAccountNotice(registration.emailSent ? "Creamos tu cuenta. Revisá tu correo y confirmá el enlace para poder iniciar sesión." : "Creamos tu cuenta, pero todavía no está configurado el envío de correos. El equipo de Linkea debe completar esa configuración.");
      setRecoveryEmail(email.trim());
    } catch (requestError) {
      setError(requestError.message || "No se pudo crear la cuenta.");
    } finally {
      setSubmitting(false);
    }
  }

  function toggleInterest(value) {
    setInterests(current => current.includes(value) ? current.filter(item => item !== value) : current.length < 5 ? [...current, value] : current);
  }

  function validateRegistrationStep() {
    if (registerStep === 1) return true;
    if (registerStep === 2) return accountType === "TALENT"
      ? displayName.trim().length >= 2 && !!gender && !!vocalRegister
      : institutionName.trim().length >= 2 && !!institutionType;
    if (registerStep === 3) return email.includes("@") && username.trim().length >= 3 && registerPassword.length >= 8;
    if (registerStep === 4) return accountType === "TALENT"
      ? bio.trim().length >= 20 && city.trim().length >= 2 && !!experience && interests.length > 0
      : institutionDescription.trim().length >= 20 && city.trim().length >= 2 && country.trim().length >= 2 && specialties.trim().length > 0;
    return !!profilePhoto && profilePhoto.size <= 5 * 1024 * 1024 && ["image/jpeg", "image/png", "image/webp"].includes(profilePhoto.type);
  }

  function advanceRegistration() {
    if (!validateRegistrationStep()) {
      setError(registerStep === 5 ? "Elegí una foto JPG, PNG o WEBP de hasta 5 MB." : "Completá todos los campos obligatorios para continuar.");
      return;
    }
    setError("");
    setRegisterStep(step => Math.min(5, step + 1));
  }

  return (
    <>
      <section className="auth-form">
        <h3>Inicia sesión</h3>
        <form onSubmit={handleLogin}>
          <input id="login-identifier" name="identifier" type="text" placeholder="Usuario o email" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
          <div className="auth-password-field"><input id="login-password" name="password" type={showLoginPassword ? "text" : "password"} placeholder="Contraseña" autoComplete="current-password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} required /><button type="button" className="auth-password-toggle" aria-label={showLoginPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showLoginPassword} onClick={() => setShowLoginPassword((visible) => !visible)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showLoginPassword && <path d="m3 3 18 18" />}</svg></button></div>
          <button type="submit" disabled={submitting}>{submitting ? "Un momento..." : "Comenzar"}</button>
        </form>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {accountNotice && <div className="auth-account-notice"><p>{accountNotice}</p>{!recoveryEmail && <input type="email" value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} placeholder="Email de tu cuenta" required />}<button type="button" disabled={!recoveryEmail.includes("@")} onClick={async () => { try { await authApi.resendVerification(recoveryEmail); setAccountNotice("Si la cuenta necesita verificación, enviamos un nuevo enlace."); } catch (err) { setAccountNotice(err.message); } }}>Reenviar verificación</button></div>}
        <button className="register-trigger" type="button" onClick={() => { setForgotOpen((open) => !open); setRecoveryNotice(""); }}>¿Olvidaste tu contraseña?</button>
        {forgotOpen && <form className="auth-recovery-form" onSubmit={async (event) => { event.preventDefault(); setRecoveryNotice(""); try { const result = await authApi.forgotPassword(recoveryEmail.trim()); setRecoveryNotice(result.message || "Si el correo está registrado, recibirás un enlace."); } catch (err) { setRecoveryNotice(err.message); } }}><input type="email" value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} placeholder="Tu correo electrónico" required /><button type="submit">Enviar enlace</button>{recoveryNotice && <small role="status">{recoveryNotice}</small>}</form>}
        <p>Si no tenés cuenta{" "}
          <button className="register-trigger" type="button" onClick={() => { setError(""); setRegisterStep(1); setIsRegisterOpen(true); }}>Registrate</button>
        </p>
        <button className="guest-button" type="button" onClick={() => { setError(""); enterGuest(); navigate("/home", { replace: true }); }}>Entrar como visitante</button>
      </section>

      {isRegisterOpen && (
        <div className="register-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) closeRegister(); }}>
          <section className="register-modal" role="dialog" aria-modal="true" aria-labelledby="register-modal-title">
            <button className="register-modal-close" type="button" aria-label="Cerrar registro" onClick={closeRegister} disabled={submitting}>×</button>
            <h2 id="register-modal-title">Creá tu cuenta</h2>
            <p className="register-modal-description">Elegí cómo querés formar parte.</p>

            <div className="register-stepper" aria-label={`Paso ${registerStep} de 5`}>
              {[1,2,3,4,5].map(step => <span key={step} style={{display:"inline-block",width:"19%",height:4,marginRight:"1%",borderRadius:4,background:step<=registerStep?"#e8c56f":"#382b30"}} />)}
            </div>
            <p className="register-modal-description">PASO {registerStep} DE 5 · {["Tipo de cuenta","Tus datos","Acceso a Linkea","Tu perfil","Foto de perfil"][registerStep-1]}</p>
            {registerStep === 1 && <div className="account-type-options" role="group" aria-label="Tipo de cuenta">
              <button type="button" className={accountType === "TALENT" ? "account-type-option active" : "account-type-option"} onClick={() => { setAccountType("TALENT"); setError(""); }}>
                <span className="account-type-icon">👤</span><strong>Soy talento</strong><small>Cantante o artista</small>
              </button>
              <button type="button" className={accountType === "INSTITUTION" ? "account-type-option active" : "account-type-option"} onClick={() => { setAccountType("INSTITUTION"); setError(""); }}>
                <span className="account-type-icon">🏛️</span><strong>Soy institución</strong><small>Teatro, compañía, coro...</small>
              </button>
            </div>}
            {registerStep === 2 && (accountType === "TALENT" ? <>
              <input type="text" placeholder="¿Cómo te llamás? / Nombre artístico" value={displayName} onChange={event => setDisplayName(event.target.value)} minLength={2} maxLength={60} required />
              <label className="register-field-label">Género</label>
              <select value={gender} onChange={event => setGender(event.target.value)} required><option value="">Seleccioná tu género</option><option>Masculino</option><option>Femenino</option><option>Prefiero no contestar</option></select>
              <label className="register-field-label">Registro vocal</label>
              <select value={vocalRegister} onChange={event => setVocalRegister(event.target.value)} required><option value="">Seleccioná tu registro vocal</option>{VOCAL_REGISTERS.map(register => <option key={register} value={register}>{register}</option>)}</select>
            </> : <>
              <input type="text" placeholder="Nombre de la institución" value={institutionName} onChange={event => setInstitutionName(event.target.value)} minLength={2} maxLength={100} required />
              <label className="register-field-label">Tipo de institución</label>
              <select value={institutionType} onChange={event => setInstitutionType(event.target.value)} required><option value="">Seleccioná una categoría</option>{["Teatro","Compañía","Conservatorio","Coro","Agencia","Otra"].map(item => <option key={item}>{item}</option>)}</select>
            </>)}
            {registerStep === 3 && <>
              <input type="email" placeholder="Correo electrónico" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
              <input type="text" placeholder="Elegí un nombre de usuario" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} minLength={3} maxLength={30} required />
              <div className="auth-password-field register-password-field"><input type={showRegisterPassword ? "text" : "password"} placeholder="Contraseña (mínimo 8 caracteres)" autoComplete="new-password" value={registerPassword} onChange={event => setRegisterPassword(event.target.value)} minLength={8} required /><button type="button" className="auth-password-toggle" aria-label={showRegisterPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setShowRegisterPassword(visible => !visible)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg></button></div>
            </>}
            {registerStep === 4 && (accountType === "TALENT" ? <>
              <textarea placeholder="Biografía (mínimo 20 caracteres)" value={bio} onChange={event => setBio(event.target.value)} minLength={20} maxLength={500} required />
              <input type="text" placeholder="Ciudad" value={city} onChange={event => setCity(event.target.value)} required />
              <label className="register-field-label">Experiencia</label>
              <select value={experience} onChange={event => setExperience(event.target.value)} required><option value="">Seleccioná tu experiencia</option>{["Estudiante","Amateur","Semiprofesional","Profesional"].map(item => <option key={item}>{item}</option>)}</select>
              <label className="register-field-label">Intereses (elegí al menos uno, hasta cinco)</label>
              <div className="account-type-options" style={{display:"flex",flexWrap:"wrap",gap:7}}>{["Ópera","Teatro musical","Música de cámara","Oratorio","Zarzuela","Lied y canción de cámara","Música sacra","Música coral","Conciertos y recitales","Música contemporánea","Música barroca","Música clásica","Música popular","Comedia musical","Docencia y formación vocal"].map(item => <button key={item} type="button" className={interests.includes(item)?"account-type-option active":"account-type-option"} style={{minWidth:0,flex:"1 1 42%",padding:8}} onClick={()=>toggleInterest(item)}>{item}</button>)}</div>
              <input type="text" placeholder="Idiomas (opcional, separados por coma)" value={languages} onChange={event => setLanguages(event.target.value)} />
              <input type="text" placeholder="Repertorio (opcional, separado por coma)" value={repertoire} onChange={event => setRepertoire(event.target.value)} />
            </> : <>
              <textarea placeholder="Descripción institucional (mínimo 20 caracteres)" value={institutionDescription} onChange={event => setInstitutionDescription(event.target.value)} minLength={20} maxLength={1000} required />
              <input type="text" placeholder="Ciudad" value={city} onChange={event => setCity(event.target.value)} required />
              <input type="text" placeholder="País" value={country} onChange={event => setCountry(event.target.value)} required />
              <input type="url" placeholder="Sitio web (opcional)" value={website} onChange={event => setWebsite(event.target.value)} />
              <input type="text" placeholder="Especialidades (separadas por coma)" value={specialties} onChange={event => setSpecialties(event.target.value)} required />
            </>)}
            {registerStep === 5 && <>
              <p className="register-modal-description">La foto de perfil es obligatoria. Podés sumar fotos, videos y audios al portfolio después.</p>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {setProfilePhoto(event.target.files?.[0] || null);setError("");}} required />
              {profilePhoto && <p>{profilePhoto.name} · {(profilePhoto.size/1024/1024).toFixed(1)} MB</p>}
            </>}
            {error && <p className="register-modal-error" role="alert">{error}</p>}
            <div style={{display:"flex",gap:8,marginTop:12}}>
              {registerStep > 1 && <button type="button" className="register-trigger" onClick={()=>{setError("");setRegisterStep(step=>step-1);}}>Atrás</button>}
              {registerStep < 5
                ? <button type="button" disabled={!validateRegistrationStep()} onClick={advanceRegistration}>Continuar</button>
                : <button type="button" disabled={submitting || !validateRegistrationStep()} onClick={handleRegister}>{submitting?"Creando cuenta...":"Crear cuenta"}</button>}
            </div>
            <p className="register-modal-footer">¿Ya tenés cuenta?{" "}
              <button type="button" onClick={closeRegister}>Iniciá sesión</button>
            </p>
          </section>
        </div>
      )}
    </>
  );
};

export default AuthForm;
