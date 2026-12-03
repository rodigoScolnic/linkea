import { useEffect, useState } from "react";
import { opportunitiesApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

const labels = { SUBMITTED: "Enviada", REVIEWING: "En evaluación", SELECTED: "Seleccionada", REJECTED: "No seleccionada" };

export default function ApplicationHistory() {
  const { token } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    opportunitiesApi.myApplications(token).then((data) => setApplications(data.applications || []))
      .catch((err) => setError(err.message || "No pudimos cargar tu historial."))
      .finally(() => setLoading(false));
  }, [token]);

  return <section className="application-history">
    <header><p className="discover-eyebrow">MI ACTIVIDAD</p><h1>Historial de postulaciones</h1><p>Consultá todas tus postulaciones, incluso las que corresponden a convocatorias cerradas.</p></header>
    {loading ? <p>Cargando historial...</p> : error ? <p role="alert">{error}</p> : !applications.length ? <div className="application-history-empty"><strong>Todavía no realizaste postulaciones.</strong><p>Cuando te postules a una convocatoria, vas a poder seguir su estado desde acá.</p></div> :
      <div className="application-history-list">{applications.map((application) => {
        const opportunity = application.opportunity;
        const expired = opportunity.deadline && new Date(opportunity.deadline) < new Date();
        const closed = opportunity.status === "CLOSED" || expired;
        return <article key={application.id} className="application-history-card">
          <div><span className="application-history-date">{new Date(application.createdAt).toLocaleDateString("es-AR")}</span><h2>{opportunity.title}</h2>
            <p>{opportunity.institution?.institutionProfile?.name || opportunity.institution?.username} · {[opportunity.city, opportunity.country].filter(Boolean).join(", ") || "Ubicación no especificada"}</p>
            <small>{opportunity.type} · {(opportunity.vocalRegisters || []).join(", ") || "Todos los registros"}</small>
          </div>
          <div className="application-history-state"><span className={"application-status status-" + application.status.toLowerCase()}>{labels[application.status] || application.status}</span><small>{closed ? "Convocatoria cerrada" : "Convocatoria activa"}</small></div>
        </article>;
      })}</div>}
  </section>;
}
