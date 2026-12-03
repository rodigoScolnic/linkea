import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { authApi } from "../services/api";

export default function AccountActionPage({ mode }) {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState(mode === "verify" ? "loading" : "idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (mode !== "verify") return;
    if (!token) { setStatus("error"); setMessage("El enlace no contiene un código válido."); return; }
    authApi.confirmVerification(token).then(() => {
      setStatus("success"); setMessage("Tu correo quedó verificado. Ya podés iniciar sesión en Linkea.");
    }).catch((error) => { setStatus("error"); setMessage(error.message || "No pudimos verificar el correo."); });
  }, [mode, token]);

  async function submit(event) {
    event.preventDefault();
    setStatus("loading"); setMessage("");
    try {
      await authApi.resetPassword(token, password);
      setStatus("success"); setMessage("Tu contraseña se actualizó. Ya podés iniciar sesión.");
    } catch (error) { setStatus("error"); setMessage(error.message || "No pudimos cambiar la contraseña."); }
  }

  return <main className="account-action-page">
    <section className="account-action-card">
      <span className="account-action-brand">linkea</span>
      <p className="discover-eyebrow">{mode === "verify" ? "SEGURIDAD DE CUENTA" : "RECUPERACIÓN DE ACCESO"}</p>
      <h1>{mode === "verify" ? "Verificá tu correo" : "Elegí una nueva contraseña"}</h1>
      {mode === "reset" && status !== "success" ? <>{!token && <p className="account-action-error">El enlace no es válido. Solicitá uno nuevo desde el inicio de sesión.</p>}<form onSubmit={submit}>
        <label>Nueva contraseña<input type="password" minLength="8" maxLength="72" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        {status === "error" && <p className="account-action-error">{message}</p>}<button type="submit" disabled={status === "loading" || !token}>{status === "loading" ? "Guardando..." : "Actualizar contraseña"}</button>
      </form></> : <p className={status === "error" ? "account-action-error" : "account-action-message"}>{status === "loading" ? "Estamos validando el enlace..." : message}</p>}
      <Link to="/">Volver a Linkea</Link>
    </section>
  </main>;
}
