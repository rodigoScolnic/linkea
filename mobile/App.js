import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from "react";
import {ActivityIndicator, Alert, Image, ImageBackground, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {NavigationContainer, useFocusEffect, useNavigation} from "@react-navigation/native";
import {createBottomTabNavigator} from "@react-navigation/bottom-tabs";
import {createNativeStackNavigator} from "@react-navigation/native-stack";
import {StatusBar} from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import WorkspaceScreen from "./src/WorkspaceScreen";
import {LocationPicker,LanguagePicker} from "./src/ProfileFields";
import {io} from "socket.io-client";
import {API_URL, apiRequest, authApi, clearToken, conversationsApi, discoveryApi, homeApi, institutionProfileApi, notificationsApi, opportunitiesApi, profileApi, saveToken, subscriptionApi, getToken, likesApi, accountApi, favoritesApi, invitationsApi} from "./src/api";

const C={bg:"#090909",surface:"#141112",surface2:"#21191c",line:"rgba(190,145,157,.18)",burgundy:"#800020",burgundy2:"#a32648",gold:"#e8c56f",text:"#f4eff0",muted:"#aaa0a3",soft:"#d98da1",green:"#9bd4b0",red:"#e68b8b"};
const AuthContext=createContext(null), Tabs=createBottomTabNavigator(), Stack=createNativeStackNavigator();
const VOCAL=["Aún no sé","Soprano","Mezzosoprano","Contralto","Contratenor","Tenor","Barítono","Bajo"];
const TYPES=["Teatro","Compañía","Conservatorio","Coro","Agencia","Otra"];
function AuthProvider({children}){
 const [token,setToken]=useState(null),[user,setUser]=useState(null),[loading,setLoading]=useState(true),[socket,setSocket]=useState(null);
 useEffect(()=>{let active=true;(async()=>{const t=await getToken();if(!t){if(active)setLoading(false);return;}try{const r=await authApi.me(t);if(active){setToken(t);setUser(r.user);}}catch{await clearToken();}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[]);
 useEffect(()=>{if(!token){setSocket(null);return;}const connection=io(API_URL,{transports:["websocket","polling"],auth:{token},reconnection:true,reconnectionAttempts:Infinity,reconnectionDelay:800,reconnectionDelayMax:5000});setSocket(connection);return()=>{connection.disconnect();setSocket(null);};},[token]);
 const login=useCallback(async(identifier,password)=>{const r=await authApi.login(identifier,password);await saveToken(r.token);setUser(r.user);setToken(r.token);},[]);
 const logout=useCallback(async()=>{await clearToken();setToken(null);setUser(null);},[]);
 const refreshUser=useCallback(async()=>{if(!token)return;const r=await authApi.me(token);setUser(r.user);},[token]);
 return <AuthContext.Provider value={{token,user,loading,login,logout,refreshUser,socket}}>{children}</AuthContext.Provider>;
}
const useAuth=()=>useContext(AuthContext);
function Btn({title,onPress,secondary=false,disabled=false}){return <Pressable onPress={onPress} disabled={disabled} style={[s.btn,secondary&&s.btn2,disabled&&{opacity:.45}]}><Text style={[s.btnText,secondary&&{color:C.soft}]}>{title}</Text></Pressable>;}
function Input({label,value,onChangeText,placeholder,secureTextEntry,keyboardType,autoCapitalize="none",multiline=false}){return <View style={{gap:6,marginTop:5}}>{label?<Text style={s.label}>{label}</Text>:null}<TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#786e71" secureTextEntry={secureTextEntry} keyboardType={keyboardType} autoCapitalize={autoCapitalize} multiline={multiline} style={[s.input,multiline&&{minHeight:80,textAlignVertical:"top"}]}/></View>;}
function Chips({items,value,onChange}){return <View style={s.chips}>{items.map(item=>{const x=typeof item==="string"?item:item.value;const label=typeof item==="string"?item:item.label;return <Pressable key={x} onPress={()=>onChange(x)} style={[s.chip,value===x&&s.chipActive]}><Text style={{color:value===x?"#fff":C.muted,fontSize:11,fontWeight:"700"}}>{label}</Text></Pressable>;})}</View>;}
function Page({children,refreshing,onRefresh}){return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" refreshControl={onRefresh?<RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.soft}/>:undefined}>{children}</ScrollView>;}
function Title({eyebrow,title,subtitle}){return <View style={{marginBottom:12}}>{eyebrow?<Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text>:null}<Text style={s.title}>{title}</Text>{subtitle?<Text style={s.muted}>{subtitle}</Text>:null}</View>;}
function Card({children,style}){return <View style={[s.card,style]}>{children}</View>;}
function Empty({children}){return <Card><Text style={s.muted}>{children}</Text></Card>;}
function Bell(){const nav=useNavigation();return <Pressable accessibilityRole="button" accessibilityLabel="Abrir notificaciones" onPress={()=>nav.navigate("Avisos")} style={s.headerAction}><Text style={s.headerActionIcon}>◉</Text><View style={s.headerDot}/></Pressable>;}

function AuthScreen(){
 const {login}=useAuth();
 const [mode,setMode]=useState("login"),[step,setStep]=useState(1),[type,setType]=useState("TALENT");
 const [identifier,setIdentifier]=useState(""),[password,setPassword]=useState(""),[email,setEmail]=useState(""),[username,setUsername]=useState(""),[pass2,setPass2]=useState("");
 const [display,setDisplay]=useState(""),[gender,setGender]=useState(""),[vocal,setVocal]=useState("");
 const [inst,setInst]=useState(""),[instType,setInstType]=useState("Teatro");
 const [bio,setBio]=useState(""),[city,setCity]=useState(""),[experience,setExperience]=useState(""),[interests,setInterests]=useState([]),[languages,setLanguages]=useState([]),[repertoire,setRepertoire]=useState("");
 const [description,setDescription]=useState(""),[country,setCountry]=useState(""),[website,setWebsite]=useState(""),[specialties,setSpecialties]=useState("");
 const [photo,setPhoto]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const talentInterests=["Ópera","Teatro musical","Música de cámara","Oratorio","Zarzuela","Lied y canción de cámara","Música sacra","Música coral","Conciertos y recitales","Música contemporánea","Música barroca","Música clásica","Música popular","Comedia musical","Docencia y formación vocal"];
 const genders=["Masculino","Femenino","Prefiero no contestar"];
 const experiences=["Estudiante","Amateur","Semiprofesional","Profesional"];
 const splitList=value=>value.split(",").map(x=>x.trim()).filter(Boolean);
 const pickPhoto=async()=>{
  try{
   const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
   if(!permission.granted){setError("Necesitamos permiso para elegir tu foto de perfil.");return;}
   const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,aspect:[1,1],quality:.7,base64:true});
   if(!result.canceled&&result.assets?.[0])setPhoto(result.assets[0]);
  }catch(e){setError("No se pudo abrir la galería. Intentá nuevamente.");}
 };
 const validateStep=()=>{
  if(step===1)return !!type;
  if(step===2){
   if(type==="TALENT")return display.trim().length>=2&&!!gender&&!!vocal;
   return inst.trim().length>=2&&!!instType;
  }
  if(step===3)return email.trim().includes("@")&&username.trim().length>=3&&pass2.length>=8;
  if(step===4){
   if(type==="TALENT")return bio.trim().length>=20&&city.trim().length>=2&&country.trim().length>=2&&!!experience&&interests.length>0;
   return description.trim().length>=20&&city.trim().length>=2&&country.trim().length>=2&&splitList(specialties).length>0;
  }
  return !!photo?.base64;
 };
 const next=()=>{setError("");if(!validateStep()){setError(step===5?"Elegí una foto de perfil para continuar.":"Completá todos los campos obligatorios para avanzar.");return;}setStep(x=>Math.min(5,x+1));};
 const create=async()=>{
  if(!validateStep()){setError("La foto de perfil es obligatoria para crear tu cuenta.");return;}
  setBusy(true);setError("");
  try{
   const data={
    accountType:type,email:email.trim(),username:username.trim(),password:pass2,
    photoBase64:photo.base64,photoMimeType:photo.mimeType||"image/jpeg",
    ...(type==="TALENT"?{
     displayName:display.trim(),gender,vocalRegister:vocal,bio:bio.trim(),city:city.trim(),country:country.trim(),experience,
     interests,languages,repertoire:splitList(repertoire)
    }:{
     institutionName:inst.trim(),institutionType:instType,description:description.trim(),city:city.trim(),country:country.trim(),
     website:website.trim()||null,specialties:splitList(specialties)
    })
   };
   const r=await authApi.register(data);
   setMode("login");setStep(1);setIdentifier(email.trim());setPassword("");setNotice(r.emailSent?"Cuenta creada. Revisá tu correo y verificá la dirección antes de ingresar.":"Cuenta creada. El equipo de Linkea debe revisar el envío de correo.");
  }catch(e){setError(e.message||"No se pudo crear la cuenta.");}
  finally{setBusy(false);}
 };
 const submit=async()=>{setBusy(true);setError("");try{await login(identifier.trim(),password);}catch(e){setError(e.message);if(e.code==="EMAIL_NOT_VERIFIED")setNotice("Tu correo todavía no está verificado. Reenviá el enlace desde recuperación.");}finally{setBusy(false);}};
 const recover=async()=>{setBusy(true);setError("");try{const r=await authApi.forgotPassword(email.trim());setNotice(r.message||"Si el correo está registrado, recibirás un enlace.");}catch(e){setError(e.message);}finally{setBusy(false);}};
 const toggleInterest=item=>setInterests(prev=>prev.includes(item)?prev.filter(x=>x!==item):prev.length<5?[...prev,item]:prev);
 const toggleSpecialty=item=>{const values=splitList(specialties);setSpecialties(values.includes(item)?values.filter(x=>x!==item).join(", "):[...values,item].join(", "));};
 const stepTitle=["Tipo de cuenta","Tus datos","Acceso a Linkea","Tu perfil","Foto de perfil"][step-1];
 return <KeyboardAvoidingView style={s.auth} behavior={Platform.OS==="ios"?"padding":"height"} keyboardVerticalOffset={0}><ScrollView contentContainerStyle={s.authContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={Platform.OS==="ios"}>
 <View style={s.logo}><Text style={{color:"#f1d58f",fontSize:42,fontWeight:"400"}}>𝄞</Text></View><Text style={s.brand}>linkea</Text><Text style={s.tag}>EL ENCUENTRO ENTRE EL TALENTO Y LA ÓPERA</Text>
 <Card style={{padding:20}}>
 <Text style={s.authTitle}>{mode==="login"?"Bienvenido/a":mode==="register"?"Creá tu cuenta":"Recuperar contraseña"}</Text>
 {mode==="login"?<><Input label="Usuario o email" value={identifier} onChangeText={setIdentifier} placeholder="Tu usuario o correo"/><Input label="Contraseña" value={password} onChangeText={setPassword} placeholder="Tu contraseña" secureTextEntry/><Btn title={busy?"Ingresando...":"Comenzar"} onPress={submit} disabled={busy||!identifier||!password}/><Btn title="¿Olvidaste tu contraseña?" secondary onPress={()=>{setMode("recovery");setEmail(identifier.includes("@")?identifier:"");}}/><Btn title="Crear una cuenta" secondary onPress={()=>{setMode("register");setStep(1);setError("");setNotice("");}}/></>
 :mode==="register"?<>
  <View style={{flexDirection:"row",gap:5,marginBottom:13}}>{[1,2,3,4,5].map(n=><View key={n} style={{flex:1,height:4,borderRadius:3,backgroundColor:n<=step?C.gold:"#382b30"}}/>)}</View>
  <Text style={s.eyebrow}>PASO {step} DE 5</Text><Text style={s.cardTitle}>{stepTitle}</Text>
  {step===1?<><Text style={s.body}>¿Cómo querés participar de la comunidad?</Text>
   <Pressable onPress={()=>setType("TALENT")} style={[s.accountChoice,type==="TALENT"&&s.accountChoiceActive]}><View style={s.accountChoiceVisual}><Text style={{fontSize:44}}>👤</Text></View><View style={{flex:1}}><Text style={s.cardTitle}>Soy talento</Text><Text style={s.muted}>Cantante, artista o profesional de la voz.</Text></View><Text style={s.gold}>{type==="TALENT"?"●":"○"}</Text></Pressable>
   <Pressable onPress={()=>setType("INSTITUTION")} style={[s.accountChoice,type==="INSTITUTION"&&s.accountChoiceActive]}><View style={s.accountChoiceVisual}><Text style={{fontSize:44}}>🏛️</Text></View><View style={{flex:1}}><Text style={s.cardTitle}>Soy institución</Text><Text style={s.muted}>Teatro, compañía, conservatorio, coro o agencia.</Text></View><Text style={s.gold}>{type==="INSTITUTION"?"●":"○"}</Text></Pressable>
  </>:null}
  {step===2&&type==="TALENT"?<><Input label="¿Cómo te llamás? / Nombre artístico" value={display} onChangeText={setDisplay} placeholder="Tu nombre" autoCapitalize="words"/><Text style={s.label}>GÉNERO</Text><Chips items={genders} value={gender} onChange={setGender}/><Text style={s.label}>REGISTRO VOCAL</Text><Chips items={VOCAL} value={vocal} onChange={setVocal}/></>:null}
  {step===2&&type==="INSTITUTION"?<><Input label="Nombre de la institución" value={inst} onChangeText={setInst} placeholder="Nombre oficial" autoCapitalize="words"/><Text style={s.label}>TIPO DE INSTITUCIÓN</Text><Chips items={TYPES} value={instType} onChange={setInstType}/></>:null}
  {step===3?<><Input label="Correo electrónico" value={email} onChangeText={setEmail} placeholder="correo@ejemplo.com" keyboardType="email-address"/><Input label="Nombre de usuario" value={username} onChangeText={setUsername} placeholder="Elegí tu usuario"/><Input label="Contraseña (mínimo 8 caracteres)" value={pass2} onChangeText={setPass2} placeholder="Creá una contraseña" secureTextEntry/></>:null}
  {step===4&&type==="TALENT"?<><Input label="Biografía (mínimo 20 caracteres)" value={bio} onChangeText={setBio} placeholder="Contanos sobre tu recorrido y tu voz..." multiline/><LocationPicker country={country} city={city} onCountryChange={value=>{setCountry(value);setCity("");}} onCityChange={setCity} required/><Text style={s.label}>EXPERIENCIA</Text><Chips items={experiences} value={experience} onChange={setExperience}/><Text style={s.label}>GUSTOS E INTERESES (elegí al menos uno, hasta 5)</Text><View style={s.chips}>{talentInterests.map(item=><Pressable key={item} onPress={()=>toggleInterest(item)} style={[s.chip,interests.includes(item)&&s.chipActive]}><Text style={{color:interests.includes(item)?"#fff":C.muted,fontSize:11,fontWeight:"700"}}>{item}</Text></Pressable>)}</View><Text style={s.label}>IDIOMAS (opcional, elegí todos los que hablás)</Text><LanguagePicker value={languages} onChange={setLanguages}/><Input label="Repertorio (separado por coma)" value={repertoire} onChangeText={setRepertoire} placeholder="Papageno, Figaro..."/></>:null}
  {step===4&&type==="INSTITUTION"?<><Input label="Descripción institucional (mínimo 20 caracteres)" value={description} onChangeText={setDescription} placeholder="Contanos sobre la institución y su actividad..." multiline/><LocationPicker country={country} city={city} onCountryChange={value=>{setCountry(value);setCity("");}} onCityChange={setCity} required/><Input label="Sitio web (opcional)" value={website} onChangeText={setWebsite} placeholder="https://..."/><Input label="Especialidades (separadas por coma)" value={specialties} onChangeText={setSpecialties} placeholder="Ópera, conciertos, formación..."/></>:null}
  {step===5?<><Text style={s.body}>La foto de perfil es obligatoria. Elegí una imagen clara y representativa. Podrás sumar fotos, videos y audios al portfolio más adelante.</Text><Pressable onPress={pickPhoto} style={s.photoPicker}>{photo?.uri?<Image source={{uri:photo.uri}} style={s.photoPreview}/>:<><Text style={{fontSize:48,color:C.gold}}>＋</Text><Text style={s.cardTitle}>Elegir foto de perfil</Text><Text style={s.muted}>JPG, PNG o WEBP · Máximo 5 MB</Text></>}</Pressable>{photo?.uri?<Btn title="Cambiar foto" secondary onPress={pickPhoto}/>:null}</>:null}
  <View style={{flexDirection:"row",gap:9,marginTop:12}}>{step>1?<View style={{flex:1}}><Btn title="Atrás" secondary onPress={()=>{setError("");setStep(x=>x-1);}}/></View>:null}<View style={{flex:2}}>{step<5?<Btn title="Continuar" onPress={next}/>:<Btn title={busy?"Creando cuenta...":"Crear cuenta"} onPress={create} disabled={busy||!photo?.base64}/>}</View></View>
  <Btn title="Cancelar y volver" secondary onPress={()=>{setMode("login");setStep(1);setError("");}}/>
 </>:<><Input label="Correo electrónico" value={email} onChangeText={setEmail} placeholder="Tu email" keyboardType="email-address"/><Btn title="Enviar enlace" onPress={recover} disabled={busy||!email.includes("@")}/><Btn title="Reenviar verificación" secondary onPress={async()=>{try{await authApi.resendVerification(email);setNotice("Si la cuenta requiere verificación, enviamos un nuevo enlace.");}catch(e){setError(e.message);}}}/><Btn title="Volver" secondary onPress={()=>setMode("login")}/></>}
 {error?<Text style={s.error}>{error}</Text>:null}{notice?<Text style={s.notice}>{notice}</Text>:null}
 </Card><Text style={s.footer}>© 2026 Linkea · Todos los derechos reservados</Text></ScrollView></KeyboardAvoidingView>;
}

function Avatar({name,uri,size=48}){return <View style={[s.avatar,{width:size,height:size,borderRadius:size/2,overflow:"hidden"}]}>{uri?<Image source={{uri}} style={{width:size,height:size}}/>:<Text style={{color:C.gold,fontWeight:"900",fontSize:size*.38}}>{(name||"L").trim().charAt(0).toUpperCase()}</Text>}</View>;}
function OpportunityCard({item,onApply,applying,applicationMessage,onMessageChange}){const name=item.institution?.institutionProfile?.name||item.institution?.username||"Institución";const institution=item.institution?.institutionProfile;const applied=!!item.applications?.length;return <Card><Text style={s.eyebrow}>{name}</Text>{institution?.isVerified?<Text style={s.gold}>✓ Institución verificada</Text>:null}<Text style={s.cardTitle}>{item.title||"Convocatoria"}</Text>{item.description?<Text style={s.body}>{item.description}</Text>:null}{item.requirements?<Text style={s.muted}>Requisitos: {item.requirements}</Text>:null}<Text style={s.muted}>{[item.type,[...(item.vocalRegisters||[])].join(", "),item.city,item.country].filter(Boolean).join(" · ")||"Ubicación no indicada"}</Text>{item.deadline?<Text style={s.gold}>Cierre: {new Date(item.deadline).toLocaleDateString("es-AR")}</Text>:null}{onApply&&!applied?<Input label="MENSAJE PARA LA INSTITUCIÓN (OPCIONAL)" value={applicationMessage||""} onChangeText={onMessageChange} placeholder="Presentate brevemente..." multiline/>:null}{onApply?<Btn title={applied?"Ya te postulaste":applying?"Enviando...":"Postularme"} onPress={onApply} disabled={applying||applied}/>:null}{applied?<Text style={s.notice}>Ya te postulaste a esta oportunidad.</Text>:null}</Card>;}

function HomeScreen(){
 const {token,user}=useAuth();const nav=useNavigation();const [data,setData]=useState(null),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{setData(await homeApi.overview(token));}catch(e){Alert.alert("Inicio",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 return <Page refreshing={busy} onRefresh={load}>
 <View style={s.hero}><Text style={s.eyebrow}>DESCUBRÍ · CONECTÁ · CRECÉ</Text><Text style={s.heroTitle}>{user?.accountType==="TALENT"?"Tu próximo escenario puede empezar acá.":"Encontrá el talento que tu proyecto necesita."}</Text><Text style={s.body}>Una comunidad para acercar voces, instituciones y nuevas oportunidades.</Text></View>
 <View style={{flexDirection:"row",gap:10}}>
  <View style={{flex:1}}><Btn title={user?.accountType==="TALENT"?"Descubrir instituciones":"Descubrir talentos"} onPress={()=>nav.navigate("Descubrir")}/></View>
  <View style={{flex:1}}><Btn title={user?.accountType==="TALENT"?"Ver convocatorias":"Gestionar convocatorias"} secondary onPress={()=>user?.accountType==="TALENT"?nav.navigate("Convocatorias"):nav.getParent()?.navigate("Workspace",{section:"opportunities"})}/></View>
 </View>

 <Title eyebrow="En movimiento" title="Últimas convocatorias"/>{data?.latestOpportunities?.length?data.latestOpportunities.map((x,index)=><OpportunityCard key={x.id||x.slug||`opportunity-${index}`} item={x}/>):<Empty>{busy?"Cargando...":"Todavía no hay convocatorias."}</Empty>}
 <Title eyebrow="Comunidad" title="Talentos destacados"/>{data?.topTalents?.length?<ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12,paddingRight:18,paddingBottom:8}}>{data.topTalents.map((x,index)=>{const name=x.profile?.displayName||x.username||"Talento";return <Card key={x.id||x.username||`talent-${index}`} style={{width:238,minHeight:150,justifyContent:"space-between"}}><View style={{flexDirection:"row",alignItems:"center",gap:12}}><Avatar name={name} uri={x.profile?.photoUrl} size={62}/><View style={{flex:1,gap:5}}><Text style={s.cardTitle} numberOfLines={2}>{name}</Text><Text style={s.gold} numberOfLines={1}>{x.profile?.vocalRegister||"Talento"}</Text></View></View><Text style={s.muted} numberOfLines={1}>{x.profile?.city||"Ubicación no indicada"}</Text></Card>;})}</ScrollView>:<Empty>Todavía no hay talentos destacados.</Empty>}<Title eyebrow="Instituciones" title="Las más activas"/>{data?.topInstitutions?.map((x,index)=><Card key={x.id||x.username||`institution-${index}`} style={s.row}><Avatar name={x.institutionProfile?.name||x.username} uri={x.institutionProfile?.logoUrl}/><View style={{flex:1}}><Text style={s.cardTitle}>{x.institutionProfile?.name||x.username}</Text><Text style={s.muted}>{x.institutionProfile?.type||"Institución"} · {x.institutionProfile?.city||"Ubicación no indicada"}</Text></View><Text style={s.gold}>{x.activeOpportunities||0} convocatorias</Text></Card>)}<Title eyebrow="Demanda" title="Registros vocales más buscados"/>{data?.requestedRegisters?.length?<View style={{gap:9}}>{data.requestedRegisters.map((x,index)=><Card key={x.name||`register-${index}`} style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={s.body}>{x.name}</Text><Text style={s.gold}>{x.count} convocatorias</Text></Card>)}</View>:<Empty>Aún no hay convocatorias activas con registros vocales definidos.</Empty>}
 </Page>;
}

function DiscoverScreen(){
 const {token,user}=useAuth();const nav=useNavigation();const scrollRef=useRef(null);
 const [city,setCity]=useState(""),[country,setCountry]=useState(""),[vocal,setVocal]=useState(""),[minAge,setMinAge]=useState(""),[maxAge,setMaxAge]=useState("");
 const [gender,setGender]=useState(""),[experience,setExperience]=useState(""),[language,setLanguage]=useState(""),[interest,setInterest]=useState("");
 const [institutionType,setInstitutionType]=useState(""),[specialty,setSpecialty]=useState(""),[verified,setVerified]=useState("");
 const [category,setCategory]=useState(user?.accountType==="TALENT"?"INSTITUTION":"TALENT"),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[loadingMore,setLoadingMore]=useState(false),[acting,setActing]=useState(""),[filtersOpen,setFiltersOpen]=useState(false),[stageWidth,setStageWidth]=useState(0),[currentIndex,setCurrentIndex]=useState(0),[likedIds,setLikedIds]=useState([]),[hasMore,setHasMore]=useState(false);
 const [appliedFilters,setAppliedFilters]=useState({city:"",country:"",vocalRegister:"",minAge:"",maxAge:"",gender:"",experience:"",language:"",interest:"",institutionType:"",specialty:"",verified:""});
 const offsetRef=useRef(0),hasMoreRef=useRef(false),loadingMoreRef=useRef(false);
 const load=useCallback(async()=>{
  setBusy(true);offsetRef.current=0;hasMoreRef.current=false;setHasMore(false);setItems([]);setCurrentIndex(0);setLikedIds([]);
  scrollRef.current?.scrollTo({x:0,animated:false});
  try{const r=await discoveryApi.list(token,category,0,appliedFilters);const users=r.users||[];setItems(users);offsetRef.current=users.length;hasMoreRef.current=!!r.hasMore;setHasMore(!!r.hasMore);}
  catch(e){Alert.alert("Descubrir",e.message);}
  finally{setBusy(false);}
 },[token,category,appliedFilters]);
 const loadMore=useCallback(async()=>{
  if(!hasMoreRef.current||loadingMoreRef.current)return;
  loadingMoreRef.current=true;setLoadingMore(true);
  try{const r=await discoveryApi.list(token,category,offsetRef.current,appliedFilters);const users=r.users||[];
   setItems(prev=>{const seen=new Set(prev.map(x=>x.id));return [...prev,...users.filter(x=>!seen.has(x.id))];});
   offsetRef.current+=users.length;hasMoreRef.current=!!r.hasMore;setHasMore(!!r.hasMore);
  }catch(e){Alert.alert("Descubrir",e.message);}
  finally{loadingMoreRef.current=false;setLoadingMore(false);}
 },[token,category,appliedFilters]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const current=items[currentIndex],p=current?.profile||current?.institutionProfile||{},name=p.displayName||p.name||current?.username||"Perfil de Linkea";
 const photo=p.photoUrl||p.logoUrl,details=[p.type,p.city,p.country].filter(Boolean).join(" · ");
 const act=async()=>{
  if(!current||likedIds.includes(current.id)||acting)return;
  setActing(current.id);
  try{
   if(user?.accountType==="INSTITUTION")await favoritesApi.add(token,current.id);else await discoveryApi.like(token,current.id);
   setLikedIds(prev=>[...prev,current.id]);
   Alert.alert("Listo",user?.accountType==="INSTITUTION"?"Talento agregado a favoritos.":"Like enviado.");
  }catch(e){Alert.alert("No se pudo completar",e.message);}
  finally{setActing("");}
 };
 const openProfile=()=>{if(current)nav.navigate("PublicProfile",{userId:current.id});};
 const onCarouselEnd=event=>{
  if(!stageWidth)return;
  const next=Math.max(0,Math.min(items.length-1,Math.round(event.nativeEvent.contentOffset.x/stageWidth)));
  setCurrentIndex(next);
  if(next>=items.length-3)loadMore();
 };
 const applyFilters=()=>{setAppliedFilters({city,country,vocalRegister:vocal,minAge,maxAge,gender,experience,language,interest,institutionType,specialty,verified});setFiltersOpen(false);};
 const clearFilters=()=>{setCity("");setCountry("");setVocal("");setMinAge("");setMaxAge("");setGender("");setExperience("");setLanguage("");setInterest("");setInstitutionType("");setSpecialty("");setVerified("");setAppliedFilters({city:"",country:"",vocalRegister:"",minAge:"",maxAge:"",gender:"",experience:"",language:"",interest:"",institutionType:"",specialty:"",verified:""});setFiltersOpen(false);};
 const renderCard=item=>{
  const profile=item.profile||item.institutionProfile||{};
  const displayName=profile.displayName||profile.name||item.username||"Perfil de Linkea";
  const image=profile.photoUrl||profile.logoUrl;
  const meta=[profile.type,profile.city,profile.country].filter(Boolean).join(" · ");
  return <View style={s.profileCard}>
   {image?<ImageBackground source={{uri:image}} resizeMode="cover" style={s.profilePhoto} imageStyle={s.profilePhotoImage}>
    <View style={s.photoShade}/>
    <View style={s.profileInfo}>{profile.isVerified?<Text style={s.verifiedTag}>✦  VERIFICADO</Text>:null}<Text style={s.profileCardName}>{displayName}{profile.age||item.age?", "+(profile.age||item.age):""}</Text>{profile.vocalRegister?<Text style={s.profileCardVocal}>{profile.vocalRegister}</Text>:null}{meta?<Text style={s.profileCardMeta}>{meta}</Text>:null}{profile.bio||profile.description?<Text style={s.profileCardBio} numberOfLines={4}>{profile.bio||profile.description}</Text>:null}{profile.interests?.length?<Text style={s.profileCardTags} numberOfLines={2}>{profile.interests.slice(0,4).join("  ·  ")}</Text>:null}</View>
   </ImageBackground>:<View style={[s.profilePhoto,s.profilePhotoFallback]}><Text style={s.fallbackMark}>𝄞</Text><Text style={s.fallbackName}>{displayName}</Text>{meta?<Text style={s.profileCardMeta}>{meta}</Text>:null}<View style={s.profileInfo}>{profile.vocalRegister?<Text style={s.profileCardVocal}>{profile.vocalRegister}</Text>:null}{profile.bio||profile.description?<Text style={s.profileCardBio} numberOfLines={4}>{profile.bio||profile.description}</Text>:null}{profile.interests?.length?<Text style={s.profileCardTags}>{profile.interests.slice(0,4).join("  ·  ")}</Text>:null}</View></View>}
  </View>;
 };
 return <View style={s.discoverPage}>
  <View style={s.discoverTop}><View><Text style={s.eyebrow}>EXPLORÁ LINKEA</Text><Text style={s.discoverHeading}>Descubrir</Text></View><Pressable onPress={()=>setFiltersOpen(true)} style={s.filterButton}><Text style={s.filterButtonText}>☷  FILTROS</Text></Pressable></View>
  <View style={s.discoverCategories}>
   <Pressable accessibilityRole="tab" accessibilityState={{selected:category==="TALENT"}} onPress={()=>{setCurrentIndex(0);setCategory("TALENT");}} style={[s.discoverCategoryTile,category==="TALENT"&&s.discoverCategoryTileActive]}><Text style={s.discoverCategoryIcon}>♪</Text><Text style={s.discoverCategoryText}>Talentos</Text></Pressable>
   <Pressable accessibilityRole="tab" accessibilityState={{selected:category==="INSTITUTION"}} onPress={()=>{setCurrentIndex(0);setCategory("INSTITUTION");}} style={[s.discoverCategoryTile,category==="INSTITUTION"&&s.discoverCategoryTileActive]}><Text style={s.discoverCategoryIcon}>▦</Text><Text style={s.discoverCategoryText}>Instituciones</Text></Pressable>
  </View>
  <View style={s.discoverStage} onLayout={event=>setStageWidth(event.nativeEvent.layout.width)}>
   {items.length>0&&stageWidth>0?<ScrollView ref={scrollRef} horizontal accessibilityLabel="Perfiles para descubrir. Deslizá horizontalmente para recorrerlos." pagingEnabled decelerationRate="fast" snapToInterval={stageWidth} snapToAlignment="start" disableIntervalMomentum showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onCarouselEnd} onScrollEndDrag={onCarouselEnd} style={{flex:1}} contentContainerStyle={{flexGrow:1}}>
    {items.map((item,index)=><View key={item.id} style={{width:stageWidth,flex:1}}>{renderCard(item)}</View>)}
   </ScrollView>:<View style={s.noProfiles}><Text style={s.fallbackMark}>𝄞</Text><Text style={s.noProfilesTitle}>{busy?"Buscando perfiles...":"No hay perfiles disponibles"}</Text><Text style={s.muted}>{hasMore?"Deslizá para seguir explorando.":"Probá cambiar los filtros o volvé más tarde."}</Text><Btn title="Actualizar perfiles" onPress={load}/></View>}
  </View>
  <View style={s.discoverActions}>
   <Pressable accessibilityRole="button" accessibilityLabel={current?`Ver perfil de ${name}`:"No hay perfil seleccionado"} style={{minWidth:146,height:52,paddingHorizontal:18,borderRadius:16,alignItems:"center",justifyContent:"center",backgroundColor:"#171214",borderWidth:1.3,borderColor:"rgba(232,197,111,.55)"}} onPress={openProfile} disabled={!current}>
    <Text style={{color:C.gold,fontSize:11,fontWeight:"900",letterSpacing:.7}}>VER PERFIL</Text>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={user?.accountType==="INSTITUTION"?"Guardar talento en favoritos":"Enviar Me gusta"} style={[s.actionCircle,s.likeCircle,(!current||likedIds.includes(current?.id)||!!acting)&&{opacity:.55}]} onPress={act} disabled={!current||likedIds.includes(current?.id)||!!acting}>
    <Text style={s.likeSymbol}>{acting===current?.id?"…":likedIds.includes(current?.id)?"✓":user?.accountType==="INSTITUTION"?"★":"♥"}</Text>
   </Pressable>
  </View>
  <View style={{minHeight:22,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:10,marginTop:-3}}>
   {items.length>1?<><Text style={{color:C.gold,fontSize:20,fontWeight:"700"}}>‹</Text><Text style={{color:C.muted,fontSize:10,fontWeight:"700"}}>Deslizá para explorar</Text><Text style={{color:C.gold,fontSize:20,fontWeight:"700"}}>›</Text></>:null}
   {loadingMore?<Text style={{color:C.gold,fontSize:9}}>Cargando más perfiles…</Text>:null}
  </View>
  {busy?<View style={s.discoverLoading}><ActivityIndicator color={C.gold}/></View>:null}
  <Modal visible={filtersOpen} transparent animationType="fade" onRequestClose={()=>setFiltersOpen(false)}>
   <View style={s.drawerRoot}><Pressable style={s.drawerBackdrop} onPress={()=>setFiltersOpen(false)}/><View style={s.filterDrawer}>
    <View style={s.drawerHeader}><View><Text style={s.eyebrow}>PERSONALIZÁ TU BÚSQUEDA</Text><Text style={s.drawerTitle}>Filtros</Text></View><Pressable onPress={()=>setFiltersOpen(false)} style={s.drawerClose}><Text style={s.drawerCloseText}>×</Text></Pressable></View>
    <ScrollView contentContainerStyle={s.drawerContent} keyboardShouldPersistTaps="handled">
     <Input label="CIUDAD O LOCALIDAD" value={city} onChangeText={setCity} placeholder="Ej. Buenos Aires"/>
     <Input label="PAÍS" value={country} onChangeText={setCountry} placeholder="Ej. Argentina"/>
     {category==="TALENT"?<>
      <Text style={s.label}>REGISTRO VOCAL</Text><Chips items={["Todos",...VOCAL]} value={vocal||"Todos"} onChange={value=>setVocal(value==="Todos"?"":value)}/>
      <View style={{flexDirection:"row",gap:9}}><View style={{flex:1}}><Input label="EDAD MÍNIMA" value={minAge} onChangeText={setMinAge} keyboardType="numeric" placeholder="18"/></View><View style={{flex:1}}><Input label="EDAD MÁXIMA" value={maxAge} onChangeText={setMaxAge} keyboardType="numeric" placeholder="100"/></View></View>
      <Text style={s.label}>EXPERIENCIA</Text><Chips items={["Cualquiera","Estudiante","Amateur","Semiprofesional","Profesional"]} value={experience||"Cualquiera"} onChange={v=>setExperience(v==="Cualquiera"?"":v)}/>
      <Text style={s.label}>GÉNERO</Text><Chips items={["Cualquiera","Masculino","Femenino","Prefiero no contestar"]} value={gender||"Cualquiera"} onChange={v=>setGender(v==="Cualquiera"?"":v)}/>
      <Text style={s.label}>IDIOMA</Text><Chips items={["Cualquiera","Español","Inglés","Italiano","Francés","Alemán","Portugués"]} value={language||"Cualquiera"} onChange={v=>setLanguage(v==="Cualquiera"?"":v)}/>
      <Text style={s.label}>ÁREA ARTÍSTICA</Text><Chips items={["Todas","Ópera","Teatro musical","Música de cámara","Oratorio","Zarzuela","Lied y canción de cámara","Música sacra","Música coral","Conciertos y recitales","Música contemporánea","Música barroca","Música clásica","Música popular","Comedia musical","Docencia y formación vocal"]} value={interest||"Todas"} onChange={v=>setInterest(v==="Todas"?"":v)}/>
     </>:<>
      <Text style={s.label}>TIPO DE INSTITUCIÓN</Text><Chips items={["Todos",...TYPES]} value={institutionType||"Todos"} onChange={v=>setInstitutionType(v==="Todos"?"":v)}/>
      <Input label="ESPECIALIDAD" value={specialty} onChangeText={setSpecialty} placeholder="Ej. Ópera"/>
      <Text style={s.label}>VERIFICACIÓN</Text><Chips items={[{label:"Todas",value:""},{label:"Verificadas",value:"true"},{label:"Sin verificar",value:"false"}]} value={verified} onChange={setVerified}/>
     </>}
    </ScrollView>
    <View style={s.drawerActions}><Btn title="Aplicar filtros" onPress={applyFilters}/><Btn title="Limpiar filtros" secondary onPress={clearFilters}/></View>
   </View></View>
  </Modal>
 </View>;
}

function otherUser(c,id){if(c.match)return c.match.userAId===id?c.match.userB:c.match.userA;if(c.invitation)return c.invitation.institutionId===id?c.invitation.talent:c.invitation.institution;return null;}
function otherTitle(c,id){const u=otherUser(c,id);return u?.profile?.displayName||u?.institutionProfile?.name||u?.username||"Conversación";}
function MessagesScreen(){
 const {token,user,socket}=useAuth();const nav=useNavigation();const [items,setItems]=useState([]),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{const r=await conversationsApi.list(token);setItems(r.conversations||[]);}catch(e){Alert.alert("Mensajes",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{setBusy(true);load();},[load]));
 useEffect(()=>{
  if(!socket)return;
  const refresh=()=>load();
  socket.on("notification:new",refresh);
  socket.on("message:new",refresh);
  socket.on("connect",refresh);
  return()=>{socket.off("notification:new",refresh);socket.off("message:new",refresh);socket.off("connect",refresh);};
 },[socket,load]);
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Conexiones" title="Mensajes" subtitle="Conversaciones con talentos e instituciones."/>
 {items.map(c=><Pressable key={c.id} onPress={()=>nav.navigate("Chat",{conversationId:c.id,title:otherTitle(c,user?.id),otherUserId:otherUser(c,user?.id)?.id})}><Card style={s.row}><Avatar name={otherTitle(c,user?.id)} uri={otherUser(c,user?.id)?.profile?.photoUrl||otherUser(c,user?.id)?.institutionProfile?.logoUrl}/><View style={{flex:1}}><Text style={s.cardTitle}>{otherTitle(c,user?.id)}</Text><Text style={s.muted} numberOfLines={1}>{c.messages?.[0]?.content||"Iniciá la conversación"}</Text></View>{c.unreadCount>0?<Text style={s.gold}>{c.unreadCount} nuevas</Text>:<Text style={s.gold}>›</Text>}</Card></Pressable>)}
 {!items.length&&!busy?<Card><Text style={s.cardTitle}>Todavía no tenés conversaciones</Text><Text style={s.muted}>Los chats aparecen cuando se genera una conexión o recibís una invitación profesional.</Text><Btn title="Descubrir perfiles" onPress={()=>nav.navigate("Descubrir")}/></Card>:null}
 {busy&&!items.length?<ActivityIndicator color={C.gold}/>:null}
 </Page>;
}

function ChatScreen({route}){
 const {token,user,socket}=useAuth();const {conversationId,title,otherUserId}=route.params;
 const [messages,setMessages]=useState([]),[draft,setDraft]=useState(""),[sending,setSending]=useState(false),[online,setOnline]=useState(false),[typing,setTyping]=useState(false),[connectionState,setConnectionState]=useState("connecting"),[joined,setJoined]=useState(false);
 const load=useCallback(async()=>{try{const r=await conversationsApi.messages(token,conversationId);setMessages(r.messages||[]);}catch(e){Alert.alert("Chat",e.message);}},[token,conversationId]);
 useEffect(()=>{load();},[load]);
 useEffect(()=>{
  if(!socket)return;
  let active=true;
  const join=()=>{setJoined(false);setConnectionState("connecting");socket.emit("conversation:join",{conversationId},(result)=>{if(!active)return;if(!result?.ok){setConnectionState("error");return;}setJoined(true);setConnectionState("connected");socket.emit("conversation:read",{conversationId});});};
  const onConnect=()=>join();
  const onDisconnect=()=>{setJoined(false);setConnectionState("connecting");setOnline(false);setTyping(false);};
  const onConnectError=()=>{setJoined(false);setConnectionState("error");};
  const onPresenceSnapshot=({userIds=[]}={})=>setOnline(userIds.includes(otherUserId));
  const onPresence=({userId,online:active})=>{if(userId===otherUserId)setOnline(active);};
  const onTyping=({conversationId:id,userId,isTyping})=>{if(id===conversationId&&userId===otherUserId)setTyping(isTyping);};
  const onMessage=(message)=>{if(message.conversationId!==conversationId)return;setMessages(prev=>prev.some(x=>x.id===message.id)?prev:[...prev,message]);if(message.senderId!==user?.id)socket.emit("conversation:read",{conversationId});};
  const onDelivered=({conversationId:id,messageId,deliveredAt})=>{if(id===conversationId)setMessages(prev=>prev.map(m=>m.id===messageId?{...m,deliveredAt}:m));};
  const onRead=({conversationId:id,readerId,readAt})=>{if(id===conversationId&&readerId!==user?.id)setMessages(prev=>prev.map(m=>m.senderId===user?.id?{...m,readAt}:m));};
  socket.on("connect",onConnect);socket.on("disconnect",onDisconnect);socket.on("connect_error",onConnectError);
  socket.on("presence:snapshot",onPresenceSnapshot);socket.on("presence:update",onPresence);socket.on("typing:update",onTyping);socket.on("message:new",onMessage);socket.on("messages:delivered",onDelivered);socket.on("messages:read",onRead);
  if(socket.connected)join();
  return()=>{active=false;if(socket.connected){socket.emit("typing:stop",{conversationId});socket.emit("conversation:leave",{conversationId});}socket.off("connect",onConnect);socket.off("disconnect",onDisconnect);socket.off("connect_error",onConnectError);socket.off("presence:snapshot",onPresenceSnapshot);socket.off("presence:update",onPresence);socket.off("typing:update",onTyping);socket.off("message:new",onMessage);socket.off("messages:delivered",onDelivered);socket.off("messages:read",onRead);};
 },[socket,conversationId,otherUserId,user?.id]);
 useEffect(()=>{if(!socket?.connected||!joined)return;if(!draft.trim()){socket.emit("typing:stop",{conversationId});return;}socket.emit("typing:start",{conversationId});const timer=setTimeout(()=>socket.emit("typing:stop",{conversationId}),1800);return()=>clearTimeout(timer);},[draft,conversationId,socket,joined]);
 const send=async()=>{const content=draft.trim();if(!content||sending)return;setSending(true);
  const sendRest=async()=>{try{const r=await conversationsApi.send(token,conversationId,content);setMessages(prev=>prev.some(x=>x.id===r.message.id)?prev:[...prev,r.message]);setDraft("");}catch(e){Alert.alert("No se pudo enviar",e.message);}finally{setSending(false);}};
  if(!socket?.connected){await sendRest();return;}
  const transmit=()=>socket.emit("message:send",{conversationId,content},(result)=>{setSending(false);if(!result?.ok){Alert.alert("No se pudo enviar",result?.error||"Intentá nuevamente.");return;}setMessages(prev=>prev.some(x=>x.id===result.message.id)?prev:[...prev,result.message]);setDraft("");socket.emit("typing:stop",{conversationId});});
  if(joined){transmit();return;}
  socket.emit("conversation:join",{conversationId},(result)=>{if(!result?.ok){setSending(false);Alert.alert("Mensajes",result?.error||"No se pudo abrir el chat en tiempo real.");return;}setJoined(true);setConnectionState("connected");transmit();});
 };
 return <KeyboardAvoidingView style={{flex:1,backgroundColor:C.bg}} behavior={Platform.OS==="ios"?"padding":undefined}><View style={{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:16,paddingVertical:10}}><View style={{width:9,height:9,borderRadius:5,backgroundColor:online?"#35c96b":"#e34b55"}}/><Text style={{color:online?"#35c96b":"#e34b55",fontSize:12,fontWeight:"700"}}>{online?"Conectado":"Desconectado"}</Text><Text style={{marginLeft:"auto",color:connectionState==="connected"?C.green:connectionState==="error"?"#e34b55":C.muted,fontSize:10}}>{connectionState==="connected"?"Servidor conectado":connectionState==="error"?"Sin conexión · Reintentando":"Conectando…"}</Text></View>{typing?<Text style={{color:C.gold,paddingHorizontal:16,fontSize:11}}>Está escribiendo…</Text>:null}<ScrollView style={{flex:1}} contentContainerStyle={{padding:16,gap:10}}>{messages.map(m=>{const mine=m.senderId===user?.id;return <View key={m.id} style={[s.bubble,mine?s.mine:s.theirs,{alignSelf:mine?"flex-end":"flex-start"}]}><Text style={s.body}>{m.content}</Text><Text style={s.time}>{new Date(m.createdAt).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit"})}{mine?(m.readAt?" · Leído":m.deliveredAt?" · Entregado":" · Enviado"):""}</Text></View>;})}</ScrollView><View style={s.composer}><TextInput value={draft} onChangeText={setDraft} placeholder="Escribí un mensaje..." placeholderTextColor="#82777a" style={s.composeInput} multiline/><Pressable onPress={send} disabled={sending||!draft.trim()} style={[s.send,(!draft.trim()||sending)&&{opacity:.4}]}><Text style={{color:"#fff",fontSize:22}}>↑</Text></Pressable></View></KeyboardAvoidingView>;
}

function OpportunitiesScreen(){
 const {token,user}=useAuth();const [city,setCity]=useState("");const [type,setType]=useState("");const [vocal,setVocal]=useState("");const [filtersOpen,setFiltersOpen]=useState(false);const [appliedFilters,setAppliedFilters]=useState({city:"",type:"",vocalRegister:""});const [applicationMessages,setApplicationMessages]=useState({});const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[acting,setActing]=useState("");
 const load=useCallback(async()=>{setBusy(true);try{const r=await opportunitiesApi.list(token,appliedFilters);setItems(r.opportunities||[]);}catch(e){Alert.alert("Convocatorias",e.message);}finally{setBusy(false);}},[token,appliedFilters]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const apply=async(id)=>{setActing(id);try{await opportunitiesApi.apply(token,id,applicationMessages[id]||"");setApplicationMessages(current=>({...current,[id]:""}));setItems(current=>current.map(item=>item.id===id?{...item,applications:[{status:"SUBMITTED"}]}:item));Alert.alert("Postulación enviada","La institución recibió tu postulación.");}catch(e){Alert.alert("No se pudo postular",e.message);}finally{setActing("");}};
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Oportunidades" title="Convocatorias" subtitle="Audiciones y proyectos disponibles en la comunidad."/>
 <Pressable style={s.filterButton} onPress={()=>setFiltersOpen(true)}><Text style={s.filterButtonText}>☷  FILTRAR CONVOCATORIAS</Text></Pressable>
 {items.map(x=><OpportunityCard key={x.id} item={x} onApply={user?.accountType==="TALENT"?()=>apply(x.id):null} applying={acting===x.id} applicationMessage={applicationMessages[x.id]||""} onMessageChange={value=>setApplicationMessages(current=>({...current,[x.id]:value}))}/>)}
 {!items.length&&!busy?<Empty>No hay convocatorias activas por ahora.</Empty>:null}{busy?<ActivityIndicator color={C.gold}/>:null}
 <Modal visible={filtersOpen} transparent animationType="fade" onRequestClose={()=>setFiltersOpen(false)}>
  <View style={s.drawerRoot}><Pressable style={s.drawerBackdrop} onPress={()=>setFiltersOpen(false)}/><View style={s.filterDrawer}>
   <View style={s.drawerHeader}><View><Text style={s.eyebrow}>PERSONALIZÁ TU BÚSQUEDA</Text><Text style={s.drawerTitle}>Filtros</Text></View><Pressable onPress={()=>setFiltersOpen(false)} style={s.drawerClose}><Text style={s.drawerCloseText}>×</Text></Pressable></View>
   <ScrollView contentContainerStyle={s.drawerContent} keyboardShouldPersistTaps="handled">
    <Input label="CIUDAD O LOCALIDAD" value={city} onChangeText={setCity} placeholder="Ej. Buenos Aires"/>
    <Text style={s.label}>TIPO DE CONVOCATORIA</Text><Chips items={[{label:"Todos",value:""},{label:"Audición",value:"AUDITION"},{label:"Búsqueda laboral",value:"JOB"},{label:"Concierto",value:"CONCERT"},{label:"Producción",value:"PRODUCTION"},{label:"Otra",value:"OTHER"}]} value={type} onChange={setType}/>
    <Text style={s.label}>REGISTRO VOCAL</Text><Chips items={["Todos",...VOCAL]} value={vocal||"Todos"} onChange={v=>setVocal(v==="Todos"?"":v)}/>
   </ScrollView>
   <View style={s.drawerActions}><Btn title="Aplicar filtros" onPress={()=>{setAppliedFilters({city,type,vocalRegister:vocal});setFiltersOpen(false);}}/><Btn title="Limpiar filtros" secondary onPress={()=>{setCity("");setType("");setVocal("");setAppliedFilters({city:"",type:"",vocalRegister:""});setFiltersOpen(false);}}/></View>
  </View></View>
 </Modal>
 </Page>;
}


function LikesScreen({route}){
 const {token}=useAuth();const mode=route.params?.mode==="received"?"received":"sent";
 const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[removing,setRemoving]=useState(""),[locked,setLocked]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{setLocked(false);const r=mode==="received"?await likesApi.received(token):await likesApi.sent(token);setItems(r.likes||[]);}catch(e){if(e.code==="PREMIUM_REQUIRED"){setLocked(true);setItems([]);return;}Alert.alert("Me gusta",e.message);}finally{setBusy(false);}},[token,mode]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const remove=async(id)=>{setRemoving(id);try{await likesApi.remove(token,id);setItems(prev=>prev.filter(x=>(mode==="received"?x.fromUser?.id:x.toUser?.id)!==id));}catch(e){Alert.alert("No se pudo quitar",e.message);}finally{setRemoving("");}};
 const premiumRequired=mode==="received"&&locked;
 return <Page refreshing={busy} onRefresh={load}>
  <Title eyebrow="Tus conexiones" title={mode==="received"?"Likes recibidos":"Mis likes"} subtitle={mode==="received"?"Personas e instituciones que mostraron interés en tu perfil.":"Perfiles a los que les diste Me gusta."}/>
  {premiumRequired?<Card><Text style={s.gold}>✦ LINKEA PREMIUM</Text><Text style={s.cardTitle}>Descubrí quién está interesado en vos</Text><Text style={s.body}>Con Premium podés ver quién te dio Me gusta y empezar a conectar con nuevas oportunidades.</Text><Btn title="Conocer Premium" onPress={async()=>{try{const r=await subscriptionApi.checkout(token);const url=r?.initPoint||r?.checkoutUrl||r?.sandboxInitPoint;if(url)await Linking.openURL(url);else Alert.alert("Premium","El servidor no devolvió el enlace de pago.");}catch(e){Alert.alert("Premium",e.message);}}}/></Card>:null}
  {!premiumRequired&&items.map(like=>{const person=mode==="received"?like.fromUser:like.toUser;const profile=person?.profile||{};const institution=person?.institutionProfile||{};const name=institution.name||profile.displayName||person?.username||"Perfil";const photo=institution.logoUrl||profile.photoUrl;const city=institution.city||profile.city;return <Card key={like.id}><View style={s.row}><Avatar name={name} uri={photo} size={58}/><View style={{flex:1,gap:3}}><Text style={s.cardTitle}>{name}</Text><Text style={s.muted}>@{person?.username||"usuario"}</Text><Text style={s.gold}>{[person?.accountType==="INSTITUTION"?"Institución":profile.vocalRegister,city].filter(Boolean).join(" · ")}</Text><Text style={s.muted}>{mode==="received"?"Te dio Me gusta":"Like enviado"} · {new Date(like.createdAt).toLocaleDateString("es-AR")}</Text></View></View>{mode==="sent"?<Btn title={removing===person?.id?"Quitando...":"Quitar like"} secondary disabled={!!removing} onPress={()=>remove(person.id)}/>:null}</Card>;})}
  {!busy&&!premiumRequired&&!items.length?<Empty>{mode==="received"?"Todavía no recibiste likes.":"Todavía no diste likes. Cuando marques un perfil con Me gusta, lo vas a encontrar acá."}</Empty>:null}
  {busy?<ActivityIndicator color={C.gold}/>:null}
 </Page>;
}

function ProfileScreen(){
 const {token,user,logout,refreshUser}=useAuth();const nav=useNavigation();const [profile,setProfile]=useState(null),[sub,setSub]=useState(null),[stats,setStats]=useState(null),[busy,setBusy]=useState(false),[optionsOpen,setOptionsOpen]=useState(false),[activityOpen,setActivityOpen]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{const [p,sb]=await Promise.all([user?.accountType==="INSTITUTION"?institutionProfileApi.get(token):profileApi.get(token),subscriptionApi.me(token)]);setProfile(p.profile||p.institutionProfile||null);setSub(sb.subscription||null);if(user?.accountType==="TALENT"){try{const st=await accountApi.profileStats(token);setStats(st.stats||null);}catch{setStats(null);}}}catch(e){Alert.alert("Perfil",e.message);}finally{setBusy(false);}},[token,user?.accountType]);
 useFocusEffect(useCallback(()=>{load();refreshUser();},[load,refreshUser]));
 const premium=async()=>{try{const r=await subscriptionApi.checkout(token);const url=r?.initPoint||r?.checkoutUrl||r?.sandboxInitPoint;if(url)await Linking.openURL(url);else Alert.alert("Premium","El servidor no devolvió el enlace de pago.");}catch(e){Alert.alert("Premium",e.message);}};
 const name=profile?.displayName||profile?.name||user?.username;
 const go=(screen,params)=>{setOptionsOpen(false);nav.navigate(screen,params);};
 return <Page refreshing={busy} onRefresh={load}>
  <Title title="PERFIL"/>
  <Card style={{alignItems:"center",paddingVertical:24}}><Avatar name={name} uri={profile?.photoUrl||profile?.logoUrl} size={76}/><Text style={s.profileName}>{name}</Text><Text style={s.muted}>{user?.email}</Text><Text style={s.gold}>{user?.accountType==="INSTITUTION"?"INSTITUCIÓN":profile?.vocalRegister||"TALENTO"}</Text>{profile?.city?<Text style={s.muted}>{profile.city}</Text>:null}{profile?.bio||profile?.description?<Text style={s.body}>{profile.bio||profile.description}</Text>:null}<Btn title="Editar perfil y portfolio" onPress={()=>go("Workspace",{section:"profile"})}/></Card>
  {user?.accountType==="TALENT"?<Pressable onPress={()=>setActivityOpen(true)}><Card style={{paddingVertical:16}}><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><View><Text style={s.eyebrow}>TU ACTIVIDAD</Text><Text style={s.muted}>Visitas, likes, conexiones y postulaciones</Text></View><Text style={s.gold}>VER  ›</Text></View></Card></Pressable>:null}
  <Card><Text style={s.eyebrow}>TU PLAN</Text><Text style={s.cardTitle}>{sub?.isPremium?"Premium activo":"Plan gratuito"}</Text><Text style={s.muted}>{sub?.isPremium?"Tenés las ventajas de Premium activas.":"Desbloqueá más conexiones y herramientas para tu perfil."}</Text>{!sub?.isPremium&&user?.accountType==="TALENT"?<Btn title="Conocer Premium" onPress={premium}/>:null}{sub?.isPremium?<Btn title="Administrar / cancelar Premium" secondary onPress={()=>Alert.alert("Cancelar Premium","¿Querés cancelar la renovación de tu suscripción?",[{text:"Seguir con Premium",style:"cancel"},{text:"Cancelar suscripción",style:"destructive",onPress:async()=>{try{await subscriptionApi.cancel(token);Alert.alert("Suscripción actualizada","La cancelación fue solicitada.");await load();}catch(e){Alert.alert("Premium",e.message);}}}])}/>:null}</Card>
  <Pressable onPress={()=>setOptionsOpen(true)}><Card style={{paddingVertical:17}}><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><View><Text style={s.cardTitle}>Opciones de perfil</Text><Text style={s.muted}>Likes, postulaciones y configuración</Text></View><Text style={s.gold}>›</Text></View></Card></Pressable>
  <Modal visible={activityOpen} transparent animationType="fade" onRequestClose={()=>setActivityOpen(false)}>
   <View style={{flex:1,backgroundColor:"rgba(0,0,0,.78)",justifyContent:"center",padding:20}}>
    <Pressable onPress={()=>setActivityOpen(false)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
    <Card style={{padding:20,gap:14}}>
     <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={s.cardTitle}>TU ACTIVIDAD</Text><Pressable onPress={()=>setActivityOpen(false)}><Text style={{color:C.gold,fontSize:22}}>×</Text></Pressable></View>
     <View style={{flexDirection:"row",flexWrap:"wrap",gap:16}}>
      <View style={{flex:1,minWidth:"40%"}}><Text style={s.stat}>{stats?.totalViews??"—"}</Text><Text style={s.muted}>Visitas al perfil</Text></View>
      <View style={{flex:1,minWidth:"40%"}}><Text style={s.stat}>{stats?.receivedLikes??"—"}</Text><Text style={s.muted}>Likes recibidos</Text></View>
      <View style={{flex:1,minWidth:"40%"}}><Text style={s.stat}>{stats?.matches??"—"}</Text><Text style={s.muted}>Conexiones</Text></View>
      <View style={{flex:1,minWidth:"40%"}}><Text style={s.stat}>{stats?.applications??"—"}</Text><Text style={s.muted}>Postulaciones</Text></View>
     </View>
     <Btn title="Cerrar" secondary onPress={()=>setActivityOpen(false)}/>
    </Card>
   </View>
  </Modal>
  <Modal visible={optionsOpen} transparent animationType="slide" onRequestClose={()=>setOptionsOpen(false)}>
   <View style={{flex:1,flexDirection:"row",justifyContent:"flex-end",backgroundColor:"rgba(0,0,0,.68)"}}>
    <Pressable onPress={()=>setOptionsOpen(false)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
    <View style={{width:"86%",height:"100%",backgroundColor:C.surface,borderLeftWidth:1,borderLeftColor:C.line,paddingHorizontal:18,paddingTop:Platform.OS==="ios"?58:34,paddingBottom:24}}>
     <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingBottom:18,borderBottomWidth:1,borderBottomColor:C.line,marginBottom:14}}><Text style={s.cardTitle}>OPCIONES DE PERFIL</Text><Pressable onPress={()=>setOptionsOpen(false)}><Text style={{color:C.gold,fontSize:26}}>×</Text></Pressable></View>
     <ScrollView contentContainerStyle={{gap:8}} showsVerticalScrollIndicator={false}>
      {user?.accountType==="TALENT"?<><Btn title="♥  Mis likes enviados" secondary onPress={()=>go("Likes",{mode:"sent"})}/><Btn title="✦  Likes recibidos" secondary onPress={()=>go("Likes",{mode:"received"})}/></>:null}
      {user?.accountType==="INSTITUTION"?<><Btn title="Talentos favoritos" secondary onPress={()=>go("Workspace",{section:"favorites"})}/><Btn title="Gestionar convocatorias" secondary onPress={()=>go("Workspace",{section:"opportunities"})}/><Btn title="Postulaciones recibidas" secondary onPress={()=>go("Workspace",{section:"applications"})}/></>:<Btn title="Historial de postulaciones" secondary onPress={()=>go("Workspace",{section:"applications"})}/>}
      <Btn title="Invitaciones profesionales" secondary onPress={()=>go("Workspace",{section:"invitations"})}/>
      <Btn title="Usuarios bloqueados" secondary onPress={()=>go("Workspace",{section:"blocks"})}/>
      {user?.isAdmin?<Btn title="Panel de administración" secondary onPress={()=>go("Workspace",{section:"admin"})}/>:null}
      <Btn title="Cerrar sesión" secondary onPress={()=>{setOptionsOpen(false);Alert.alert("Cerrar sesión","¿Querés salir de tu cuenta?",[{text:"Cancelar",style:"cancel"},{text:"Salir",style:"destructive",onPress:logout}]);}}/>
     </ScrollView>
    </View>
   </View>
  </Modal>
 </Page>;
}
function NotificationsScreen(){
 const {token}=useAuth();const nav=useNavigation();const [items,setItems]=useState([]),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{const r=await notificationsApi.list(token);setItems(r.notifications||[]);}catch(e){Alert.alert("Notificaciones",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const mark=async()=>{try{await notificationsApi.markAllRead(token);await load();}catch(e){Alert.alert("Notificaciones",e.message);}};
 const open=async item=>{try{if(!item.readAt)await notificationsApi.markRead(token,item.id);if(item.type==="CHAT_MESSAGE")nav.navigate("Principal",{screen:"Mensajes"});else if(item.type==="PROFESSIONAL_INVITATION"||item.type==="INVITATION_RESPONSE")nav.navigate("Workspace",{section:"invitations"});else if(item.type==="NEW_APPLICATION"||item.type==="APPLICATION_UPDATE")nav.navigate("Workspace",{section:"applications"});else if(item.type==="NEW_OPPORTUNITY")nav.navigate("Principal",{screen:"Convocatorias"});else if(item.type==="LIKE"||item.type==="NEW_LIKE")nav.navigate("Likes",{mode:"received"});await load();}catch(e){Alert.alert("Notificaciones",e.message);}};
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Actividad" title="Notificaciones" subtitle="Novedades y movimientos de tu cuenta."/>
 {items.some(x=>!x.readAt)?<Btn title="Marcar todas como leídas" secondary onPress={mark}/>:null}
 {items.map(x=><Pressable key={x.id} onPress={()=>open(x)}><Card><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={s.cardTitle}>{x.title}</Text>{!x.readAt?<Text style={s.gold}>NUEVA</Text>:null}</View><Text style={s.body}>{x.message}</Text><Text style={s.muted}>{new Date(x.createdAt).toLocaleString("es-AR")}</Text><Text style={s.gold}>Abrir novedad →</Text></Card></Pressable>)}
 {!items.length&&!busy?<Empty>No tenés notificaciones por ahora.</Empty>:null}</Page>;
}


function WorkspaceRoute({route}){const {token,user}=useAuth();return <WorkspaceScreen token={token} user={user} section={route.params?.section||"profile"}/>;}

function InviteScreen({route,navigation}){
 const {token}=useAuth();const {userId,name}=route.params;const [title,setTitle]=useState("Invitación profesional");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 return <Page><Title eyebrow="Red profesional" title={"Invitar a "+(name||"este talento")} subtitle="Enviá una propuesta para iniciar un vínculo profesional."/><Card><Input label="Título de la invitación" value={title} onChangeText={setTitle} placeholder="Ej. Audición para producción"/><Input label="Mensaje" value={message} onChangeText={setMessage} multiline placeholder="Contale de qué se trata la propuesta..."/><Btn title={busy?"Enviando...":"Enviar invitación"} disabled={busy||title.trim().length<3||message.trim().length<10} onPress={async()=>{setBusy(true);try{await invitationsApi.create(token,{talentId:userId,title:title.trim(),message:message.trim()});Alert.alert("Invitación enviada","El talento recibirá una notificación.");navigation.goBack();}catch(e){Alert.alert("No se pudo enviar",e.message);}finally{setBusy(false);}}}/></Card></Page>;
}

function PublicProfileScreen({route,navigation}){
 const {token,user}=useAuth();const [person,setPerson]=useState(null),[busy,setBusy]=useState(false),[reportReason,setReportReason]=useState("");
 const load=useCallback(async()=>{setBusy(true);try{const r=await discoveryApi.get(token,route.params.userId);setPerson(r.user);}catch(e){Alert.alert("Perfil",e.message);}finally{setBusy(false);}},[token,route.params.userId]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const p=person?.profile||person?.institutionProfile||{},isInstitution=person?.accountType==="INSTITUTION";
 const name=p.displayName||p.name||person?.username;
 const act=async()=>{try{if(user?.accountType==="INSTITUTION")await favoritesApi.add(token,person.id);else await discoveryApi.like(token,person.id);Alert.alert("Listo",user?.accountType==="INSTITUTION"?"Talento guardado en favoritos.":"Like enviado.");}catch(e){Alert.alert("No se pudo completar",e.message);}};
 const report=async(reason)=>{try{await accountApi.report(token,{targetId:person.id,reason});Alert.alert("Denuncia enviada","El equipo de Linkea revisará el reporte.");}catch(e){Alert.alert("Denuncia",e.message);}};
 const block=()=>Alert.alert("Bloquear perfil", "Esta persona dejará de aparecer en tu experiencia de Linkea.",[{text:"Cancelar",style:"cancel"},{text:"Bloquear",style:"destructive",onPress:async()=>{try{await accountApi.block(token,person.id);Alert.alert("Perfil bloqueado","Ya no vas a ver este perfil.");}catch(e){Alert.alert("Error",e.message);}}}]);
 return <Page refreshing={busy} onRefresh={load}>{person?<><Card style={{alignItems:"center",padding:20}}><Avatar name={name} uri={p.photoUrl||p.logoUrl} size={90}/><Text style={s.profileName}>{name}</Text><Text style={s.gold}>{isInstitution?p.type:p.vocalRegister}</Text><Text style={s.muted}>{[p.city,p.country].filter(Boolean).join(", ")}</Text><Text style={s.body}>{p.bio||p.description||"Sin descripción."}</Text>{p.languages?.length?<Text style={s.muted}>Idiomas: {p.languages.join(", ")}</Text>:null}{p.experience?<Text style={s.muted}>Experiencia: {p.experience}</Text>:null}{p.repertoire?.length?<Text style={s.muted}>Repertorio: {p.repertoire.join(", ")}</Text>:null}{p.website?<Text style={s.gold}>{p.website}</Text>:null}{p.isVerified?<Text style={s.gold}>✦ Institución verificada</Text>:null}</Card>
 {p.interests?.length?<Card><Text style={s.cardTitle}>Intereses</Text><Text style={s.body}>{p.interests.join(" · ")}</Text></Card>:null}
 {p.specialties?.length?<Card><Text style={s.cardTitle}>Especialidades</Text><Text style={s.body}>{p.specialties.join(" · ")}</Text></Card>:null}
 {p.media?.length?<Card><Text style={s.cardTitle}>Portfolio</Text>{p.media.map(m=><View key={m.id} style={{gap:5}}>{m.type==="image"?<Image source={{uri:m.url}} style={{width:"100%",height:220,borderRadius:12}} resizeMode="cover"/>:<Btn title={"Abrir "+(m.type==="video"?"video":"audio")} secondary onPress={()=>Linking.openURL(m.url)}/>}</View>)}</Card>:null}
 {user?.id!==person.id?<><Btn title={user?.accountType==="INSTITUTION"?"Guardar en favoritos":"Enviar like"} onPress={act}/>{user?.accountType==="INSTITUTION"&&person.accountType==="TALENT"?<Btn title="Enviar invitación profesional" secondary onPress={()=>navigation.navigate("Invite",{userId:person.id,name})}/>:null}<Btn title="Bloquear perfil" secondary onPress={block}/><Card><Text style={s.cardTitle}>Denunciar perfil</Text>{["Perfil falso","Acoso o conducta inapropiada","Información engañosa","Spam","Otro"].map(reason=><Btn key={reason} title={reason} secondary onPress={()=>report(reason)}/>)}</Card></>:null}
 </>:<Empty>{busy?"Cargando perfil...":"No se pudo cargar este perfil."}</Empty>}</Page>;
}

function TabNav(){return <Tabs.Navigator screenOptions={({route})=>({headerStyle:{backgroundColor:C.bg},headerTintColor:C.text,headerTitleAlign:"left",headerTitle:()=> <View style={{gap:0}}><Text style={s.headerBrand}>linkea</Text><Text style={s.headerCaption}>COMUNIDAD LÍRICA</Text></View>,headerShadowVisible:false,headerRight:()=> <Bell/>,tabBarHideOnKeyboard:true,tabBarStyle:{backgroundColor:"#100d0e",borderTopColor:C.line,borderTopWidth:1,height:Platform.OS==="ios"?84:72,paddingTop:8,paddingBottom:Platform.OS==="ios"?20:8,elevation:0},tabBarItemStyle:{paddingVertical:2},tabBarActiveTintColor:C.gold,tabBarInactiveTintColor:"#82777a",tabBarLabelStyle:{fontSize:10,fontWeight:"800",marginTop:3,letterSpacing:.15},tabBarIcon:({color,focused})=><View style={[s.tabIcon,{backgroundColor:focused?"rgba(128,0,32,.34)":"transparent",borderColor:focused?"rgba(201,164,92,.32)":"transparent"}]}><Text style={{color,fontSize:19,fontWeight:"800"}}>{({Inicio:"⌂",Descubrir:"⌕",Mensajes:"✉",Convocatorias:"♫",Perfil:"◉"})[route.name]}</Text></View>,tabBarAccessibilityLabel:({Inicio:"Ir al inicio",Descubrir:"Descubrir talentos e instituciones",Mensajes:"Abrir mensajes",Convocatorias:"Ver convocatorias",Perfil:"Abrir mi perfil"})[route.name]})}>
 <Tabs.Screen name="Inicio" component={HomeScreen}/><Tabs.Screen name="Descubrir" component={DiscoverScreen}/><Tabs.Screen name="Mensajes" component={MessagesScreen}/><Tabs.Screen name="Convocatorias" component={OpportunitiesScreen}/><Tabs.Screen name="Perfil" component={ProfileScreen}/>
 </Tabs.Navigator>;}
function Navigator(){const {token,loading}=useAuth();if(loading)return <View style={s.loading}><ActivityIndicator color={C.gold} size="large"/><Text style={s.muted}>Preparando Linkea...</Text></View>;
 return <NavigationContainer><Stack.Navigator screenOptions={{headerStyle:{backgroundColor:C.bg},headerTintColor:C.text,headerTitleStyle:{fontWeight:"800"},contentStyle:{backgroundColor:C.bg}}}>{!token?<Stack.Screen name="Acceso" component={AuthScreen} options={{headerShown:false}}/>:<><Stack.Screen name="Principal" component={TabNav} options={{headerShown:false}}/><Stack.Screen name="Avisos" component={NotificationsScreen} options={{title:"Notificaciones"}}/><Stack.Screen name="Likes" component={LikesScreen} options={({route})=>({title:route.params?.mode==="received"?"Likes recibidos":"Mis likes"})}/><Stack.Screen name="Chat" component={ChatScreen} options={({route})=>({title:route.params?.title||"Mensajes"})}/><Stack.Screen name="Workspace" component={WorkspaceRoute} options={({route})=>({title:({profile:"Editar perfil",favorites:"Talentos favoritos",invitations:"Invitaciones profesionales",applications:"Postulaciones",opportunities:"Convocatorias",blocks:"Usuarios bloqueados",admin:"Administración"})[route.params?.section]||"Herramientas"})}/><Stack.Screen name="PublicProfile" component={PublicProfileScreen} options={{title:"Perfil"}}/><Stack.Screen name="Invite" component={InviteScreen} options={{title:"Invitación profesional"}}/></>}</Stack.Navigator></NavigationContainer>;}
export default function App(){return <AuthProvider><StatusBar style="light" backgroundColor={C.bg}/><Navigator/></AuthProvider>;}

const s=StyleSheet.create({

 discoverPage:{flex:1,backgroundColor:C.bg,paddingHorizontal:14,paddingTop:12,paddingBottom:8},
 discoverTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:4,marginBottom:3},
 discoverHeading:{color:C.text,fontSize:27,fontWeight:"900",letterSpacing:-.6},
 discoverCategories:{flexDirection:"row",gap:10,marginTop:9,marginBottom:10},
 discoverCategoryTile:{flex:1,minHeight:48,aspectRatio:undefined,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,borderRadius:13,borderWidth:1,borderColor:"rgba(190,145,157,.28)",backgroundColor:"#171114",paddingHorizontal:10,paddingVertical:8},
 discoverCategoryTileActive:{borderColor:"rgba(232,197,111,.72)",backgroundColor:"#351923",shadowColor:C.gold,shadowOffset:{width:0,height:3},shadowOpacity:.13,shadowRadius:12,elevation:3},
 discoverCategoryIcon:{color:C.gold,fontSize:19,fontWeight:"800"},
 discoverCategoryText:{color:C.text,fontSize:12,fontWeight:"900"},
 filterButton:{paddingHorizontal:14,paddingVertical:10,borderRadius:13,backgroundColor:"#211217",borderWidth:1,borderColor:"rgba(232,197,111,.4)"},
 filterButtonText:{color:C.gold,fontSize:11,fontWeight:"900",letterSpacing:.7},
 discoverStage:{flex:1,minHeight:260,marginTop:4},
 profileCard:{flex:1,borderRadius:25,overflow:"hidden",borderWidth:1,borderColor:"rgba(232,197,111,.35)",backgroundColor:"#1b1115",elevation:3,shadowColor:"#000",shadowOffset:{width:0,height:3},shadowOpacity:.18,shadowRadius:7},
 profilePhoto:{flex:1,justifyContent:"flex-end",backgroundColor:"#211217"},
 profilePhotoImage:{borderRadius:24},
 photoShade:{...StyleSheet.absoluteFillObject,backgroundColor:"rgba(8,5,7,.07)"},
 profileInfo:{paddingHorizontal:21,paddingTop:30,paddingBottom:17,gap:7,backgroundColor:"rgba(8,5,7,.58)"},
 verifiedTag:{color:C.gold,fontSize:10,fontWeight:"900",letterSpacing:1.4},
 profileCardName:{color:"#fff",fontSize:31,fontWeight:"900",letterSpacing:-.8},
 profileCardMeta:{color:"#d2c5ca",fontSize:11,fontWeight:"600",lineHeight:18},
 profileCardVocal:{alignSelf:"flex-start",color:C.gold,fontSize:13,fontWeight:"900",letterSpacing:.35,marginTop:2,marginBottom:1},
 profileCardBio:{color:"#f5edef",fontSize:13,lineHeight:20},
 profileCardTags:{color:"#c2b4ba",fontSize:10,fontWeight:"500",lineHeight:16,opacity:.82},
 profileDetailsHit:{position:"absolute",top:14,right:14,paddingHorizontal:12,paddingVertical:9,borderRadius:12,backgroundColor:"rgba(8,5,7,.66)",borderWidth:1,borderColor:"rgba(255,255,255,.18)"},
 profileDetailsText:{color:"#fff",fontSize:9,fontWeight:"900",letterSpacing:.6},
 profilePhotoFallback:{alignItems:"center",justifyContent:"center",padding:25},
 fallbackMark:{color:C.gold,fontSize:74,fontWeight:"400"},
 fallbackName:{color:C.text,fontSize:27,fontWeight:"900",textAlign:"center",marginTop:8},
 noProfiles:{flex:1,alignItems:"center",justifyContent:"center",gap:12,borderWidth:1,borderColor:C.line,borderRadius:24,backgroundColor:C.surface,padding:24},
 noProfilesTitle:{color:C.text,fontSize:19,fontWeight:"900",textAlign:"center"},
 discoverActions:{height:82,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:30},
 actionCircle:{width:60,height:60,borderRadius:30,alignItems:"center",justifyContent:"center",borderWidth:1.5},
 passCircle:{backgroundColor:"#171214",borderColor:"rgba(217,141,161,.55)"},
 likeCircle:{backgroundColor:"#451322",borderColor:"rgba(232,197,111,.7)",width:68,height:68,borderRadius:34},
 passSymbol:{color:C.soft,fontSize:39,fontWeight:"300",lineHeight:42},
 likeSymbol:{color:C.gold,fontSize:29,fontWeight:"900"},
 discoverLoading:{position:"absolute",top:90,right:20,backgroundColor:"#211217",padding:10,borderRadius:18},
 drawerRoot:{flex:1,flexDirection:"row",justifyContent:"flex-end",backgroundColor:"rgba(0,0,0,.55)"},
 drawerBackdrop:{...StyleSheet.absoluteFillObject},
 filterDrawer:{width:"86%",maxWidth:420,height:"100%",backgroundColor:"#100d0e",borderLeftWidth:1,borderLeftColor:"rgba(232,197,111,.28)",paddingTop:Platform.OS==="ios"?58:34,paddingHorizontal:20,paddingBottom:26},
 drawerHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingBottom:20,borderBottomWidth:1,borderBottomColor:C.line},
 drawerTitle:{color:C.text,fontSize:29,fontWeight:"900"},
 drawerClose:{width:38,height:38,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:C.surface2},
 drawerCloseText:{color:C.gold,fontSize:28,lineHeight:30},
 drawerContent:{paddingTop:17,paddingBottom:22,gap:16},
 drawerActions:{paddingTop:14,borderTopWidth:1,borderTopColor:C.line,gap:7},

 page:{flex:1,backgroundColor:C.bg},
 content:{paddingHorizontal:18,paddingTop:22,paddingBottom:48,gap:16},
 accountChoice:{flexDirection:"row",alignItems:"center",gap:13,padding:12,borderRadius:16,borderWidth:1,borderColor:C.line,backgroundColor:"#100d0e",marginTop:10},
 accountChoiceActive:{borderColor:"rgba(232,197,111,.7)",backgroundColor:"#241219"},
 accountChoiceVisual:{width:76,height:76,borderRadius:14,backgroundColor:"#211217",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"rgba(232,197,111,.25)"},
 photoPicker:{minHeight:220,borderRadius:18,borderWidth:1,borderStyle:"dashed",borderColor:"rgba(232,197,111,.55)",backgroundColor:"#100d0e",alignItems:"center",justifyContent:"center",gap:8,overflow:"hidden",padding:12},
 photoPreview:{width:190,height:190,borderRadius:18,borderWidth:1,borderColor:"rgba(232,197,111,.55)"},
 auth:{flex:1,backgroundColor:C.bg},
 authContent:{flexGrow:1,justifyContent:"center",padding:22,paddingTop:38,paddingBottom:30,gap:8},
 logo:{alignSelf:"center",width:76,height:76,borderRadius:25,backgroundColor:"#241018",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"rgba(163,38,72,.7)",marginBottom:13,shadowColor:C.burgundy2,shadowOffset:{width:0,height:7},shadowOpacity:.28,shadowRadius:18,elevation:6},
 brand:{color:C.text,fontSize:40,fontWeight:"900",textAlign:"center",letterSpacing:-1.1},
 tag:{color:C.gold,fontSize:9,fontWeight:"800",letterSpacing:1.7,textAlign:"center",marginTop:5,marginBottom:28},
 authTitle:{color:C.text,fontSize:24,fontWeight:"900",letterSpacing:-.5,marginBottom:4},
 eyebrow:{color:C.gold,fontSize:10,fontWeight:"900",letterSpacing:1.8,marginBottom:7},
 title:{color:C.text,fontSize:30,fontWeight:"900",letterSpacing:-.8,lineHeight:36},
 muted:{color:C.muted,fontSize:12,lineHeight:19},
 card:{backgroundColor:C.surface,borderWidth:1,borderColor:C.line,borderRadius:19,padding:17,gap:12,shadowColor:"#000",shadowOffset:{width:0,height:8},shadowOpacity:.25,shadowRadius:18,elevation:3},
 hero:{backgroundColor:"#171013",borderWidth:1,borderColor:"rgba(163,38,72,.48)",borderRadius:23,padding:22,gap:13,overflow:"hidden",shadowColor:C.burgundy,shadowOffset:{width:0,height:10},shadowOpacity:.2,shadowRadius:22,elevation:4},
 heroTitle:{color:C.text,fontSize:26,lineHeight:33,fontWeight:"900",letterSpacing:-.6},
 body:{color:"#c8bdc1",fontSize:13,lineHeight:20},
 stat:{color:C.gold,fontSize:29,fontWeight:"900",letterSpacing:-.7},
 cardTitle:{color:C.text,fontSize:15,fontWeight:"800",letterSpacing:-.15},
 gold:{color:C.gold,fontSize:12,fontWeight:"800"},
 row:{flexDirection:"row",alignItems:"center",gap:12},
 avatar:{backgroundColor:"#2b1720",borderWidth:1,borderColor:"rgba(232,197,111,.34)",alignItems:"center",justifyContent:"center"},
 label:{color:"#e0d3d7",fontSize:11,fontWeight:"800",letterSpacing:.5,marginTop:3},
 input:{backgroundColor:"#0d0a0b",borderWidth:1,borderColor:"rgba(190,145,157,.26)",color:C.text,borderRadius:12,paddingHorizontal:14,paddingVertical:13,fontSize:14,minHeight:48},
 btn:{backgroundColor:C.burgundy,borderRadius:12,minHeight:48,alignItems:"center",justifyContent:"center",paddingHorizontal:18,marginTop:5,borderWidth:1,borderColor:"rgba(163,38,72,.58)",shadowColor:C.burgundy,shadowOffset:{width:0,height:4},shadowOpacity:.16,shadowRadius:8,elevation:2},
 btn2:{backgroundColor:"rgba(128,0,32,.12)",borderWidth:1,borderColor:"rgba(163,38,72,.42)",shadowOpacity:0,elevation:0},
 btnText:{color:"#fff5f7",fontSize:13,fontWeight:"800",letterSpacing:.1},
 chips:{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:4},
 chip:{borderRadius:20,borderWidth:1,borderColor:C.line,backgroundColor:"#100d0e",paddingHorizontal:13,paddingVertical:9},
 chipActive:{borderColor:"rgba(232,197,111,.62)",backgroundColor:"#451322"},
 error:{color:C.red,fontSize:12,marginTop:8},
 notice:{color:C.green,fontSize:12,marginTop:8},
 footer:{color:"#74696d",textAlign:"center",fontSize:10,marginTop:24},
 headerBrand:{color:C.text,fontSize:20,fontWeight:"900",letterSpacing:-.4},
 headerCaption:{color:C.gold,fontSize:8,fontWeight:"900",letterSpacing:1.6},
 headerAction:{marginRight:15,width:39,height:39,borderRadius:13,backgroundColor:C.surface2,borderWidth:1,borderColor:C.line,alignItems:"center",justifyContent:"center"},
 headerActionIcon:{color:C.gold,fontSize:20,fontWeight:"700"},
 headerDot:{position:"absolute",right:7,top:7,width:6,height:6,borderRadius:3,backgroundColor:C.burgundy2},
 tabIcon:{width:38,height:32,borderRadius:11,borderWidth:1,alignItems:"center",justifyContent:"center"},
 chatTitle:{color:C.gold,padding:13,fontSize:12,fontWeight:"800",backgroundColor:"#100d0e",borderBottomWidth:1,borderBottomColor:C.line},
 bubble:{maxWidth:"82%",padding:13,borderRadius:16,gap:5},
 mine:{backgroundColor:"#64152b",borderBottomRightRadius:5},
 theirs:{backgroundColor:C.surface2,borderBottomLeftRadius:5},
 time:{color:"#d1bfc5",fontSize:9,alignSelf:"flex-end"},
 composer:{flexDirection:"row",alignItems:"flex-end",padding:11,gap:8,borderTopWidth:1,borderTopColor:C.line,backgroundColor:"#100d0e"},
 composeInput:{flex:1,maxHeight:110,color:C.text,backgroundColor:C.surface,borderRadius:18,borderWidth:1,borderColor:C.line,paddingHorizontal:15,paddingVertical:11},
 send:{width:44,height:44,borderRadius:15,backgroundColor:C.burgundy2,alignItems:"center",justifyContent:"center"},
 profileName:{color:C.text,fontSize:24,fontWeight:"900",letterSpacing:-.5},
 loading:{flex:1,backgroundColor:C.bg,alignItems:"center",justifyContent:"center",gap:14}
});