import React,{useEffect,useMemo,useState} from "react";
import {ActivityIndicator,Keyboard,Pressable,ScrollView,Text,TextInput,View} from "react-native";

const API="https://countriesnow.space/api/v0.1";
let countryCache=null;
export const LANGUAGES=["Español","Inglés","Italiano","Francés","Alemán","Portugués","Ruso","Mandarín","Japonés","Coreano","Árabe","Hebreo","Neerlandés","Catalán","Gallego","Euskera","Polaco","Ucraniano","Sueco","Noruego","Danés","Griego","Turco","Hindi","Latín"];
const C={surface:"#100d0e",line:"rgba(190,145,157,.25)",gold:"#e8c56f",text:"#f4eff0",muted:"#aaa0a3",burgundy:"#451322"};
async function getCountries(){if(countryCache)return countryCache;const r=await fetch(`${API}/countries/iso`);if(!r.ok)throw new Error("No se pudo cargar la lista de países.");const j=await r.json();if(j.error||!Array.isArray(j.data))throw new Error("La lista de países no está disponible.");countryCache=j.data.map(x=>x.name).filter(Boolean).sort((a,b)=>a.localeCompare(b,"es"));return countryCache;}
export function LocationPicker({country,city,onCountryChange,onCityChange,required=false}){
 const [countries,setCountries]=useState(countryCache||[]),[cities,setCities]=useState([]),[countryQuery,setCountryQuery]=useState(""),[cityQuery,setCityQuery]=useState(""),[countryOpen,setCountryOpen]=useState(false),[cityOpen,setCityOpen]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let alive=true;getCountries().then(x=>alive&&setCountries(x)).catch(e=>alive&&setError(e.message));return()=>{alive=false;};},[]);
 useEffect(()=>{if(!country){setCities([]);return;}let alive=true;setLoading(true);setError("");fetch(`${API}/countries/cities`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({country})}).then(r=>{if(!r.ok)throw new Error("No se pudieron cargar las ciudades.");return r.json();}).then(j=>{if(alive)setCities(!j.error&&Array.isArray(j.data)?j.data.filter(Boolean).sort((a,b)=>a.localeCompare(b,"es")):[]);}).catch(e=>{if(alive){setCities([]);setError(e.message);}}).finally(()=>alive&&setLoading(false));return()=>{alive=false;};},[country]);
 const fc=useMemo(()=>countries.filter(x=>x.toLowerCase().includes(countryQuery.toLowerCase())).slice(0,70),[countries,countryQuery]),fci=useMemo(()=>cities.filter(x=>x.toLowerCase().includes(cityQuery.toLowerCase())).slice(0,100),[cities,cityQuery]);
 const label={color:"#e0d3d7",fontSize:10,fontWeight:"800",letterSpacing:.7,marginTop:4},input={backgroundColor:C.surface,borderWidth:1,borderColor:C.line,color:C.text,borderRadius:12,paddingHorizontal:14,paddingVertical:12,fontSize:13,minHeight:46};
 const options=(items,onSelect)=> <View style={{maxHeight:180,borderWidth:1,borderColor:"rgba(232,197,111,.35)",borderRadius:10,backgroundColor:"#21191c"}}><ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">{items.map(item=><Pressable key={item} onPress={()=>onSelect(item)} style={{padding:11,borderBottomWidth:1,borderBottomColor:C.line}}><Text style={{color:C.text,fontSize:13}}>{item}</Text></Pressable>)}{!items.length?<Text style={{padding:12,color:C.muted}}>No encontramos resultados.</Text>:null}</ScrollView></View>;
 return <View style={{gap:7}}>
  <Text style={label}>PAÍS</Text><TextInput style={input} value={countryOpen?countryQuery:country||""} placeholder="Buscar país" placeholderTextColor="#746a6d" onFocus={()=>{setCountryQuery("");setCountryOpen(true);}} onChangeText={setCountryQuery} editable={true} />
  {countryOpen?options(fc,item=>{onCountryChange(item);onCityChange("");setCountryQuery("");setCountryOpen(false);setCityQuery("");Keyboard.dismiss();}):null}
  <Text style={label}>CIUDAD</Text><TextInput style={[input,!country&&{opacity:.5}]} value={cityOpen?cityQuery:city||""} placeholder={country?"Buscar ciudad":"Primero elegí un país"} placeholderTextColor="#746a6d" editable={!!country} onFocus={()=>{if(country){setCityQuery("");setCityOpen(true);}}} onChangeText={setCityQuery}/>
  {cityOpen?options(fci,item=>{onCityChange(item);setCityQuery("");setCityOpen(false);Keyboard.dismiss();}):null}
  {loading?<ActivityIndicator color={C.gold}/>:null}{error?<Text style={{color:"#e68b8b",fontSize:11}}>{error}</Text>:null}
 </View>;
}
export function LanguagePicker({value=[],onChange}){
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{LANGUAGES.map(item=>{const active=value.includes(item);return <Pressable key={item} onPress={()=>onChange(active?value.filter(x=>x!==item):[...value,item])} style={{paddingHorizontal:12,paddingVertical:9,borderRadius:19,borderWidth:1,borderColor:active?"rgba(232,197,111,.62)":C.line,backgroundColor:active?C.burgundy:C.surface}}><Text style={{color:active?"#fff":C.muted,fontSize:11,fontWeight:"700"}}>{item}</Text></Pressable>;})}</View>;
}
