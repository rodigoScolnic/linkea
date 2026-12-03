import { useMemo, useRef, useState } from "react";
import genericUser from "../assets/images/genericUser.png";

function ProfileMediaCarousel({ cover, media = [], alt = "Contenido del perfil" }) {
  const items = useMemo(() => [...(cover ? [{ id: "cover", url: cover, type: "image", fileName: alt }] : []), ...media.filter((item) => item.url !== cover)], [cover, media, alt]);
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStart = useRef(null);
  if (!items.length) return <div className="profile-media-carousel is-empty"><img src={genericUser} alt={alt} /></div>;
  const active = items[Math.min(activeIndex, items.length - 1)];
  const move = (direction) => setActiveIndex((current) => (current + direction + items.length) % items.length);

  const handlePointerDown = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target.closest("button, input")) return;
    const video = event.target.closest("video");
    if (video) {
      const bounds = video.getBoundingClientRect();
      // Reservar la zona inferior para los controles nativos del video.
      if (event.clientY >= bounds.bottom - 64) return;
    }
    touchStart.current = { x: event.clientX, y: event.clientY };
  };
  const handlePointerUp = (event) => {
    if (!touchStart.current) return;
    const deltaX = event.clientX - touchStart.current.x;
    const deltaY = event.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
    move(deltaX < 0 ? 1 : -1);
  };
  const handlePointerCancel = () => { touchStart.current = null; };

  return <div
    className="profile-media-carousel"
    aria-label="Contenido del perfil. Deslizá para cambiar de foto o video"
    onPointerDownCapture={handlePointerDown}
    onPointerUpCapture={handlePointerUp}
    onPointerCancelCapture={handlePointerCancel}
  >
    {active.type === "video" ? <video key={active.id} src={active.url} controls playsInline preload="metadata" /> : active.type === "audio" ? <div className="profile-media-audio"><span>♫</span><strong>{active.fileName || "Muestra vocal"}</strong><audio key={active.id} src={active.url} controls preload="metadata" /></div> : <img key={active.id} src={active.url} alt={active.fileName || alt} draggable="false" />}
    {items.length > 1 && <><button type="button" className="profile-media-arrow previous" onClick={() => move(-1)} aria-label="Contenido anterior">‹</button><button type="button" className="profile-media-arrow next" onClick={() => move(1)} aria-label="Contenido siguiente">›</button><div className="profile-media-indicators">{items.map((item, index) => <button key={item.id} type="button" className={index === activeIndex ? "active" : ""} onClick={() => setActiveIndex(index)} aria-label={`Ver elemento ${index + 1}`} />)}</div><span className="profile-media-count">{activeIndex + 1}/{items.length}</span></>}
  </div>;
}
export default ProfileMediaCarousel;
