import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { API_URL, conversationsApi, notificationsApi, profileApi, institutionProfileApi } from "../services/api";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import gUser from "../assets/images/genericUser.png";
import notificationSound from "../assets/notificationSound.js";
import "../styles/home.css";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState(undefined);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef(null);
  const notificationAudioRef = useRef(null);
  const previousUnreadCountRef = useRef(null);
  const pendingRealtimeNotificationCountRef = useRef(0);
  const { user, isGuest, token, refreshUser, logout, subscription } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isInstitution = user?.accountType === "INSTITUTION";
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    setExpandedGroup(undefined);
  }, [location.pathname]);

  function handleLogout() {
    logout();
    closeMenu();
    navigate("/", { replace: true });
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError(isInstitution ? "Elegí un logo JPG, PNG o WEBP." : "Elegí una imagen JPG, PNG o WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(isInstitution ? "El logo no puede superar los 5 MB." : "La foto no puede superar los 5 MB.");
      return;
    }
    setPhotoError("");
    setUploadingPhoto(true);
    try {
      if (isInstitution) await institutionProfileApi.uploadLogo(token, file);
      else await profileApi.uploadPhoto(token, file);
      await refreshUser();
    } catch (error) {
      setPhotoError(error.message || "No se pudo actualizar la foto.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  const loadUnreadNotifications = useCallback(async () => {
    if (!token || isGuest) {
      setHasUnreadNotifications(false);
      setHasUnreadMessages(false);
      return;
    }
    try {
      const [data, conversationsData] = await Promise.all([
        notificationsApi.list(token),
        conversationsApi.list(token)
      ]);
      const nextUnreadCount = data.unreadCount || 0;
      if (previousUnreadCountRef.current === null) {
        pendingRealtimeNotificationCountRef.current = 0;
      } else if (nextUnreadCount > previousUnreadCountRef.current) {
        const increase = nextUnreadCount - previousUnreadCountRef.current;
        const alreadyPlayed = Math.min(increase, pendingRealtimeNotificationCountRef.current);
        pendingRealtimeNotificationCountRef.current -= alreadyPlayed;
        if (increase > alreadyPlayed) {
          const audio = notificationAudioRef.current;
          if (audio) { audio.currentTime = 0; audio.play().catch(() => {}); }
        }
      }
      previousUnreadCountRef.current = nextUnreadCount;
      setHasUnreadNotifications(nextUnreadCount > 0);
      setHasUnreadMessages((conversationsData.conversations || []).some((conversation) => conversation.unreadCount > 0));
    } catch {
      // Keep navigation usable if notifications are temporarily unavailable.
    }
  }, [token, isGuest]);

  useEffect(() => {
    const audio = new Audio(notificationSound);
    audio.preload = "auto";
    notificationAudioRef.current = audio;
    return () => { audio.pause(); notificationAudioRef.current = null; };
  }, []);

  useEffect(() => {
    if (!token || isGuest) return undefined;
    const socket = io(API_URL, { auth: { token }, reconnection: true, reconnectionAttempts: Infinity });
    socket.on("notification:new", () => {
      pendingRealtimeNotificationCountRef.current += 1;
      const audio = notificationAudioRef.current;
      if (audio) { audio.currentTime = 0; audio.play().catch(() => {}); }
      window.dispatchEvent(new Event("linkea:notifications-changed"));
    });
    return () => socket.disconnect();
  }, [token, isGuest, loadUnreadNotifications]);

  useEffect(() => {
    loadUnreadNotifications();
    const interval = window.setInterval(loadUnreadNotifications, 30000);
    const handleNotificationsChanged = () => loadUnreadNotifications();
    window.addEventListener("linkea:notifications-changed", handleNotificationsChanged);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("linkea:notifications-changed", handleNotificationsChanged);
    };
  }, [loadUnreadNotifications]);

  const groups = [
    {
      id: "community",
      label: "Comunidad",
      links: [
        { to: "/home/descubrir", label: isInstitution ? "Descubrir talentos" : "Descubrir" },
        ...(!isGuest ? (isInstitution
          ? [{ to: "/home/favoritos", label: "Talentos guardados" }]
          : [
              { to: "/home/likes", label: "Mis likes" },
              { to: "/home/likes-recibidos", label: "Likes recibidos" }
            ]) : []),
        ...(!isGuest ? [{ to: "/home/contactos", label: "Contactos profesionales" }] : [])
      ]
    },
    ...(!isGuest ? [{
      id: "opportunities",
      label: "Oportunidades",
      links: [{ to: "/home/oportunidades", label: isInstitution ? "Mis convocatorias" : "Explorar oportunidades" },
        ...(!isInstitution ? [{ to: "/home/postulaciones", label: "Historial de postulaciones" }] : [])]
    }, {
      id: "communication",
      label: "Comunicación",
      links: [
        { to: "/home/mensajes", label: "Mensajes", messages: true },
        { to: "/home/notificaciones", label: "Notificaciones", notifications: true }
      ]
    }] : []),
    ...(user?.isAdmin ? [{ id: "admin", label: "Administración", links: [{ to: "/home/admin", label: "Panel de administración" }] }] : []),
    {
      id: "account",
      label: "Mi cuenta",
      links: [
        { to: "/home/perfil", label: "Mi perfil" },
        ...(!isGuest ? [{ to: "/home/plan", label: "Mi plan" }] : [])
      ]
    }
  ];

  const groupContainsCurrentRoute = (group) => group.links.some((link) =>
    location.pathname === link.to || location.pathname.startsWith(link.to + "/")
  );

  return (
    <nav className="navbar">
      <div className="navbar-brand-area">
        {user && !isGuest ? (
          <>
            <div className="navbar-account-summary">
              <button className="navbar-profile-avatar" type="button" onClick={() => photoInputRef.current?.click()} disabled={uploadingPhoto} aria-label={isInstitution ? "Cambiar logo institucional" : "Cambiar foto de perfil"} title={uploadingPhoto ? "Subiendo..." : isInstitution ? "Cambiar logo institucional" : "Cambiar foto de perfil"}>
                <img src={(isInstitution ? user.institutionProfile?.logoUrl : user.profile?.photoUrl) || gUser} alt={isInstitution ? "Logo de tu institución" : "Tu foto de perfil"} />
                <span aria-hidden="true">{uploadingPhoto ? "…" : "＋"}</span>
              </button>
              {subscription && (
                <span className={`navbar-plan-badge premium-plan-chip ${subscription.isPremium ? "is-premium" : "is-free"}`}>
                  {subscription.isPremium ? "✦ PREMIUM" : "GRATUITO"}
                </span>
              )}
            </div>
            <input ref={photoInputRef} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} aria-label={isInstitution ? "Seleccionar nuevo logo institucional" : "Seleccionar nueva foto de perfil"} />
            {photoError && <span className="navbar-photo-error" role="alert">{photoError}</span>}
          </>
        ) : (
          <NavLink to="/home" className="logo" onClick={closeMenu} aria-label="Linkea, inicio">
            <span className="logo-mark">L</span><span>linkea</span>
          </NavLink>
        )}
      </div>
      <button
        className={`hamburger ${menuOpen ? "active" : ""}`}
        onClick={() => setMenuOpen((open) => !open)}
        aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={menuOpen}
        aria-controls="home-navigation"
        type="button"
      >
        <span></span><span></span><span></span>
      </button>
      <ul id="home-navigation" className={`nav-links ${menuOpen ? "open" : ""}`}>
        <li className="nav-home-item">
          <NavLink end to="/home/inicio" onClick={closeMenu}>Inicio</NavLink>
        </li>
        {groups.map((group) => {
          const isExpanded = expandedGroup === undefined
            ? groupContainsCurrentRoute(group)
            : expandedGroup === group.id;
          return (
            <li className={`nav-group ${isExpanded ? "is-expanded" : ""}`} key={group.id}>
              <button
                type="button"
                className={`nav-group-trigger ${groupContainsCurrentRoute(group) ? "is-current" : ""}`}
                aria-expanded={isExpanded}
                onClick={() => setExpandedGroup(isExpanded ? null : group.id)}
              >
                {group.label}<span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </button>
              <ul className="nav-submenu">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <NavLink
                      end
                      to={link.to}
                      onClick={closeMenu}
                      className={({ isActive }) => [
                        isActive ? "active" : "",
                        link.notifications || link.messages ? "nav-notifications-link" : ""
                      ].filter(Boolean).join(" ")}
                    >
                      {link.label}
                      {link.messages && hasUnreadMessages && <span className="nav-notification-indicator" aria-label="Tenés mensajes sin leer" />}
                      {link.notifications && hasUnreadNotifications && <span className="nav-notification-indicator" aria-label="Tenés notificaciones sin leer" />}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
        <li className="nav-logout-item">
          <button type="button" className="nav-logout-button" onClick={handleLogout}>
            {isGuest ? "Salir del modo visitante" : "Cerrar sesión"}
          </button>
        </li>
      </ul>
    </nav>
  );
}

export default Navbar;
