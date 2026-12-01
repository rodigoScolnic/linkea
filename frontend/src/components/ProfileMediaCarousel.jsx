import { useMemo, useState } from "react";
import genericUser from "../assets/images/genericUser.png";

function ProfileMediaCarousel({ cover, media = [], alt = "Contenido del perfil" }) {
  const items = useMemo(() => [...(cover ? [{ id: "cover", url: cover, type: "image", fileName: alt }] : []), ...media.filter((item) => item.url !== cover)], [cover, media, alt]);
  const [activeIndex, setActiveIndex] = useState(0);
  if (!items.length) return <div className="profile-media-carousel is-empty"><img src={genericUser} alt={alt} /></div>;
  const active = items[Math.min(activeIndex, items.length - 1)];
  const move = (direction) => setActiveIndex((current) => (current + direction + items.length) % items.length);
  return <div className="profile-media-carousel" aria-label="Galería del perfil">
    {active.type === "video" ? <video key={active.id} src={active.url} controls playsInline preload="metadata" /> : <img key={active.id} src={active.url} alt={active.fileName || alt} />}
    {items.length > 1 && <><button type="button" className="profile-media-arrow previous" onClick={() => move(-1)} aria-label="Contenido anterior">‹</button><button type="button" className="profile-media-arrow next" onClick={() => move(1)} aria-label="Contenido siguiente">›</button><div className="profile-media-indicators">{items.map((item, index) => <button key={item.id} type="button" className={index === activeIndex ? "active" : ""} onClick={() => setActiveIndex(index)} aria-label={`Ver elemento ${index + 1}`} />)}</div><span className="profile-media-count">{activeIndex + 1}/{items.length}</span></>}
  </div>;
}
export default ProfileMediaCarousel;
