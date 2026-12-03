import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function AdminPanel() {
  const { token } = useAuth();
  const [tab, setTab] = useState("verifications");
  const [overview, setOverview] = useState(null);
  const [institutions, setInstitutions] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [summary, verificationData, userData, reportData] = await Promise.all([
        adminApi.overview(token), adminApi.institutions(token), adminApi.users(token), adminApi.reports(token)
      ]);
      setOverview(summary.overview); setInstitutions(verificationData.institutions || []);
      setUsers(userData.users || []); setReports(reportData.reports || []);
    } catch (err) { setError(err.message || "No se pudo cargar el panel administrativo."); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function verify(item, decision) {
    setBusy(item.id); setError("");
    try { await adminApi.verifyInstitution(token, item.id, decision); await load(); }
    catch (err) { setError(err.message); } finally { setBusy(""); }
  }
  async function searchUsers(event) {
    event.preventDefault();
    try { const data = await adminApi.users(token, query); setUsers(data.users || []); }
    catch (err) { setError(err.message); }
  }
  async function suspend(user) {
    const suspended = !user.suspendedAt;
    const reason = suspended ? window.prompt("Motivo de la suspensión:") : null;
    if (suspended && reason === null) return;
    setBusy(user.id);
    try { await adminApi.suspendUser(token, user.id, suspended, reason); await load(); }
    catch (err) { setError(err.message); } finally { setBusy(""); }
  }
  async function updateReport(report, status) {
    setBusy(report.id);
    try { await adminApi.updateReport(token, report.id, status); await load(); }
    catch (err) { setError(err.message); } finally { setBusy(""); }
  }

  return <section className="admin-panel">
    <header><p className="discover-eyebrow">GESTIÓN INTERNA</p><h1>Administración de Linkea</h1><p>Verificaciones, cuentas y reportes de la comunidad.</p></header>
    {overview && <div className="admin-overview-grid">{Object.entries({ "Usuarios": overview.users, "Talentos": overview.talents, "Instituciones": overview.institutions, "Verificaciones pendientes": overview.pendingVerifications, "Denuncias abiertas": overview.openReports, "Cuentas suspendidas": overview.suspendedUsers }).map(([label, value]) => <article key={label}><strong>{value}</strong><span>{label}</span></article>)}</div>}
    <nav className="admin-tabs">{[["verifications","Verificaciones"],["users","Usuarios"],["reports","Denuncias"]].map(([id,label]) => <button type="button" key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
    {error && <p role="alert" className="admin-error">{error}</p>}
    {tab === "verifications" && <div className="admin-list">{institutions.map((item) => <article key={item.id}>
      <div><strong>{item.name}</strong><p>{item.type} · {item.city || "Sin ciudad"} · @{item.user.username}</p><p>{item.verificationMessage}</p>{item.verificationWebsite && <a href={item.verificationWebsite} target="_blank" rel="noreferrer">Sitio / evidencia</a>}</div>
      <div className="admin-actions"><button disabled={!!busy} onClick={()=>verify(item,"APPROVED")}>Aprobar</button><button disabled={!!busy} onClick={()=>verify(item,"REJECTED")}>Rechazar</button></div>
    </article>)}{!institutions.length && <p>No hay solicitudes pendientes.</p>}</div>}
    {tab === "users" && <><form className="admin-search" onSubmit={searchUsers}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por usuario o email"/><button>Buscar</button></form><div className="admin-list">{users.map(user=><article key={user.id}><div><strong>{user.profile?.displayName || user.institutionProfile?.name || user.username}</strong><p>@{user.username} · {user.email} · {user.accountType}</p><small>{user.suspendedAt ? "Suspendida" : "Activa"} · {user.emailVerifiedAt ? "Email verificado" : "Email pendiente"}</small></div><button disabled={!!busy} onClick={()=>suspend(user)}>{user.suspendedAt?"Reactivar":"Suspender"}</button></article>)}</div></>}
    {tab === "reports" && <div className="admin-list">{reports.map(report=><article key={report.id}><div><strong>{report.reason}</strong><p>Denunciante: @{report.author.username} · Cuenta: @{report.target.username}</p><p>{report.details || "Sin detalles adicionales."}</p></div><div className="admin-actions"><button disabled={!!busy} onClick={()=>updateReport(report,"REVIEWING")}>En revisión</button><button disabled={!!busy} onClick={()=>updateReport(report,"RESOLVED")}>Resolver</button><button disabled={!!busy} onClick={()=>updateReport(report,"DISMISSED")}>Descartar</button></div></article>)}{!reports.length && <p>No hay denuncias pendientes.</p>}</div>}
    <button className="admin-refresh" onClick={load}>Actualizar panel</button>
  </section>;
}
