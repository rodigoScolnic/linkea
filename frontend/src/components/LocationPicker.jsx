import { useEffect, useMemo, useState } from "react";

const API = "https://countriesnow.space/api/v0.1";
let countryCache = null;
const languageList = ["Español","Inglés","Italiano","Francés","Alemán","Portugués","Ruso","Mandarín","Japonés","Coreano","Árabe","Hebreo","Neerlandés","Catalán","Gallego","Euskera","Polaco","Ucraniano","Sueco","Noruego","Danés","Griego","Turco","Hindi","Latín"];

async function getCountries() {
  if (countryCache) return countryCache;
  const response = await fetch(`${API}/countries/iso`);
  if (!response.ok) throw new Error("No se pudo cargar la lista de países.");
  const result = await response.json();
  if (result.error || !Array.isArray(result.data)) throw new Error("La lista de países no está disponible.");
  countryCache = result.data.map(item => item.name).filter(Boolean).sort((a,b)=>a.localeCompare(b,"es"));
  return countryCache;
}

function LocationPicker({ country, city, onCountryChange, onCityChange, required = false }) {
  const [countries,setCountries]=useState(countryCache||[]);
  const [cities,setCities]=useState([]);
  const [countryQuery,setCountryQuery]=useState("");
  const [cityQuery,setCityQuery]=useState("");
  const [countryOpen,setCountryOpen]=useState(false);
  const [cityOpen,setCityOpen]=useState(false);
  const [loadingCountries,setLoadingCountries]=useState(false);
  const [loadingCities,setLoadingCities]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{let alive=true;setLoadingCountries(true);getCountries().then(list=>{if(alive)setCountries(list);}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoadingCountries(false);});return()=>{alive=false;};},[]);
  useEffect(()=>{if(!country){setCities([]);return;}let alive=true;setLoadingCities(true);setError("");fetch(`${API}/countries/cities`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({country})}).then(r=>{if(!r.ok)throw new Error("No se pudieron cargar las ciudades.");return r.json();}).then(result=>{if(!result.error&&Array.isArray(result.data)&&alive)setCities(result.data.filter(Boolean).sort((a,b)=>a.localeCompare(b,"es")));else if(alive)setCities([]);}).catch(e=>{if(alive){setCities([]);setError(e.message);}}).finally(()=>{if(alive)setLoadingCities(false);});return()=>{alive=false;};},[country]);
  const filteredCountries=useMemo(()=>countries.filter(x=>x.toLocaleLowerCase("es").includes(countryQuery.toLocaleLowerCase("es"))).slice(0,80),[countries,countryQuery]);
  const filteredCities=useMemo(()=>cities.filter(x=>x.toLocaleLowerCase("es").includes(cityQuery.toLocaleLowerCase("es"))).slice(0,100),[cities,cityQuery]);
  const field={width:"100%",boxSizing:"border-box",padding:"12px 13px",borderRadius:10,border:"1px solid rgba(190,145,157,.3)",background:"#100d0e",color:"#f4eff0",font:"inherit"};
  const menu={position:"absolute",zIndex:30,top:"calc(100% + 5px)",left:0,right:0,maxHeight:190,overflowY:"auto",background:"#21191c",border:"1px solid rgba(232,197,111,.35)",borderRadius:10,boxShadow:"0 12px 28px #0009"};
  const option={display:"block",width:"100%",textAlign:"left",padding:"10px 12px",border:0,borderBottom:"1px solid rgba(190,145,157,.12)",background:"transparent",color:"#f4eff0",cursor:"pointer"};
  return <div className="linkea-location-fields" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}}>
    <label style={{display:"grid",gap:6,position:"relative",color:"#e0d3d7",fontSize:12,fontWeight:700}}>País
      <input style={field} value={countryOpen?countryQuery:country} placeholder={loadingCountries?"Cargando países...":"Buscar país"} readOnly={!countryOpen} required={required} onFocus={()=>{setCountryQuery("");setCountryOpen(true);}} onChange={e=>setCountryQuery(e.target.value)} onBlur={()=>setTimeout(()=>setCountryOpen(false),150)} />
      {countryOpen&&<div style={menu}>{filteredCountries.map(item=><button type="button" key={item} style={option} onMouseDown={e=>e.preventDefault()} onClick={()=>{onCountryChange(item);onCityChange("");setCountryQuery("");setCountryOpen(false);setCityQuery("");}}>{item}</button>)}</div>}
    </label>
    <label style={{display:"grid",gap:6,position:"relative",color:"#e0d3d7",fontSize:12,fontWeight:700}}>Ciudad
      <input style={{...field,opacity:country?1:.55}} value={cityOpen?cityQuery:city} placeholder={!country?"Primero elegí un país":loadingCities?"Cargando ciudades...":"Buscar ciudad"} readOnly={!country||!cityOpen} required={required} disabled={!country} onFocus={()=>{setCityQuery("");setCityOpen(true);}} onChange={e=>setCityQuery(e.target.value)} onBlur={()=>setTimeout(()=>setCityOpen(false),150)} />
      {cityOpen&&country&&<div style={menu}>{filteredCities.map(item=><button type="button" key={item} style={option} onMouseDown={e=>e.preventDefault()} onClick={()=>{onCityChange(item);setCityQuery("");setCityOpen(false);}}>{item}</button>)}{!loadingCities&&!filteredCities.length&&<div style={{padding:12,color:"#aaa0a3"}}>No encontramos esa ciudad.</div>}</div>}
    </label>
    {error&&<small style={{gridColumn:"1/-1",color:"#e68b8b"}}>{error}</small>}
  </div>;
}

export function LanguagePicker({ value = [], onChange }) {
  return <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
    {languageList.map(language=>{const active=value.includes(language);return <button type="button" key={language} aria-pressed={active} onClick={()=>onChange(active?value.filter(x=>x!==language):[...value,language])} style={{padding:"8px 12px",borderRadius:18,border:`1px solid ${active?"rgba(232,197,111,.7)":"rgba(190,145,157,.25)"}`,background:active?"#451322":"#100d0e",color:active?"#fff":"#aaa0a3",fontSize:12,fontWeight:700,cursor:"pointer"}}>{language}</button>;})}
  </div>;
}

export default LocationPicker;
