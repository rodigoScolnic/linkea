import React, {createContext, useCallback, useContext, useEffect, useState} from "react";
import {ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {NavigationContainer, useFocusEffect, useNavigation} from "@react-navigation/native";
import {createBottomTabNavigator} from "@react-navigation/bottom-tabs";
import {createNativeStackNavigator} from "@react-navigation/native-stack";
import {StatusBar} from "expo-status-bar";
import {io} from "socket.io-client";
import {API_URL, apiRequest, authApi, clearToken, conversationsApi, discoveryApi, homeApi, institutionProfileApi, notificationsApi, opportunitiesApi, profileApi, saveToken, subscriptionApi, getToken, likesApi} from "./src/api";

const C={bg:"#090909",surface:"#151112",surface2:"#20191b",line:"rgba(190,145,157,.2)",burgundy:"#800020",burgundy2:"#a32648",gold:"#c9a45c",text:"#f4eff0",muted:"#aaa0a3",soft:"#d9a0af",green:"#8fbd9b",red:"#e18a91"};
const AuthContext=createContext(null), Tabs=createBottomTabNavigator(), Stack=createNativeStackNavigator();
const VOCAL=["Aún no sé","Soprano","Mezzosoprano","Contralto","Contratenor","Tenor","Barítono","Bajo"];
const TYPES=["Teatro","Compañía","Conservatorio","Coro","Agencia","Otra"];
function AuthProvider({children}){
 const [token,setToken]=useState(null),[user,setUser]=useState(null),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;(async()=>{const t=await getToken();if(!t){if(active)setLoading(false);return;}try{const r=await authApi.me(t);if(active){setToken(t);setUser(r.user);}}catch{await clearToken();}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[]);
 const login=useCallback(async(identifier,password)=>{const r=await authApi.login(identifier,password);await saveToken(r.token);setToken(r.token);setUser(r.user);},[]);
 const logout=useCallback(async()=>{await clearToken();setToken(null);setUser(null);},[]);
 const refreshUser=useCallback(async()=>{if(!token)return;const r=await authApi.me(token);setUser(r.user);},[token]);
 return <AuthContext.Provider value={{token,user,loading,login,logout,refreshUser}}>{children}</AuthContext.Provider>;
}
const useAuth=()=>useContext(AuthContext);
function Btn({title,onPress,secondary=false,disabled=false}){return <Pressable onPress={onPress} disabled={disabled} style={[s.btn,secondary&&s.btn2,disabled&&{opacity:.45}]}><Text style={[s.btnText,secondary&&{color:C.soft}]}>{title}</Text></Pressable>;}
function Input({label,value,onChangeText,placeholder,secureTextEntry,keyboardType,autoCapitalize="none",multiline=false}){return <View style={{gap:6,marginTop:5}}>{label?<Text style={s.label}>{label}</Text>:null}<TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#786e71" secureTextEntry={secureTextEntry} keyboardType={keyboardType} autoCapitalize={autoCapitalize} multiline={multiline} style={[s.input,multiline&&{minHeight:80,textAlignVertical:"top"}]}/></View>;}
function Chips({items,value,onChange}){return <View style={s.chips}>{items.map(item=>{const x=typeof item==="string"?item:item.value;const label=typeof item==="string"?item:item.label;return <Pressable key={x} onPress={()=>onChange(x)} style={[s.chip,value===x&&s.chipActive]}><Text style={{color:value===x?"#fff":C.muted,fontSize:11,fontWeight:"700"}}>{label}</Text></Pressable>;})}</View>;}
function Page({children,refreshing,onRefresh}){return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" refreshControl={onRefresh?<RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.soft}/>:undefined}>{children}</ScrollView>;}
function Title({eyebrow,title,subtitle}){return <View style={{marginBottom:12}}><Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text><Text style={s.title}>{title}</Text>{subtitle?<Text style={s.muted}>{subtitle}</Text>:null}</View>;}
function Card({children,style}){return <View style={[s.card,style]}>{children}</View>;}
function Empty({children}){return <Card><Text style={s.muted}>{children}</Text></Card>;}
function Bell(){const nav=useNavigation();return <Pressable accessibilityRole="button" accessibilityLabel="Abrir notificaciones" onPress={()=>nav.navigate("Avisos")} style={s.headerAction}><Text style={s.headerActionIcon}>♧</Text><View style={s.headerDot}/></Pressable>;}

function AuthScreen(){
 const {login}=useAuth();const [mode,setMode]=useState("login"),[type,setType]=useState("TALENT");
 const [identifier,setIdentifier]=useState(""),[password,setPassword]=useState(""),[email,setEmail]=useState(""),[username,setUsername]=useState(""),[pass2,setPass2]=useState(""),[display,setDisplay]=useState(""),[inst,setInst]=useState(""),[instType,setInstType]=useState("Teatro"),[vocal,setVocal]=useState("Aún no sé"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const submit=async()=>{setBusy(true);setError("");try{await login(identifier.trim(),password);}catch(e){setError(e.message);if(e.code==="EMAIL_NOT_VERIFIED")setNotice("Tu correo todavía no está verificado. Reenviá el enlace desde recuperación.");}finally{setBusy(false);}};
 const create=async()=>{setBusy(true);setError("");try{const data={accountType:type,email:email.trim(),username:username.trim(),password:pass2,...(type==="TALENT"?{displayName:display.trim(),vocalRegister:vocal}:{institutionName:inst.trim(),institutionType:instType})};const r=await authApi.register(data);setMode("login");setIdentifier(email.trim());setNotice(r.emailSent?"Cuenta creada. Revisá tu correo y verificá la dirección antes de ingresar.":"Cuenta creada. El equipo de Linkea debe revisar el envío de correo.");}catch(e){setError(e.message);}finally{setBusy(false);}};
 const recover=async()=>{setBusy(true);setError("");try{const r=await authApi.forgotPassword(email.trim());setNotice(r.message||"Si el correo está registrado, recibirás un enlace.");}catch(e){setError(e.message);}finally{setBusy(false);}};
 return <KeyboardAvoidingView style={s.auth} behavior={Platform.OS==="ios"?"padding":undefined}><ScrollView contentContainerStyle={s.authContent} keyboardShouldPersistTaps="handled">
 <View style={s.logo}><Text style={{color:"#fff",fontSize:34}}>♫</Text></View><Text style={s.brand}>linkea</Text><Text style={s.tag}>EL ENCUENTRO ENTRE EL TALENTO Y LA ÓPERA</Text>
 <Card style={{padding:20}}><Text style={s.authTitle}>{mode==="login"?"Bienvenido/a":mode==="register"?"Creá tu cuenta":"Recuperar contraseña"}</Text>
 {mode==="login"? <><Input label="Usuario o email" value={identifier} onChangeText={setIdentifier} placeholder="Tu usuario o correo"/><Input label="Contraseña" value={password} onChangeText={setPassword} placeholder="Tu contraseña" secureTextEntry/><Btn title={busy?"Ingresando...":"Comenzar"} onPress={submit} disabled={busy||!identifier||!password}/><Btn title="¿Olvidaste tu contraseña?" secondary onPress={()=>{setMode("recovery");setEmail(identifier.includes("@")?identifier:"");}}/><Btn title="Crear una cuenta" secondary onPress={()=>setMode("register")}/></>
 :mode==="register"? <><Text style={s.label}>TIPO DE CUENTA</Text><Chips items={[{label:"Talento",value:"TALENT"},{label:"Institución",value:"INSTITUTION"}]} value={type} onChange={setType}/>
 {type==="TALENT"?<><Input label="Nombre artístico o personal" value={display} onChangeText={setDisplay} placeholder="Cómo te llamás" autoCapitalize="words"/><Text style={s.label}>REGISTRO VOCAL</Text><Chips items={VOCAL} value={vocal} onChange={setVocal}/></>:<><Input label="Nombre de la institución" value={inst} onChangeText={setInst} placeholder="Nombre" autoCapitalize="words"/><Text style={s.label}>TIPO DE INSTITUCIÓN</Text><Chips items={TYPES} value={instType} onChange={setInstType}/></>}
 <Input label="Email" value={email} onChangeText={setEmail} placeholder="correo@ejemplo.com" keyboardType="email-address"/><Input label="Nombre de usuario" value={username} onChangeText={setUsername} placeholder="Elegí tu usuario"/><Input label="Contraseña (mínimo 8 caracteres)" value={pass2} onChangeText={setPass2} placeholder="Contraseña" secureTextEntry/>
 <Btn title={busy?"Creando cuenta...":"Crear cuenta"} onPress={create} disabled={busy||!email.includes("@")||username.trim().length<3||pass2.length<8||(type==="TALENT"?display.trim().length<2:inst.trim().length<2)}/><Btn title="Volver a iniciar sesión" secondary onPress={()=>setMode("login")}/></>
 :<><Input label="Correo electrónico" value={email} onChangeText={setEmail} placeholder="Tu email" keyboardType="email-address"/><Btn title="Enviar enlace" onPress={recover} disabled={busy||!email.includes("@")}/><Btn title="Reenviar verificación" secondary onPress={async()=>{try{await authApi.resendVerification(email);setNotice("Si la cuenta requiere verificación, enviamos un nuevo enlace.");}catch(e){setError(e.message);}}}/><Btn title="Volver" secondary onPress={()=>setMode("login")}/></>}
 {error?<Text style={s.error}>{error}</Text>:null}{notice?<Text style={s.notice}>{notice}</Text>:null}
 </Card><Text style={s.footer}>© 2026 Linkea · Todos los derechos reservados</Text></ScrollView></KeyboardAvoidingView>;
}

function Avatar({name,uri,size=48}){return <View style={[s.avatar,{width:size,height:size,borderRadius:size/2,overflow:"hidden"}]}>{uri?<Image source={{uri}} style={{width:size,height:size}}/>:<Text style={{color:C.soft,fontWeight:"900",fontSize:size*.4}}>♫</Text>}</View>;}
function OpportunityCard({item,onApply,applying}){const name=item.institution?.institutionProfile?.name||item.institution?.username||"Institución";return <Card><Text style={s.eyebrow}>{name}</Text><Text style={s.cardTitle}>{item.title||"Convocatoria"}</Text>{item.description?<Text style={s.body}>{item.description}</Text>:null}<Text style={s.muted}>{[item.city,item.country].filter(Boolean).join(", ")||"Ubicación no indicada"}</Text>{item.deadline?<Text style={s.gold}>Cierre: {new Date(item.deadline).toLocaleDateString("es-AR")}</Text>:null}{onApply?<Btn title={applying?"Enviando...":"Postularme"} onPress={onApply} disabled={applying}/>:null}</Card>;}

function HomeScreen(){
 const {token,user}=useAuth();const [data,setData]=useState(null),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{setData(await homeApi.overview(token));}catch(e){Alert.alert("Inicio",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Linkea · comunidad" title="Un escenario de oportunidades" subtitle="Conectá con artistas e instituciones del mundo lírico."/>
 <View style={s.hero}><Text style={s.eyebrow}>DESCUBRÍ · CONECTÁ · CRECÉ</Text><Text style={s.heroTitle}>{user?.accountType==="TALENT"?"Tu próximo escenario puede empezar acá.":"Encontrá el talento que tu proyecto necesita."}</Text><Text style={s.body}>Una comunidad para acercar voces, instituciones y nuevas oportunidades.</Text></View>
 <View style={{flexDirection:"row",gap:10}}><Card style={{flex:1}}><Text style={s.stat}>{data?.activeOpportunitiesCount??"—"}</Text><Text style={s.muted}>Convocatorias activas</Text></Card><Card style={{flex:1}}><Text style={s.stat}>{data?.topTalents?.length??"—"}</Text><Text style={s.muted}>Talentos destacados</Text></Card></View>
 <Title eyebrow="En movimiento" title="Últimas convocatorias"/>{data?.latestOpportunities?.length?data.latestOpportunities.map(x=><OpportunityCard key={x.id} item={x}/>):<Empty>{busy?"Cargando...":"Todavía no hay convocatorias."}</Empty>}
 <Title eyebrow="Comunidad" title="Talentos destacados"/>{data?.topTalents?.map(x=><Card key={x.id} style={s.row}><Avatar name={x.profile?.displayName||x.username} uri={x.profile?.photoUrl}/><View style={{flex:1}}><Text style={s.cardTitle}>{x.profile?.displayName||x.username}</Text><Text style={s.muted}>{x.profile?.vocalRegister||"Talento"} · {x.profile?.city||"Ubicación no indicada"}</Text></View></Card>)}
 </Page>;
}

function DiscoverScreen(){
 const {token,user}=useAuth();const [category,setCategory]=useState(user?.accountType==="TALENT"?"INSTITUTION":"TALENT"),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[acting,setActing]=useState("");
 const load=useCallback(async()=>{setBusy(true);try{const r=await discoveryApi.list(token,category,0);setItems(r.users||[]);}catch(e){Alert.alert("Descubrir",e.message);}finally{setBusy(false);}},[token,category]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const act=async(id)=>{setActing(id);try{if(user?.accountType==="INSTITUTION")await apiRequest("/api/favorites/"+encodeURIComponent(id),{method:"POST",token});else await discoveryApi.like(token,id);setItems(a=>a.filter(x=>x.id!==id));Alert.alert("Listo",user?.accountType==="INSTITUTION"?"Talento agregado a favoritos.":"Like enviado.");}catch(e){Alert.alert("No se pudo completar",e.message);}finally{setActing("");}};
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Explorá Linkea" title="Descubrir" subtitle="Conocé perfiles y encontrá nuevas conexiones."/><Chips items={["TALENT","INSTITUTION"]} value={category} onChange={setCategory}/>
 {items.map(x=>{const p=x.profile||x.institutionProfile||{},name=p.displayName||p.name||x.username;return <Card key={x.id}><View style={s.row}><Avatar name={name} uri={p.photoUrl||p.logoUrl} size={56}/><View style={{flex:1}}><Text style={s.cardTitle}>{name}</Text><Text style={s.muted}>{[p.vocalRegister,p.type,p.city].filter(Boolean).join(" · ")||"Perfil de Linkea"}</Text></View></View>{p.bio||p.description?<Text style={s.body}>{p.bio||p.description}</Text>:null}{p.interests?.length?<Text style={s.gold}>{p.interests.slice(0,4).join(" · ")}</Text>:null}<Btn title={acting===x.id?"Enviando...":user?.accountType==="INSTITUTION"?"Agregar a favoritos":"Enviar like"} onPress={()=>act(x.id)} disabled={!!acting}/></Card>;})}
 {!items.length&&!busy?<Empty>No encontramos perfiles en esta categoría.</Empty>:null}{busy?<ActivityIndicator color={C.gold}/>:null}</Page>;
}

function otherUser(c,id){if(c.match)return c.match.userAId===id?c.match.userB:c.match.userA;if(c.invitation)return c.invitation.institutionId===id?c.invitation.talent:c.invitation.institution;return null;}
function otherTitle(c,id){const u=otherUser(c,id);return u?.profile?.displayName||u?.institutionProfile?.name||u?.username||"Conversación";}
function MessagesScreen(){
 const {token,user}=useAuth();const nav=useNavigation();const [items,setItems]=useState([]),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{const r=await conversationsApi.list(token);setItems(r.conversations||[]);}catch(e){Alert.alert("Mensajes",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Conexiones" title="Mensajes" subtitle="Conversaciones con talentos e instituciones."/>
 {items.map(c=><Pressable key={c.id} onPress={()=>nav.navigate("Chat",{conversationId:c.id,title:otherTitle(c,user?.id)})}><Card style={s.row}><Avatar name={otherTitle(c,user?.id)} uri={otherUser(c,user?.id)?.profile?.photoUrl||otherUser(c,user?.id)?.institutionProfile?.logoUrl}/><View style={{flex:1}}><Text style={s.cardTitle}>{otherTitle(c,user?.id)}</Text><Text style={s.muted} numberOfLines={1}>{c.messages?.[0]?.content||"Iniciá la conversación"}</Text></View>{c.unreadCount>0?<Text style={s.gold}>{c.unreadCount} nuevas</Text>:<Text style={s.gold}>›</Text>}</Card></Pressable>)}
 {!items.length&&!busy?<Empty>Todavía no tenés conversaciones. Los chats aparecen al generar una conexión o recibir una invitación.</Empty>:null}
 </Page>;
}

function ChatScreen({route}){
 const {token,user}=useAuth();const {conversationId,title}=route.params;const [messages,setMessages]=useState([]),[draft,setDraft]=useState(""),[sending,setSending]=useState(false);
 const load=useCallback(async()=>{try{const r=await conversationsApi.messages(token,conversationId);setMessages(r.messages||[]);await conversationsApi.markRead(token,conversationId);}catch(e){Alert.alert("Chat",e.message);}},[token,conversationId]);
 useEffect(()=>{load();const socket=io(API_URL,{transports:["websocket"],auth:{token}});socket.on("connect",()=>socket.emit("conversation:join",{conversationId}));socket.on("message:new",m=>{if(m.conversationId===conversationId)setMessages(prev=>prev.some(x=>x.id===m.id)?prev:[...prev,m]);});return()=>{socket.emit("conversation:leave",{conversationId});socket.disconnect();};},[load,token,conversationId]);
 const send=async()=>{const content=draft.trim();if(!content||sending)return;setSending(true);try{const r=await conversationsApi.send(token,conversationId,content);setMessages(prev=>prev.some(x=>x.id===r.message.id)?prev:[...prev,r.message]);setDraft("");}catch(e){Alert.alert("No se pudo enviar",e.message);}finally{setSending(false);}};
 return <KeyboardAvoidingView style={{flex:1,backgroundColor:C.bg}} behavior={Platform.OS==="ios"?"padding":undefined}><Text style={s.chatTitle}>{title}</Text><ScrollView style={{flex:1}} contentContainerStyle={{padding:16,gap:10}}>{messages.map(m=>{const mine=m.senderId===user?.id;return <View key={m.id} style={[s.bubble,mine?s.mine:s.theirs,{alignSelf:mine?"flex-end":"flex-start"}]}><Text style={s.body}>{m.content}</Text><Text style={s.time}>{new Date(m.createdAt).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit"})}</Text></View>;})}</ScrollView><View style={s.composer}><TextInput value={draft} onChangeText={setDraft} placeholder="Escribí un mensaje..." placeholderTextColor="#82777a" style={s.composeInput} multiline/><Pressable onPress={send} disabled={sending||!draft.trim()} style={[s.send,!draft.trim()&&{opacity:.4}]}><Text style={{color:"#fff",fontSize:22}}>↑</Text></Pressable></View></KeyboardAvoidingView>;
}

function OpportunitiesScreen(){
 const {token,user}=useAuth();const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[acting,setActing]=useState("");
 const load=useCallback(async()=>{setBusy(true);try{const r=await opportunitiesApi.list(token);setItems(r.opportunities||[]);}catch(e){Alert.alert("Convocatorias",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const apply=async(id)=>{setActing(id);try{await opportunitiesApi.apply(token,id,"");Alert.alert("Postulación enviada","La institución recibió tu postulación.");}catch(e){Alert.alert("No se pudo postular",e.message);}finally{setActing("");}};
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Oportunidades" title="Convocatorias" subtitle="Audiciones y proyectos disponibles en la comunidad."/>
 {items.map(x=><OpportunityCard key={x.id} item={x} onApply={user?.accountType==="TALENT"?()=>apply(x.id):null} applying={acting===x.id}/>)}
 {!items.length&&!busy?<Empty>No hay convocatorias activas por ahora.</Empty>:null}{busy?<ActivityIndicator color={C.gold}/>:null}</Page>;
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
 const {token,user,logout,refreshUser}=useAuth();const nav=useNavigation();const [profile,setProfile]=useState(null),[sub,setSub]=useState(null),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{const [p,sb]=await Promise.all([user?.accountType==="INSTITUTION"?institutionProfileApi.get(token):profileApi.get(token),subscriptionApi.me(token)]);setProfile(p.profile||p.institutionProfile||null);setSub(sb.subscription||null);}catch(e){Alert.alert("Perfil",e.message);}finally{setBusy(false);}},[token,user?.accountType]);
 useFocusEffect(useCallback(()=>{load();refreshUser();},[load,refreshUser]));
 const premium=async()=>{try{const r=await subscriptionApi.checkout(token);const url=r?.initPoint||r?.checkoutUrl||r?.sandboxInitPoint;if(url)await Linking.openURL(url);else Alert.alert("Premium","El servidor no devolvió el enlace de pago.");}catch(e){Alert.alert("Premium",e.message);}};
 const name=profile?.displayName||profile?.name||user?.username;
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Mi cuenta" title="Perfil" subtitle="Tu espacio personal en Linkea."/>
 <Card style={{alignItems:"center",paddingVertical:24}}><Avatar name={name} uri={profile?.photoUrl||profile?.logoUrl} size={76}/><Text style={s.profileName}>{name}</Text><Text style={s.muted}>{user?.email}</Text><Text style={s.gold}>{user?.accountType==="INSTITUTION"?"INSTITUCIÓN":profile?.vocalRegister||"TALENTO"}</Text>{profile?.city?<Text style={s.muted}>{profile.city}</Text>:null}{profile?.bio||profile?.description?<Text style={s.body}>{profile.bio||profile.description}</Text>:null}</Card>
 <Card><Text style={s.eyebrow}>TU PLAN</Text><Text style={s.cardTitle}>{sub?.isPremium?"Premium activo":"Plan gratuito"}</Text><Text style={s.muted}>{sub?.isPremium?"Tenés las ventajas de Premium activas.":"Desbloqueá más conexiones y herramientas para tu perfil."}</Text>{!sub?.isPremium&&user?.accountType==="TALENT"?<Btn title="Conocer Premium" onPress={premium}/>:null}</Card>
 {user?.accountType==="TALENT"?<><Btn title="♥  Mis likes enviados" secondary onPress={()=>nav.navigate("Likes",{mode:"sent"})}/><Btn title="✦  Likes recibidos" secondary onPress={()=>nav.navigate("Likes",{mode:"received"})}/></>:null}
 <Btn title="Actualizar datos" secondary onPress={load} disabled={busy}/><Btn title="Cerrar sesión" secondary onPress={()=>Alert.alert("Cerrar sesión","¿Querés salir de tu cuenta?",[{text:"Cancelar",style:"cancel"},{text:"Salir",style:"destructive",onPress:logout}])}/></Page>;
}

function NotificationsScreen(){
 const {token}=useAuth();const [items,setItems]=useState([]),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);try{const r=await notificationsApi.list(token);setItems(r.notifications||[]);}catch(e){Alert.alert("Notificaciones",e.message);}finally{setBusy(false);}},[token]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const mark=async()=>{try{await notificationsApi.markAllRead(token);await load();}catch(e){Alert.alert("Notificaciones",e.message);}};
 return <Page refreshing={busy} onRefresh={load}><Title eyebrow="Actividad" title="Notificaciones" subtitle="Novedades y movimientos de tu cuenta."/>
 {items.some(x=>!x.readAt)?<Btn title="Marcar todas como leídas" secondary onPress={mark}/>:null}
 {items.map(x=><Card key={x.id}><Text style={s.cardTitle}>{x.title}</Text><Text style={s.body}>{x.message}</Text><Text style={s.muted}>{new Date(x.createdAt).toLocaleString("es-AR")}</Text></Card>)}
 {!items.length&&!busy?<Empty>No tenés notificaciones por ahora.</Empty>:null}</Page>;
}

function TabNav(){return <Tabs.Navigator screenOptions={({route})=>({headerStyle:{backgroundColor:C.bg},headerTintColor:C.text,headerTitle:()=> <View style={{gap:0}}><Text style={s.headerBrand}>linkea</Text><Text style={s.headerCaption}>COMUNIDAD LÍRICA</Text></View>,headerShadowVisible:false,headerRight:()=> <Bell/>,tabBarStyle:{backgroundColor:"#100d0e",borderTopColor:C.line,borderTopWidth:1,height:76,paddingTop:9,paddingBottom:10,elevation:0},tabBarActiveTintColor:C.gold,tabBarInactiveTintColor:"#82777a",tabBarLabelStyle:{fontSize:10,fontWeight:"800",marginTop:3},tabBarIcon:({color,focused})=><View style={[s.tabIcon,{backgroundColor:focused?"rgba(128,0,32,.34)":"transparent",borderColor:focused?"rgba(201,164,92,.32)":"transparent"}]}><Text style={{color,fontSize:19,fontWeight:"800"}}>{({Inicio:"⌂",Descubrir:"⌕",Mensajes:"▤",Convocatorias:"♫",Perfil:"◉"})[route.name]}</Text></View>})}>
 <Tabs.Screen name="Inicio" component={HomeScreen}/><Tabs.Screen name="Descubrir" component={DiscoverScreen}/><Tabs.Screen name="Mensajes" component={MessagesScreen}/><Tabs.Screen name="Convocatorias" component={OpportunitiesScreen}/><Tabs.Screen name="Perfil" component={ProfileScreen}/>
 </Tabs.Navigator>;}
function Navigator(){const {token,loading}=useAuth();if(loading)return <View style={s.loading}><ActivityIndicator color={C.gold} size="large"/><Text style={s.muted}>Preparando Linkea...</Text></View>;
 return <NavigationContainer><Stack.Navigator screenOptions={{headerStyle:{backgroundColor:C.bg},headerTintColor:C.text,headerTitleStyle:{fontWeight:"800"},contentStyle:{backgroundColor:C.bg}}}>{!token?<Stack.Screen name="Acceso" component={AuthScreen} options={{headerShown:false}}/>:<><Stack.Screen name="Principal" component={TabNav} options={{headerShown:false}}/><Stack.Screen name="Avisos" component={NotificationsScreen} options={{title:"Notificaciones"}}/><Stack.Screen name="Likes" component={LikesScreen} options={({route})=>({title:route.params?.mode==="received"?"Likes recibidos":"Mis likes"})}/><Stack.Screen name="Chat" component={ChatScreen} options={({route})=>({title:route.params?.title||"Mensajes"})}/></>}</Stack.Navigator></NavigationContainer>;}
export default function App(){return <AuthProvider><StatusBar style="light" backgroundColor={C.bg}/><Navigator/></AuthProvider>;}

const s=StyleSheet.create({
 page:{flex:1,backgroundColor:C.bg},content:{paddingHorizontal:18,paddingTop:18,paddingBottom:42,gap:15},auth:{flex:1,backgroundColor:C.bg},authContent:{flexGrow:1,justifyContent:"center",padding:22,paddingTop:34,paddingBottom:28},
 logo:{alignSelf:"center",width:68,height:68,borderRadius:22,backgroundColor:C.burgundy,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:C.burgundy2,marginBottom:12},brand:{color:C.text,fontSize:38,fontWeight:"900",textAlign:"center",letterSpacing:1},tag:{color:C.gold,fontSize:9,fontWeight:"800",letterSpacing:2,textAlign:"center",marginTop:4,marginBottom:24},authTitle:{color:C.text,fontSize:25,fontWeight:"800"},
 eyebrow:{color:C.gold,fontSize:10,fontWeight:"900",letterSpacing:1.8,marginBottom:5},title:{color:C.text,fontSize:29,fontWeight:"900",letterSpacing:-.6},muted:{color:C.muted,fontSize:12,lineHeight:19},card:{backgroundColor:"rgba(25,19,21,.96)",borderWidth:1,borderColor:"rgba(201,164,92,.16)",borderRadius:19,padding:17,gap:11,shadowColor:"#000",shadowOffset:{width:0,height:5},shadowOpacity:.18,shadowRadius:12,elevation:2},hero:{backgroundColor:"#1c0d13",borderWidth:1,borderColor:"rgba(163,38,72,.48)",borderRadius:24,padding:23,gap:12,overflow:"hidden"},heroTitle:{color:C.text,fontSize:25,lineHeight:31,fontWeight:"900"},body:{color:"#c2b8bb",fontSize:13,lineHeight:19},stat:{color:C.gold,fontSize:27,fontWeight:"900"},cardTitle:{color:C.text,fontSize:16,fontWeight:"800"},gold:{color:C.soft,fontSize:12,fontWeight:"700"},row:{flexDirection:"row",alignItems:"center",gap:12},avatar:{backgroundColor:"#2b1720",borderWidth:1,borderColor:"rgba(201,164,92,.4)",alignItems:"center",justifyContent:"center"},
 label:{color:"#d8cbd0",fontSize:11,fontWeight:"800",letterSpacing:.6},input:{backgroundColor:"#0c0a0b",borderWidth:1,borderColor:"rgba(190,145,157,.28)",color:C.text,borderRadius:11,paddingHorizontal:13,paddingVertical:12,fontSize:14},btn:{backgroundColor:C.burgundy,borderRadius:14,minHeight:49,alignItems:"center",justifyContent:"center",paddingHorizontal:18,marginTop:5,borderWidth:1,borderColor:"rgba(201,164,92,.22)"},btn2:{backgroundColor:"rgba(128,0,32,.10)",borderWidth:1,borderColor:"rgba(201,164,92,.22)"},btnText:{color:"#fff",fontSize:14,fontWeight:"800"},chips:{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:4},chip:{borderRadius:20,borderWidth:1,borderColor:C.line,backgroundColor:"#100d0e",paddingHorizontal:12,paddingVertical:8},chipActive:{borderColor:C.burgundy2,backgroundColor:"rgba(128,0,32,.55)"},error:{color:C.red,fontSize:12,marginTop:8},notice:{color:C.green,fontSize:12,marginTop:8},footer:{color:"#655d60",textAlign:"center",fontSize:10,marginTop:22},
 headerBrand:{color:C.text,fontSize:19,fontWeight:"900",letterSpacing:.5},headerCaption:{color:C.gold,fontSize:8,fontWeight:"900",letterSpacing:1.6},headerAction:{marginRight:15,width:38,height:38,borderRadius:13,backgroundColor:C.surface2,borderWidth:1,borderColor:C.line,alignItems:"center",justifyContent:"center"},headerActionIcon:{color:C.gold,fontSize:18},headerDot:{position:"absolute",right:7,top:7,width:6,height:6,borderRadius:3,backgroundColor:C.burgundy2},tabIcon:{width:37,height:31,borderRadius:12,borderWidth:1,alignItems:"center",justifyContent:"center"},chatTitle:{color:C.gold,padding:12,fontSize:12,fontWeight:"800"},bubble:{maxWidth:"82%",padding:12,borderRadius:15,gap:5},mine:{backgroundColor:"#64152b",borderBottomRightRadius:4},theirs:{backgroundColor:C.surface2,borderBottomLeftRadius:4},time:{color:"#c3aeb5",fontSize:9,alignSelf:"flex-end"},composer:{flexDirection:"row",alignItems:"flex-end",padding:10,gap:8,borderTopWidth:1,borderTopColor:C.line,backgroundColor:"#100d0e"},composeInput:{flex:1,maxHeight:110,color:C.text,backgroundColor:C.surface,borderRadius:18,borderWidth:1,borderColor:C.line,paddingHorizontal:14,paddingVertical:10},send:{width:42,height:42,borderRadius:21,backgroundColor:C.burgundy2,alignItems:"center",justifyContent:"center"},profileName:{color:C.text,fontSize:22,fontWeight:"900"},loading:{flex:1,backgroundColor:C.bg,alignItems:"center",justifyContent:"center",gap:14}
});
