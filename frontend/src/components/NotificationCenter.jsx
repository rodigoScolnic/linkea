import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { notificationsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

function NotificationCenter() {
  const { token, isGuest } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const groupedNotifications = useMemo(() => {
    const groups = new Map();
    notifications.forEach((item) => {
      const day = new Date(item.createdAt).toLocaleDateString("en-CA");
      const key = [item.type, item.actorId || "system", item.link || "", day].join("|");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    return [...groups.values()].map((items) => ({ ...items[0], groupedItems: items, groupCount: items.length, readAt: items.every((item) => item.readAt) ? items[0].readAt : null }));
  }, [notifications]);

  const loadNotifications = useCallback(async () => {
    if (!token || isGuest) return;
    try {
      const data = await notificationsApi.list(token);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setError("");
    } catch (err) {
      setError(err.message || "No pudimos cargar las notificaciones.");
    } finally {
      setLoading(false);
    }
  }, [token, isGuest]);

  useEffect(() => {
    loadNotifications();
    const handleNotificationsChanged = () => loadNotifications();
    window.addEventListener("linkea:notifications-changed", handleNotificationsChanged);
    return () => window.removeEventListener("linkea:notifications-changed", handleNotificationsChanged);
  }, [loadNotifications]);

  function getNotificationDestination(notification) {
    const link = notification.link || "";
    if (link.startsWith("/home/")) return link;
    const section = link.replace(/^#/, "");
    const destinations = {
      contactos: "/home/contactos",
      oportunidades: "/home/oportunidades",
      mensajes: "/home/mensajes"
    };
    if (destinations[section]) return destinations[section];
    if (notification.type === "CHAT_MESSAGE") return "/home/mensajes";
    if (notification.type === "PROFESSIONAL_INVITATION" || notification.type === "INVITATION_RESPONSE") return "/home/contactos";
    if (notification.type === "NEW_OPPORTUNITY" || notification.type === "NEW_APPLICATION" || notification.type === "APPLICATION_UPDATE") return "/home/oportunidades";
    return "/home/perfil";
  }

  async function openNotification(notification) {
    if (!notification.readAt) {
      try {
        const ids = notification.groupedItems.map((item) => item.id);
        await Promise.all(notification.groupedItems.filter((item) => !item.readAt).map((item) => notificationsApi.markRead(token, item.id)));
        const now = new Date().toISOString();
        setNotifications((current) => current.map((item) => ids.includes(item.id) ? { ...item, readAt: now } : item));
        setUnreadCount((count) => Math.max(0, count - notification.groupedItems.filter((item) => !item.readAt).length));
        window.dispatchEvent(new Event("linkea:notifications-changed"));
      } catch (err) {
        setError(err.message || "No pudimos actualizar la notificación.");
        return;
      }
    }
    navigate(getNotificationDestination(notification));
  }

  async function markAllRead() {
    try {
      await notificationsApi.markAllRead(token);
      const now = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || now })));
      setUnreadCount(0);
      window.dispatchEvent(new Event("linkea:notifications-changed"));
    } catch (err) { setError(err.message || "No pudimos actualizar las notificaciones."); }
  }

  if (isGuest) return null;

  return (
    <section className="notification-center" id="notificaciones">
      <div className="notification-heading">
        <div><p className="discover-eyebrow">ACTIVIDAD</p><h2>Notificaciones {unreadCount > 0 && <span>{unreadCount}</span>}</h2><p>Enterate de las novedades de tu actividad en Linkea.</p></div>
        {unreadCount > 0 && <button type="button" onClick={markAllRead}>Marcar todas como leídas</button>}
      </div>
      {error && <p className="discover-status discover-error" role="alert">{error}</p>}
      {loading ? <p className="professional-empty">Cargando notificaciones...</p> : notifications.length === 0 ? (
        <div className="professional-empty"><strong>Estás al día</strong><p>Cuando haya novedades sobre tus invitaciones, oportunidades o postulaciones, las vas a encontrar acá.</p></div>
      ) : (
        <div className="notification-list">
          {groupedNotifications.map((item) => <button type="button" key={item.id} className={`notification-item notification-item-button ${item.readAt ? "is-read" : "is-unread"}`} onClick={() => openNotification(item)}>
            <span className="notification-dot" />
            <span className="notification-item-copy"><strong>{item.title}{item.groupCount > 1 ? ` · ${item.groupCount}` : ""}</strong><span>{item.groupCount > 1 ? `${item.message} y ${item.groupCount - 1} actividad(es) similar(es)` : item.message}</span><small>{new Date(item.createdAt).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })}</small></span>
            <span className="notification-open-hint">Abrir →</span>
          </button>)}
        </div>
      )}
    </section>
  );
}

export default NotificationCenter;
