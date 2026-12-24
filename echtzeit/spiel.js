/* Bild, Kamera, Maus und Anzeigen. Die Regeln stehen in kampf.js, die Karte in karte.js. */
import * as THREE from 'three';
import {EINHEIT,rangErf,saatSetzen,zz,M} from './einheiten.js';
import {HX,HZ,hoehe,imWald,seeAbst,feldBei,wegAbst,HAEUSER,suche} from './karte.js';
import {baueLandschaft,himmel} from './gelaende.js';
import {neueEffekte} from './effekte.js';
import {KLASSEN,klasse,radius,nenne,S,ART,RAENGE,lausche,schritt,neueSchlacht,fahre,greifAn,halt,rang,wert,reichweite,tempo,neueEinheit,deckung,BAU,PRODUKT,NAME,MAXE,strom,hindernis,baue,abreissen,bestelle,abbestelle,schickeHolen,schickeWerkstatt,schickeFlicken,kaputt} from './kampf.js';
import {STUFEN} from './gegner.js';
import {STUFE} from './panzer.js';
import {TRUPPE} from './truppe.js';
import {gebaeudeModell,fundstelle,GEIST,FARBE} from './gebaeude.js';
const $=id=>document.getElementById(id),box=$('buehne'),begrenze=THREE.MathUtils.clamp;

/* ================= Bild ================= */
const ren=new THREE.WebGLRenderer({antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,1.5));ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.05;box.prepend(ren.domElement);const flaeche=ren.domElement;
const sz=new THREE.Scene();sz.fog=new THREE.Fog('#b9c0b8',130,420);himmel(ren,sz);sz.environmentIntensity=.75;
const cam=new THREE.PerspectiveCamera(34,1,1,800),blick={x:-72,z:4,d:88,w:0,zd:88};
const sonne=new THREE.DirectionalLight('#ffe9c8',3.1);sonne.castShadow=true;sonne.shadow.mapSize.set(4096,4096);sonne.shadow.bias=-.0004;sonne.shadow.normalBias=.05;sonne.shadow.radius=2.5;Object.assign(sonne.shadow.camera,{near:1,far:330});sz.add(sonne,sonne.target);
/* Schatten nur dort rechnen, wo die Kamera hinsieht; Schritte in ganzen Schattenpunkten, damit nichts flimmert */
const SR=new THREE.Vector3(-55,62,38).normalize(),SA=new THREE.Vector3(0,1,0).cross(SR).normalize(),SB=SR.clone().cross(SA);let schattenGr=0;
function kamera(){const n=.62+.36*begrenze((blick.d-28)/70,0,1),y=hoehe(blick.x,blick.z)*.5;cam.position.set(blick.x+Math.sin(blick.w)*blick.d*Math.cos(n),y+blick.d*Math.sin(n),blick.z+Math.cos(blick.w)*blick.d*Math.cos(n));cam.lookAt(blick.x,y,blick.z);cam.updateMatrixWorld();
 const h=blick.d<45?34:blick.d<75?52:blick.d<110?76:105,p=2*h/4096,t=vv.set(blick.x,0,blick.z),a=Math.round(t.dot(SA)/p)*p,b=Math.round(t.dot(SB)/p)*p;sonne.target.position.copy(SA).multiplyScalar(a).addScaledVector(SB,b);sonne.position.copy(sonne.target.position).addScaledVector(SR,150);if(h!==schattenGr){schattenGr=h;Object.assign(sonne.shadow.camera,{left:-h,right:h,top:h*.85,bottom:-h*.85});sonne.shadow.camera.updateProjectionMatrix()}}
const vv=new THREE.Vector3(),v2=new THREE.Vector3();
saatSetzen(99);const land=baueLandschaft(sz),fx=neueEffekte(sz,cam),zr=()=>Math.random()-.5;

/* ---- Modelle: jede Ausbaustufe nur einmal bauen, danach Kopien mit gemeinsamen Netzen ---- */
const vorlagen=new Map();
/* Die fünf Panzerstufen; bei Zwillingskanonen hat jedes Rohr seinen eigenen Rückstoß */
function panzerModell(u){const k='panzer'+u.klasse+u.seite;if(!vorlagen.has(k)){const g=STUFE[u.klasse].bau(u.seite==='feind'),d=g.userData,l=[];g.traverse(o=>l.push(o));const v={g,turm:l.indexOf(d.turm),rohre:d.rohre.map(r=>l.indexOf(r)),rx:d.rohre[0].userData.x,ende:d.rohre[0].userData.ende};l.forEach(o=>o.userData={});vorlagen.set(k,v)}
 const v=vorlagen.get(k),g=v.g.clone(true),l=[];g.traverse(o=>l.push(o));g.scale.setScalar(KLASSEN[u.klasse].bild);return{g,v,turm:l[v.turm],rohre:v.rohre.map(i=>l[i]),gr:KLASSEN[u.klasse].bild}}
function vorlage(art,stufen,seite){const k=[art,stufen,seite].join();if(!vorlagen.has(k)){const g=TRUPPE[art].bau(stufen,seite==='feind'),d=g.userData,l=[],r=d.rohre[0]?.userData||{};g.traverse(o=>l.push(o));const v={g,turm:l.indexOf(d.turm),rohre:d.rohre.map(o=>l.indexOf(o)),ladung:d.ladung?l.indexOf(d.ladung):-1,rx:r.x||0,ende:r.ende||1,hoch:r.hoch||0,raketen:art==='artillerie'&&!!r.hoch,muend:d.muend};l.forEach(o=>o.userData={});vorlagen.set(k,v)}return vorlagen.get(k)}
function modell(u){if(u.art==='panzer')return panzerModell(u);
 const v=vorlage(u.art,u.stufen,u.seite),g=v.g.clone(true),l=[];g.traverse(o=>l.push(o));g.scale.setScalar(.92);return{g,v,turm:l[v.turm],rohre:v.rohre.length?v.rohre.map(i=>l[i]):undefined,ladung:l[v.ladung],gr:.92}}
const ringe={};for(const[k,c]of[['ich','#f3e6b0'],['feind','#6fa2e6']])ringe[k]=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.75,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4});
const ringGeo=new THREE.RingGeometry(.93,1,48).rotateX(-Math.PI/2),bilder=new Map(),wracks=[];
function neuesBild(u){const b={gruppe:new THREE.Group(),ruck:0,pop:0,spur:[u.x,u.z],rauch:0,neig:new THREE.Quaternion()};b.ring=new THREE.Mesh(ringGeo,ringe[u.seite]);b.ring.visible=false;sz.add(b.gruppe,b.ring);bilder.set(u,b);umbau(u)}
function umbau(u){const b=bilder.get(u);if(b.m)b.gruppe.remove(b.m.g);b.m=modell(u);b.gruppe.add(b.m.g);b.ring.scale.setScalar(radius(u)+.9)}
function bildWeg(u){const b=bilder.get(u);if(!b)return;sz.remove(b.gruppe);if(b.ring)sz.remove(b.ring);bilder.delete(u)}
const BRAND=new THREE.MeshStandardMaterial({color:'#1a1714',roughness:1,metalness:.1});
const O=new THREE.Vector3(0,1,0),nY=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion();
/* Fahrzeuge neigen sich mit dem Hang */
function stelle(u,b,dt){const d=1.6;let y=hoehe(u.x,u.z),platte=0;for(const p of S.bauten)if(p.art==='werkstatt'&&p.fertig&&Math.abs(p.x-u.x)<p.hw+.4&&Math.abs(p.z-u.z)<p.hd)platte=Math.max(0,hoehe(p.x,p.z)+.5-y);b.heb=(b.heb||0)+(platte-(b.heb||0))*Math.min(1,dt*6);y+=b.heb;if(u.art==='infanterie'||platte)nY.set(0,1,0);else nY.set(hoehe(u.x-d,u.z)-hoehe(u.x+d,u.z),2*d,hoehe(u.x,u.z-d)-hoehe(u.x,u.z+d)).normalize();q1.setFromUnitVectors(O,nY);b.neig.slerp(q1,Math.min(1,dt*7));b.gruppe.position.set(u.x,y,u.z);b.gruppe.quaternion.copy(b.neig).multiply(q2.setFromAxisAngle(O,u.w));
 if(b.m.ladung)b.m.ladung.visible=u.ladung>0;if(b.m.turm&&ART[u.art].turm)b.m.turm.rotation.y=u.turm-u.w;if(b.m.rohr&&b.ruck>0){b.ruck=Math.max(0,b.ruck-dt*3.2);b.m.rohr.position.x=b.m.v.rx-Math.sin(b.ruck*Math.PI)*.35}
 if(b.m.rohre&&b.rohrZeit)b.m.rohre.forEach((r,i)=>{const t=b.rohrZeit[i];if(t>0){b.rohrZeit[i]=Math.max(0,t-dt*2.6);r.position.x=b.m.v.rx-Math.sin(b.rohrZeit[i]*Math.PI)*(b.m.v.raketen?.08:u.art==='aufklaerer'?.2:.45)}});
 if(b.pop>0){b.pop=Math.max(0,b.pop-dt*1.6);b.m.g.scale.setScalar(b.m.gr*(1+.25*Math.sin(b.pop*Math.PI)))}
 b.ring.visible=auswahl.has(u)||ueber===u;if(b.ring.visible){b.ring.position.set(u.x,y+.25,u.z);b.ring.quaternion.copy(q1)}
 const weit=Math.hypot(u.x-b.spur[0],u.z-b.spur[1]);if(weit>1){const w=Math.atan2(-(u.z-b.spur[1]),u.x-b.spur[0]);if(u.art!=='infanterie'||u.stufen[2]){if(weit<3)fx.spur((u.x+b.spur[0])/2,(u.z+b.spur[1])/2,w,weit*1.04,u.art==='panzer'?[2.1,2.5,2.7,3,3.7][u.klasse]:2);land.walze(u.x,u.z,1.75,w||.001);if(u.v>3&&Math.random()<.5)fx.wolke(u.x-Math.cos(u.w)*2.2+zr(),y+.4,u.z+Math.sin(u.w)*2.2+zr(),zr(),.7,zr(),'#a8997a',1.3,1.1,.28)}b.spur=[u.x,u.z]}
 if(u.hp<45&&u.art!=='infanterie'&&(b.rauch-=dt)<0){b.rauch=.12+u.hp*.006;fx.wolke(u.x-Math.cos(u.w)*1.4,y+1.8,u.z+Math.sin(u.w)*1.4,.6,2,zr(),u.hp<22?'#2b2724':'#5a544d',1.3,1.9,.5)}}
function muendung(u,i=0){const b=bilder.get(u);b.gruppe.updateMatrixWorld(true);if(b.m.rohre)return(b.m.rohre[i]||b.m.rohre[0]).localToWorld(b.m.v.raketen?new THREE.Vector3(b.m.v.ende+.1,b.m.v.hoch*(.4+Math.random()*1.2),zr()*1.24):new THREE.Vector3(b.m.v.ende+.1,b.m.v.hoch||0,0));if(b.m.v.muend)return b.m.g.localToWorld(new THREE.Vector3(...b.m.v.muend[Math.floor(Math.random()*b.m.v.muend.length)]));return b.m.rohr.localToWorld(new THREE.Vector3(b.m.v.ende+.1,0,0))}

/* ---- Ereignisse aus den Regeln ---- */
const verzoegert=[],spaeter=(t,f)=>verzoegert.push({t,f});let stumm=false;
lausche((was,u,a,i)=>{if(stumm)return;const y=u?.x!==undefined?hoehe(u.x,u.z):0;
 if(was==='neu')neuesBild(u);
 else if(was==='schuss'){const b=bilder.get(u);if(u.istBau)b.m.turm.rotation.y=u.turm-u.w;else stelle(u,b,0);const zw=b.m.rohre?.length>1,n=ART[u.art].salve?4:zw?2:1;for(let k=0;k<n;k++)spaeter(k*(zw?.17:.09),()=>{const b=bilder.get(u);if(!b)return;const p=muendung(u,k),st=n>1&&!zw?.34:.6+(u.art==='panzer'?u.klasse:u.stufen[0])*.14+(u.art==='artillerie'?.4:0),dx=Math.cos(u.turm),dz=-Math.sin(u.turm);fx.wolke(p.x,p.y,p.z,0,0,0,'#ffd884',2.1*st,.09,1);for(let j=0;j<(n>1&&!zw?1:6);j++)fx.wolke(p.x,p.y,p.z,dx*(1+j)*1.3+zr(),Math.random()*.8,dz*(1+j)*1.3+zr(),'#cfc8b6',.9*st,.6+Math.random()*.7,.45);if(b.m.rohre)(b.rohrZeit??=[0,0])[k]=1;if(!k){a.my=p.y;a.mx=p.x;a.mz=p.z}else S.geschosse.push({...a,zier:true,mx:p.x,my:p.y,mz:p.z,schaden:0,t:0,dauer:a.dauer,ziel:null,tx:a.tx+zr()*2.4,tz:a.tz+zr()*2.4});
   if(n>1&&!zw)fx.krach(u.x,u.z,.2,2400,.09);else fx.krach(u.x,u.z,u.art==='artillerie'?.75:.55,u.art==='artillerie'?260:480,.55)});if(n<2&&!b.m.rohre)b.ruck=1}
 else if(was==='bau')neuesHaus(u);
 else if(was==='bauFertig'){const b=bilder.get(u);b.gruppe.position.y=b.y;b.geruest.visible=false;if(!a&&u.seite==='ich'){schweb(u,NAME[u.art]+' ist fertig');fx.krach(u.x,u.z,.2,900,.3)}karteNeu=true}
 else if(was==='bauWeg'){hausWeg(u,a);if(bauWahl===u)bauWahl=null;karteNeu=true;if(a&&u.seite==='ich')hinweis(NAME[u.art]+' zerstört')}
 else if(was==='flicken'){const w=Math.random()*6.28,x=u.x+Math.cos(w)*1.3,z=u.z+Math.sin(w)*1.1;for(let k=0;k<4;k++)fx.wolke(x,y+1.3,z,zr()*5,1.5+Math.random()*2.5,zr()*5,k?'#ffcf6a':'#e8f4ff',k?.28:.8,k?.35:.1,1)}
 else if(was==='repariert'){if(u.seite==='ich')schweb(u,'Repariert');karteNeu=true}
 else if(was==='quelle')haeufen(u);
 else if(was==='welle')hinweis('Der Gegner greift an',4500);
 else if(was==='treffer'){if(u.seite==='ich'&&(u.istBau||u.art==='laster')){u.blitz=echtZeit;if(echtZeit-alarm>18){alarm=echtZeit;hinweis('Deine Basis wird angegriffen',3500)}}}
 else if(was==='einschlag'){const g=u,x=g.tx,z=g.tz,h=hoehe(x,z)+(g.hoch>2?1.4:0);if(g.art==='infanterie'||g.art==='aufklaerer'){for(let k=0;k<3;k++)fx.wolke(x+zr()*2.4,h+.5+Math.random(),z+zr()*2.4,zr(),1,zr(),k?'#9a8b6c':'#ffd48a',.7,k?.6:.1,.5)}else{const st=g.bogen?1.25:g.art==='turm'?.5:.72;fx.knall(x+zr(),z+zr(),st,h+.7);fx.krach(x,z,g.bogen?.7:.4,g.bogen?230:340,g.bogen?.9:.5);if(g.bogen&&seeAbst(x,z)>1.1){fx.krater(x,z,Math.random()*6,5,5);land.walze(x,z,2.6,.001)}else if(seeAbst(x,z)>1.1&&Math.random()<.5)fx.krater(x+zr()*2,z+zr()*2,Math.random()*6,2.6,2.6)}}
 else if(was==='beute'){umbau(u);bilder.get(u).pop=1;if(u.seite==='ich'){schweb(u,EINHEIT[u.art].zweige[i].name+" "+u.stufen[i],'beute');fx.krach(u.x,u.z,.25,1500,.35)}for(let k=0;k<12;k++)fx.wolke(u.x+Math.cos(k*.52)*2.6,y+.4,u.z+Math.sin(k*.52)*2.6,0,3,0,'#ffd75e',.9,.9,.7);karteNeu=true}
 else if(was==='aufstieg'){umbau(u);bilder.get(u).pop=1;if(u.seite==='ich'){schweb(u,'Jetzt '+nenne(u),'beute');fx.krach(u.x,u.z,.35,1300,.5)}for(let k=0;k<18;k++)fx.wolke(u.x+Math.cos(k*.35)*3.2,y+.4,u.z+Math.sin(k*.35)*3.2,0,3.4,0,'#ffd75e',1,1,.75);karteNeu=true}
 else if(was==='erfahrung'){if(a){umbau(u);bilder.get(u).pop=1;if(u.seite==='ich')schweb(u,nenne(u)+' ist jetzt '+RAENGE[rang(u)],'beute')}karteNeu=true}
 else if(was==='gefallen'){auswahl.delete(u);if(ueber===u)ueber=null;const b=bilder.get(u);karteNeu=true;fx.knall(u.x,u.z,u.art==='infanterie'?.7:1.5,y+1);fx.krach(u.x,u.z,.85,200,1.2);if(u.art==='infanterie'){bildWeg(u);return}
  fx.krater(u.x,u.z,0,7,7);b.m.g.traverse(o=>{if(o.isMesh)o.material=BRAND});if(b.m.turm){b.m.turm.rotation.set(.1,b.m.turm.rotation.y+.5,-.14)}sz.remove(b.ring);bilder.delete(u);wracks.push({g:b.gruppe,x:u.x,z:u.z,y,t:0,r:0})}
 else if(was==='ende')spaeter(1.6,()=>endeZeigen(a||u))});
const texte=[];function schweb(u,text,art=''){const e=document.createElement('div');e.className='schweb '+art;e.textContent=text;box.append(e);const vorher=texte.filter(t=>t.u===u&&t.t<1.2).length;texte.push({e,u,x:u.x,z:u.z,t:-vorher*.01,hoch:vorher*34})}

/* ================= Auswahl und Befehle ================= */
const auswahl=new Set(),gruppen={};let bauWahl=null,setzt=null,alarm=-99,ueber=null,pause=false,karteNeu=true,vorModus=false,rahmen=null,maus={x:0,y:0,da:false};
const meine=()=>[...auswahl].filter(u=>u.seite==='ich');
function waehle(l,dazu=false){bauWahl=null;if(!dazu)auswahl.clear();for(const u of l)if(dazu&&auswahl.has(u)&&l.length===1)auswahl.delete(u);else auswahl.add(u);karteNeu=true}
const strahl=new THREE.Raycaster(),nd=new THREE.Vector2();
const zielen=(mx,my)=>{const b=flaeche.getBoundingClientRect();strahl.setFromCamera(nd.set((mx-b.left)/b.width*2-1,1-(my-b.top)/b.height*2),cam);return strahl.ray};
/* Boden unter der Maus: entlang des Strahls suchen, weil das Gelände Hügel hat */
function bodenBei(mx,my){const r=zielen(mx,my);if(r.direction.y>-.02)return null;let t=(3-r.origin.y)/r.direction.y;for(let i=0;i<8;i++){r.at(t,vv);t+=(hoehe(vv.x,vv.z)-vv.y)/r.direction.y*.9}r.at(t,vv);return{x:begrenze(vv.x,-HX+4,HX-4),z:begrenze(vv.z,-HZ+4,HZ-4)}}
const aufSchirm=(x,y,z)=>{v2.set(x,y,z).project(cam);return[(v2.x+1)/2*box.clientWidth,(1-v2.y)/2*box.clientHeight,v2.z]};
function einheitBei(mx,my,k=1){const b=flaeche.getBoundingClientRect();let best=null,bd=1e9;for(const u of S.einheiten){const[x,y,t]=aufSchirm(u.x,hoehe(u.x,u.z)+1,u.z);if(t>1)continue;const r=k*Math.max(20,box.clientHeight*3.1/(blick.d*.61)),d=Math.hypot(mx-b.left-x,my-b.top-y);if(d<r&&d<bd){bd=d;best=u}}return best}
/* Gebäude unter der Maus: Strahl in drei Höhen gegen die Grundfläche prüfen */
function hausBei(mx,my){const r=zielen(mx,my);for(const h of[5,3,1,0])for(const b of S.bauten){if(b.art==='werkstatt'&&h>1)continue;const t=(hoehe(b.x,b.z)+h-r.origin.y)/r.direction.y;if(t<0)continue;r.at(t,vv);if(Math.abs(vv.x-b.x)<b.hw&&Math.abs(vv.z-b.z)<b.hd)return b}return null}
const dingBei=(x,y)=>{const h=hausBei(x,y);return einheitBei(x,y,h?.45:1)||h};
const zeiger=[];const zeige=(x,z,c)=>zeiger.push({x,z,c,t:0});
function befehl(x,z,ziel,vor){if(S.ende)return;if(bauWahl){if(bauWahl.seite==='ich'&&BAU[bauWahl.art].baut){const q=quelleBei(x,z);if(bauWahl.art==='lager')bauWahl.quelle=q;else bauWahl.sammel=[x,z];zeige(x,z,'#8fd0ff');hinweis(bauWahl.art==='lager'?(q?'Neue Lastwagen holen hier Material':'Rechtsklick auf eine Fundstelle, um sie zuzuweisen'):'Neue Einheiten sammeln sich hier')}return}
 let l=meine();if(!l.length)return;
 if(ziel?.seite==='ich'&&ziel.art==='werkstatt'){const n=schickeWerkstatt(l,ziel);zeige(ziel.x,ziel.z,'#7fd46a');hinweis(n?(n===1?'Ein Fahrzeug fährt':n+' Fahrzeuge fahren')+' zur Reparatur':'Hier ist kein beschädigtes Fahrzeug dabei');karteNeu=true;return}
 const mech=l.filter(u=>u.art==='maschinist');if(mech.length&&ziel?.seite==='ich'&&!ziel.istBau&&!auswahl.has(ziel)&&kaputt(ziel)){schickeFlicken(mech,ziel);zeige(ziel.x,ziel.z,'#7fd46a');karteNeu=true;return}
 if(mech.length&&ziel?.seite==='feind'){/* unbewaffnet: bleibt hinter den anderen */const n=l.length,mx=l.reduce((a,u)=>a+u.x,0)/n,mz=l.reduce((a,u)=>a+u.z,0)/n,d=Math.hypot(mx-ziel.x,mz-ziel.z)||1,k=Math.min(1,34/d);fahre(mech,ziel.x+(mx-ziel.x)*k,ziel.z+(mz-ziel.z)*k,true);l=l.filter(u=>u.art!=='maschinist');if(!l.length)return}
 const wagen=l.filter(u=>u.art==='laster'),q=quelleBei(x,z);if(wagen.length&&(q||ziel?.istBau&&ziel.seite==='ich')){schickeHolen(wagen,q||null);zeige(x,z,'#ffd75e');l=l.filter(u=>u.art!=='laster');if(!l.length)return}if(ziel?.seite==='feind'){fahre(wagen,x,z);l=l.filter(u=>u.art!=='laster')}if(!l.length)return;if(ziel&&ziel.seite==='feind'){greifAn(l,ziel);zeige(ziel.x,ziel.z,'#ff7043')}else{fahre(l,x,z,vor);zeige(x,z,vor?'#ff9d45':'#e9f0b8')}karteNeu=true}
/* Taste R: beschädigte Fahrzeuge der Auswahl fahren zum nächsten Reparaturplatz */
function reparieren(){const l=meine().filter(kaputt),p=S.bauten.filter(b=>b.seite==='ich'&&b.art==='werkstatt');if(!l.length)return hinweis('Kein beschädigtes Fahrzeug ausgewählt');if(!p.length)return hinweis('Du brauchst zuerst einen Reparaturplatz');const m=l[0],z=p.sort((a,b)=>Math.hypot(a.x-m.x,a.z-m.z)-Math.hypot(b.x-m.x,b.z-m.z))[0];auswahl.size&&schickeWerkstatt(l,z);zeige(z.x,z.z,'#7fd46a');karteNeu=true}
function setzeVor(an){vorModus=an&&meine().length>0;flaeche.style.cursor=vorModus?'crosshair':'';$('vor').setAttribute('aria-pressed',vorModus)}
let unten=null,letzterKlick={t:0,u:null};
flaeche.addEventListener('contextmenu',e=>e.preventDefault());
flaeche.addEventListener('pointerdown',e=>{flaeche.setPointerCapture(e.pointerId);unten={x:e.clientX,y:e.clientY,b:e.button,lx:e.clientX,ly:e.clientY,zug:false}});
flaeche.addEventListener('pointermove',e=>{if(!unten){if(setzt){geistZu(e);return}ueber=dingBei(e.clientX,e.clientY);const f=ueber?.seite==='feind'&&meine().length;flaeche.style.cursor=vorModus||f?'crosshair':ueber?'pointer':'';return}
 if(Math.hypot(e.clientX-unten.x,e.clientY-unten.y)>6)unten.zug=true;if(!unten.zug)return;if(unten.b===0)rahmen=[unten.x,unten.y,e.clientX,e.clientY];
 else{schiebe(-(e.clientX-unten.lx)*k1(),-(e.clientY-unten.ly)*k1()*1.35);unten.lx=e.clientX;unten.ly=e.clientY}});
const k1=()=>blick.d*.61/box.clientHeight,schiebe=(a,b)=>{const c=Math.cos(blick.w),s=Math.sin(blick.w);blick.x=begrenze(blick.x+a*c+b*s,-HX+8,HX-8);blick.z=begrenze(blick.z-a*s+b*c,-HZ+8,HZ-4)};
flaeche.addEventListener('pointerup',e=>{const d=unten;unten=null;const r=rahmen;rahmen=null;if(!d)return;
 if(setzt){if(d.b===0){geistZu(e);const g=baue('ich',setzt.art,setzt.x,setzt.z);if(g)hinweis(g);else{fx.krach(setzt.x,setzt.z,.3,500,.4);if(!e.shiftKey||S.geld.ich<BAU[setzt.art].preis)setzeBau(null)}}else if(!d.zug)setzeBau(null);karteNeu=true;return}
 if(d.b===0){if(r){const b=flaeche.getBoundingClientRect(),[x0,x1]=[r[0],r[2]].sort((a,b)=>a-b),[y0,y1]=[r[1],r[3]].sort((a,b)=>a-b);const im=S.einheiten.filter(u=>{if(u.seite!=='ich')return false;const[x,y]=aufSchirm(u.x,hoehe(u.x,u.z)+.8,u.z);return x+b.left>x0-8&&x+b.left<x1+8&&y+b.top>y0-8&&y+b.top<y1+8}),k=im.filter(u=>u.art!=='laster');waehle(k.length?k:im,e.shiftKey);setzeVor(false);return}
  const u=dingBei(e.clientX,e.clientY);if(vorModus){const p=bodenBei(e.clientX,e.clientY);if(p)befehl(p.x,p.z,u,true);setzeVor(false);return}
  const jetzt=performance.now();if(u?.istBau){waehle([]);bauWahl=u;return}if(u&&u.seite==='ich'&&letzterKlick.u===u&&jetzt-letzterKlick.t<380)waehle(S.einheiten.filter(o=>{if(o.seite!=='ich'||o.art!==u.art)return false;const[x,y]=aufSchirm(o.x,0,o.z);return x>0&&y>0&&x<box.clientWidth&&y<box.clientHeight}));
  else waehle(u?[u]:[],e.shiftKey&&u?.seite==='ich');letzterKlick={t:jetzt,u}}
 else if(d.b===2&&!d.zug){if(vorModus){setzeVor(false);return}const u=dingBei(e.clientX,e.clientY),p=bodenBei(e.clientX,e.clientY);if(p)befehl(p.x,p.z,u,e.ctrlKey)}});
flaeche.addEventListener('pointercancel',()=>{unten=rahmen=null});
flaeche.addEventListener('wheel',e=>{e.preventDefault();const vor=bodenBei(e.clientX,e.clientY),alt=blick.zd;blick.zd=begrenze(blick.zd*Math.exp(Math.sign(e.deltaY)*.13),26,150);if(vor&&blick.zd<alt){const k=(1-blick.zd/alt)*.8;blick.x+=(vor.x-blick.x)*k;blick.z+=(vor.z-blick.z)*k}},{passive:false});
addEventListener('pointermove',e=>{maus={x:e.clientX,y:e.clientY,da:e.pointerType==='mouse'}});document.addEventListener('pointerleave',()=>maus.da=false);addEventListener('blur',()=>{maus.da=false;tasten.clear()});
const tasten=new Set();let letzteGruppe={n:0,t:0};
const springe=l=>{if(!l.length)return;blick.x=l.reduce((a,u)=>a+u.x,0)/l.length;blick.z=l.reduce((a,u)=>a+u.z,0)/l.length};
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return;tasten.add(e.code);
 if(e.code==='Space'){e.preventDefault();document.activeElement?.blur();if(!e.repeat)setzePause(!pause)}else if(e.code.startsWith('Arrow'))e.preventDefault();
 else if(e.code==='Escape'){if(setzt)setzeBau(null);else if(vorModus)setzeVor(false);else waehle([])}else if(e.code==='KeyA')setzeVor(true);else if(e.code==='KeyS'){halt(meine());karteNeu=true}else if(e.code==='KeyR'){if(meine().length)reparieren()}else if(e.code==='KeyF')waehle(S.einheiten.filter(u=>u.seite==='ich'&&u.art!=='laster'));
 else if(/^Digit[1-9]$/.test(e.code)){const n=e.code[5];if(e.shiftKey){gruppen[n]=meine();if(gruppen[n].length)hinweis('Gruppe '+n+' gemerkt')}else if(gruppen[n]){const l=gruppen[n].filter(u=>u.hp>0&&S.einheiten.includes(u));waehle(l);const t=performance.now();if(letzteGruppe.n===n&&t-letzteGruppe.t<450)springe(l);letzteGruppe={n,t}}}});
addEventListener('keyup',e=>tasten.delete(e.code));
let hinweisUhr=0;function hinweis(t,ms=1800){$('ansage').textContent=t;$('ansage').hidden=false;clearTimeout(hinweisUhr);hinweisUhr=setTimeout(()=>{if(pause)hinweisPause();else $('ansage').hidden=true},ms)}
const hinweisPause=()=>{$('ansage').textContent='Pause. Du kannst weiter Befehle geben.';$('ansage').hidden=false};
function setzePause(an){pause=an;$('pause').textContent=an?'Weiter':'Pause';clearTimeout(hinweisUhr);if(an)hinweisPause();else $('ansage').hidden=true}
$('pause').onclick=()=>{setzePause(!pause);$('pause').blur()};$('ton').onclick=()=>{fx.ton=!fx.ton;$('ton').textContent=fx.ton?'Ton an':'Ton aus'};$('hilfe').onclick=()=>$('dlgHilfe').showModal();$('alle').onclick=()=>waehle(S.einheiten.filter(u=>u.seite==='ich'&&u.art!=='laster'));$('vor').onclick=()=>setzeVor(!vorModus);$('halt').onclick=()=>{halt(meine());karteNeu=true};$('repar').onclick=reparieren;
$('nochmal').onclick=()=>{$('dlgEnde').close();startZeigen()};$('ansehen').onclick=()=>$('dlgEnde').close();$('neu').onclick=()=>{startZeigen()};
const zeitText=()=>Math.floor(S.zeit/60)+':'+String(Math.floor(S.zeit%60)).padStart(2,'0');
function endeZeigen(){const s=S.ende==='sieg',best=S.einheiten.filter(u=>u.seite==='ich').sort((a,b)=>b.siege-a.siege||b.erf-a.erf)[0];$('dlgEnde').querySelector('h2').textContent=s?'Schlacht gewonnen':'Schlacht verloren';$('dlgEnde').querySelector('ul').innerHTML=[`Gegner: ${STUFEN[S.stufe].name}`,`Dauer: ${zeitText()} Minuten`,`Besiegte Gegner: ${S.verlust.feind}`,`Eigene Verluste: ${S.verlust.ich}`,best?.siege?`Beste Einheit: ${nenne(best)}, ${RAENGE[rang(best)]}, ${best.siege} besiegt`:''].filter(Boolean).map(t=>'<li>'+t+'</li>').join('');if(!$('dlgEnde').open)$('dlgEnde').showModal()}

/* ---- Tafel links unten ---- */
const zahl=x=>x.toFixed(1).replace('.',',').replace(',0','');
function tafel(){const l=[...auswahl].filter(u=>u.hp>0),k=$('karte');$('befehle').hidden=!meine().length;$('repar').hidden=!meine().some(kaputt)||!S.bauten.some(b=>b.seite==='ich'&&b.art==='werkstatt');if(!l.length&&bauWahl){hausTafel(k,bauWahl);return}if(!l.length){k.innerHTML='<p>'+(S.bauten.some(b=>b.seite==='ich'&&b.art==='lager')?'Wähle Einheiten mit einem Rahmen oder klicke ein Gebäude an.':'Baue unten zuerst ein Nachschublager, damit Material hereinkommt.')+'</p>';return}
 if(l.length>1){const m=new Map();for(const u of l)m.set(u.art,[...(m.get(u.art)||[]),u]);k.innerHTML=`<h2>${l.length} Einheiten</h2><div class="arten">`+[...m].map(([a,e])=>`<button data-art="${a}"><b>${e.length}</b> ${NAME[a]}<i><u style="width:${e.reduce((s,u)=>s+u.hp,0)/e.length}%"></u></i></button>`).join('')+'</div>';return}
 const u=l[0];if(u.art==='laster'){k.innerHTML=`<h2>Lastwagen<span>${u.seite==='feind'?'Gegner':''}</span></h2><i class="leben"><u style="width:${u.hp}%"></u></i><p class="leise">${u.befehl==='holen'?(u.ladung?'Bringt '+u.ladung+' Material ins Lager.':'Holt Material von einer Fundstelle.'):'Steht. Rechtsklick auf eine Fundstelle schickt ihn wieder zum Holen.'}</p>`;return}
 if(u.art==='maschinist'){k.innerHTML=`<h2>Maschinist<span>${u.seite==='feind'?'Gegner':''}</span></h2><i class="leben"><u style="width:${u.hp}%"></u></i><p class="leise">${u.befehl==='flicken'&&u.patient?'Repariert: '+nenne(u.patient)+', Zustand '+Math.ceil(u.patient.hp)+' von 100.':'Repariert beschädigte Fahrzeuge in der Nähe von selbst. Unbewaffnet.'}</p>`;return}
 const E=EINHEIT[u.art],w=[['Angriff',wert(u,0)],['Schutz',wert(u,1)],['Tempo',tempo(u)]];const K=klasse(u),pkt=(n,v)=>`<span class="pkt">${[...Array(v)].map((_,j)=>`<i class="${j<n?'an':''}"></i>`).join('')}</span>`;k.innerHTML=`<h2>${nenne(u)}<span>${RAENGE[rang(u)]}${u.seite==='feind'?', Gegner':''}</span></h2><i class="leben"><u style="width:${u.hp}%"></u></i><p class="leise">Zustand ${Math.ceil(u.hp)} von 100, Reichweite ${Math.round(reichweite(u))} m${ART[u.art].min?', mindestens '+ART[u.art].min+' m':''}</p>`+w.map(([n,x],i)=>`<div class="wert">${n}<b>${zahl(x)}</b>${K?'':pkt(u.stufen[i],5)}</div>`).join('')+(K?`<div class="wert">Stufe<b>${u.klasse+1}</b>${pkt(u.klasse+1,5)}</div><p class="leise">${K.siege?'Noch '+(K.siege-u.fort)+(K.siege-u.fort===1?' Sieg':' Siege')+' bis zum '+KLASSEN[u.klasse+1].name.replace('er Panzer','en Panzer'):'Höchste Stufe erreicht'}</p>`:'')+`<p class="leise">Erfahrung ${u.erf} von 10, besiegt: ${u.siege}${deckung(u)?', in Deckung':''}</p>`}
/* ---- Balken, Abzeichen und Rahmen auf einer Zeichenfläche über dem Bild ---- */
const ol=$('oben'),og=ol.getContext('2d');let ofk=1;
function stern(x,y,r){og.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;og.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}og.closePath();og.fill()}
function balken(){og.setTransform(ofk,0,0,ofk,0,0);og.clearRect(0,0,box.clientWidth,box.clientHeight);const gr=begrenze(82/blick.d,.62,1.35);
 for(const u of S.einheiten){const[x,y,t]=aufSchirm(u.x,hoehe(u.x,u.z)+3.5+(u.klasse||0)*.3,u.z);if(t>1||x<-40||y<-40||x>box.clientWidth+40||y>box.clientHeight+40)continue;const b=40*gr,h=Math.max(4,5*gr),l=x-b/2,o=y-h;og.fillStyle='rgba(10,13,15,.72)';og.fillRect(l-1,o-1,b+2,h+2);og.fillStyle=u.seite==='ich'?(u.hp>60?'#e0573a':u.hp>30?'#e2813a':'#f0b03a'):(u.hp>60?'#5b97e8':u.hp>30?'#7fb0e8':'#b5d0ee');og.fillRect(l,o,b*u.hp/100,h);
  const r=rang(u);if(r){const g=Math.max(8,11*gr);og.fillStyle=og.strokeStyle=r===4?'#ffd95a':'#f0d890';if(r<3){og.lineWidth=Math.max(1.6,2.2*gr);for(let i=0;i<r;i++){og.beginPath();og.moveTo(x-g*.55,o-3-i*g*.42);og.lineTo(x,o-3-g*.38-i*g*.42);og.lineTo(x+g*.55,o-3-i*g*.42);og.stroke()}}else for(let i=0;i<r-2;i++)stern(x+(i-(r-3)/2)*g*1.15,o-g*.75,g*.62)}
  const K=klasse(u),s=K?u.klasse+1:u.stufen[0]+u.stufen[1]+u.stufen[2],v=K?5:15;if(s&&(auswahl.has(u)||ueber===u)){og.fillStyle='#f09a35';for(let i=0;i<Math.min(v,s);i++)og.fillRect(l+i*b/v,y+3,b/v-1,3)}}
 for(const b of S.bauten){const an=bauWahl===b||ueber===b;if(b.fertig&&b.hp>=b.max*.995&&!an)continue;const[x,y,t]=aufSchirm(b.x,hoehe(b.x,b.z)+BHOCH[b.art],b.z);if(t>1)continue;const w=(b.art==='turm'?46:84)*gr,h=Math.max(5,6*gr),l=x-w/2;og.fillStyle='rgba(10,13,15,.75)';og.fillRect(l-1,y-1,w+2,h+2);og.fillStyle=!b.fertig?'#f0c14a':b.seite==='ich'?'#e0573a':'#5b97e8';og.fillRect(l,y,w*(b.fertig?b.hp/b.max:b.bau),h)}
 if(bauWahl?.sammel&&bauWahl.seite==='ich'){const[a,c]=bauWahl.sammel,[x,y]=aufSchirm(a,hoehe(a,c),c),[x0,y0]=aufSchirm(bauWahl.x+bauWahl.hw,hoehe(bauWahl.x,bauWahl.z)+.5,bauWahl.z);og.strokeStyle='#8fd0ff';og.lineWidth=2;og.setLineDash([7,6]);og.beginPath();og.moveTo(x0,y0);og.lineTo(x,y);og.stroke();og.setLineDash([]);og.beginPath();og.moveTo(x,y);og.lineTo(x,y-24);og.stroke();og.fillStyle='#8fd0ff';og.beginPath();og.moveTo(x,y-24);og.lineTo(x+15,y-18);og.lineTo(x,y-12);og.fill()}
 for(let i=zeiger.length-1;i>=0;i--){const z=zeiger[i],[x,y]=aufSchirm(z.x,hoehe(z.x,z.z),z.z),r=(1-z.t)*26*gr+5;og.strokeStyle=z.c;og.globalAlpha=1-z.t;og.lineWidth=2.5;og.beginPath();og.ellipse(x,y,r,r*.62,0,0,7);og.stroke();og.globalAlpha=1}
 if(rahmen){const b=flaeche.getBoundingClientRect(),[a,c,d,e]=rahmen;og.fillStyle='rgba(240,154,53,.13)';og.strokeStyle='#f5b867';og.lineWidth=1.5;og.fillRect(a-b.left,c-b.top,d-a,e-c);og.strokeRect(a-b.left,c-b.top,d-a,e-c)}}
/* ---- Übersichtskarte: links klicken springt hin, rechts klicken schickt die Auswahl ---- */
const mini=$('mini'),mg=mini.getContext('2d'),MS=mini.width/(2*HX);mini.height=Math.round(2*HZ*MS);const grund=document.createElement('canvas');grund.width=mini.width;grund.height=mini.height;
{const g=grund.getContext('2d'),b=g.createImageData(grund.width,grund.height);for(let j=0;j<b.height;j++)for(let i=0;i<b.width;i++){const x=(i+.5)/MS-HX,z=(j+.5)/MS-HZ,f=feldBei(x,z),c=seeAbst(x,z)<.95?[70,98,108]:HAEUSER.some(h=>Math.hypot(x-h[0],z-h[1])<2.6)?[214,205,180]:imWald(x,z)?[52,70,38]:wegAbst(x,z)<2?[150,130,95]:f?[[176,152,88],[104,116,62],[116,96,68]][f[0]>5?2:f[0]===2||f[0]===3?1:0]:[116,124,74];b.data.set([...c,255],(j*b.width+i)*4)}g.putImageData(b,0,0)}
const px=x=>(x+HX)*MS,pz=z=>(z+HZ)*MS;
function miniMalen(){mg.drawImage(grund,0,0);for(const q of S.quellen)if(q.menge>0){mg.fillStyle='#ffd75e';mg.strokeStyle='#2a2208';mg.lineWidth=2;mg.save();mg.translate(px(q.x),pz(q.z));mg.rotate(.785);mg.fillRect(-7,-7,14,14);mg.strokeRect(-7,-7,14,14);mg.restore()}for(const b of S.bauten){const g=b.blitz&&echtZeit-b.blitz<3&&echtZeit*4%2<1;mg.fillStyle=g?'#fff':b.seite==='ich'?'#a8371f':'#2459a8';mg.strokeStyle=bauWahl===b?'#ffe9a0':'#0e1214';mg.lineWidth=2;mg.globalAlpha=b.fertig?1:.55;mg.fillRect(px(b.x-b.hw),pz(b.z-b.hd),b.hw*2*MS,b.hd*2*MS);mg.strokeRect(px(b.x-b.hw),pz(b.z-b.hd),b.hw*2*MS,b.hd*2*MS);mg.globalAlpha=1}for(const u of S.einheiten){mg.beginPath();mg.arc(px(u.x),pz(u.z),auswahl.has(u)?9:7,0,7);mg.fillStyle=u.seite==='ich'?'#d8452b':'#2f6fcc';mg.fill();mg.lineWidth=2;mg.strokeStyle=auswahl.has(u)?'#ffe9a0':'#0e1214';mg.stroke()}
 mg.beginPath();const b=flaeche.getBoundingClientRect();for(const[x,y]of[[0,1],[1,1],[1,.06],[0,.06]]){const r=zielen(b.left+x*b.width,b.top+y*b.height);if(r.direction.y>=0)continue;r.at(-r.origin.y/r.direction.y,vv);mg.lineTo(px(vv.x),pz(vv.z))}mg.closePath();mg.lineWidth=3;mg.strokeStyle='#fffbe8';mg.stroke()}
{const wo=e=>{const b=mini.getBoundingClientRect();return[(e.clientX-b.left)/b.width*2*HX-HX,(e.clientY-b.top)/b.height*2*HZ-HZ]},hin=e=>{const[x,z]=wo(e);blick.x=begrenze(x,-HX+8,HX-8);blick.z=begrenze(z,-HZ+8,HZ-4)};mini.oncontextmenu=e=>e.preventDefault();mini.onpointerdown=e=>{if(e.button===2||vorModus){befehl(...wo(e),null,vorModus);setzeVor(false);return}if(e.button)return;mini.setPointerCapture(e.pointerId);hin(e)};mini.onpointermove=e=>{if(e.buttons&1&&mini.hasPointerCapture(e.pointerId))hin(e)}}

/* ================= Gebäude im Bild ================= */
const BHOCH={zentrale:11,kraftwerk:11.5,lager:7.5,kaserne:7,halle:9.6,turm:5,werkstatt:8.4},hausVorlage=new Map(),truemmer=[],quellBilder=new Map();
function hausKopie(art,seite){const k=art+seite;if(!hausVorlage.has(k)){const m=gebaeudeModell(art,seite),l=[];m.g.traverse(o=>l.push(o));hausVorlage.set(k,{m,i:['turm','rohr','dreh'].map(n=>l.indexOf(m[n]))})}const{m,i}=hausVorlage.get(k),g=m.g.clone(true),l=[];g.traverse(o=>l.push(o));return{g,v:m.v,rauch:m.rauch,turm:l[i[0]],rohr:l[i[1]],dreh:l[i[2]]}}
const LATTE=new THREE.MeshStandardMaterial({color:'#7a6246',roughness:1}),RAHMEN=new THREE.MeshBasicMaterial({color:'#f3e6b0',toneMapped:false});
function neuesHaus(b){const m=hausKopie(b.art,b.seite),y=hoehe(b.x,b.z)+.12,G=new THREE.Group(),B=BAU[b.art];G.position.set(b.x,b.fertig?y:y-BHOCH[b.art],b.z);G.rotation.y=b.w;G.add(m.g);
 /* Gerüst rundherum, solange gebaut wird */
 const ge=new THREE.Group(),h=Math.min(5.5,BHOCH[b.art]*.6),st=[];for(const s of[1,-1]){for(let i=0;i<=4;i++){st.push([.14,h+2,.14,-B.hw+i*B.hw/2,h/2-1,s*(B.hd+.35)]);if(i<4&&i)st.push([.14,h+2,.14,s*(B.hw+.35),h/2-1,-B.hd+i*B.hd/2])}for(const t of[.45,.95]){st.push([B.hw*2+.9,.12,.5,0,h*t,s*(B.hd+.35)]);st.push([.5,.12,B.hd*2+.9,s*(B.hw+.35),h*t,0])}}
 const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),LATTE,st.length),mm=new THREE.Matrix4();st.forEach((s,i)=>im.setMatrixAt(i,mm.makeScale(s[0],s[1],s[2]).setPosition(s[3],s[4],s[5])));im.castShadow=true;ge.add(im);ge.position.set(b.x,y,b.z);ge.visible=!b.fertig;
 const ra=new THREE.Group();for(const s of[1,-1]){const c=new THREE.Mesh(new THREE.BoxGeometry(B.hw*2+1.4,.08,.13),RAHMEN),d=new THREE.Mesh(new THREE.BoxGeometry(.13,.08,B.hd*2+1.4),RAHMEN);c.position.z=s*(B.hd+.7);d.position.x=s*(B.hw+.7);ra.add(c,d)}ra.position.set(b.x,y+.35,b.z);ra.visible=false;
 sz.add(G,ge,ra);land.raeume(b.x,b.z,B.hw+1.5,B.hd+1.5);bilder.set(b,{haus:true,gruppe:G,geruest:ge,rahmen:ra,m,y,ruck:0,rauch:0})}
function hausBild(b,d,dt){if(!d)return;if(!b.fertig){d.gruppe.position.y=d.y-BHOCH[b.art]*(1-b.bau);if((d.rauch-=dt)<0){d.rauch=.16;fx.wolke(b.x+zr()*b.hw*2,d.y+.4,b.z+zr()*b.hd*2,zr(),.9,zr(),'#a8997a',1.7,1.4,.35)}}
 d.rahmen.visible=bauWahl===b||ueber===b;if(d.m.turm)d.m.turm.rotation.y=b.turm-b.w;if(d.m.rohr&&d.ruck>0){d.ruck=Math.max(0,d.ruck-dt*4);d.m.rohr.position.x=d.m.v.rx-Math.sin(d.ruck*Math.PI)*.3}if(d.m.dreh)d.m.dreh.rotation.y+=dt*.7;
 if(b.fertig&&(d.rauch-=dt)<0){const k=b.hp/b.max;d.rauch=k<.5?.12:.32;if(b.art==='kraftwerk'||d.m.rauch.length&&b.schlange.length)for(const[x,y,z]of d.m.rauch){const s=b.seite==='ich'?1:-1;fx.wolke(b.x+x*s,d.y+y,b.z+z*s,1.1,1.5,.3+zr()*.3,'#8f8b82',1.1,2.8,.3)}if(k<.5)fx.wolke(b.x+zr()*b.hw*1.5,d.y+BHOCH[b.art]*.5,b.z+zr()*b.hd*1.5,.8,2.4,zr(),'#332f2b',2,2.2,.5);if(k<.28)fx.wolke(b.x+zr()*b.hw*1.5,d.y+BHOCH[b.art]*.4,b.z+zr()*b.hd*1.5,0,2,0,'#ee8a30',1.6,.5,.8)}}
function hausWeg(b,kaputt){const d=bilder.get(b);if(!d)return;bilder.delete(b);if(ueber===b)ueber=null;sz.remove(d.geruest,d.rahmen);if(!kaputt){for(let i=0;i<16;i++)fx.wolke(b.x+zr()*b.hw*2,d.y+1,b.z+zr()*b.hd*2,zr()*3,1.5,zr()*3,'#a8997a',2.4,1.8,.45);sz.remove(d.gruppe);return}
 for(let i=0;i<7;i++)spaeter(i*.13,()=>{const x=b.x+zr()*b.hw*1.6,z=b.z+zr()*b.hd*1.6;fx.knall(x,z,1.9,d.y+1+Math.random()*3);fx.krach(x,z,.8,190,1.3)});d.m.g.traverse(o=>{if(o.isMesh)o.material=BRAND});fx.krater(b.x,b.z,0,b.hw*3,b.hd*3);truemmer.push({g:d.gruppe,b,y:d.y,t:0,r:0})}
function truemmerBild(dt){for(let i=truemmer.length-1;i>=0;i--){const w=truemmer[i],k=Math.min(1,w.t/1.1);w.t+=dt;w.g.scale.set(1+k*.04,1-k*k*.8,1+k*.04);if(w.t<30&&(w.r-=dt)<0){w.r=.14+w.t*.012;fx.wolke(w.b.x+zr()*w.b.hw*1.4,w.y+1.2,w.b.z+zr()*w.b.hd*1.4,.9,2.8,zr(),'#292522',2.4,2.8,.5);if(w.t<14)fx.wolke(w.b.x+zr()*w.b.hw*1.4,w.y+.8,w.b.z+zr()*w.b.hd*1.4,0,2,0,'#ee8a30',1.5,.5,.8)}if(w.t>45){w.g.position.y=w.y-(w.t-45)*.3;if(w.t>54){sz.remove(w.g);truemmer.splice(i,1)}}}}
function neueQuelle(q){const f=fundstelle();f.g.position.set(q.x,hoehe(q.x,q.z)+.05,q.z);f.g.rotation.y=(q.x*7)%6;sz.add(f.g);land.raeume(q.x,q.z,4.5,4.5);quellBilder.set(q,f)}
function haeufen(q){const f=quellBilder.get(q);if(f)f.h.forEach((h,i)=>h.visible=q.menge>[0,.33,.66][i]*q.voll)}
function quellenWeg(){for(const f of quellBilder.values()){sz.remove(f.g);f.g.traverse(o=>o.geometry?.dispose())}quellBilder.clear();truemmer.splice(0).forEach(w=>sz.remove(w.g))}
const quelleBei=(x,z)=>S.quellen.find(q=>q.menge>0&&Math.hypot(q.x-x,q.z-z)<6)||null;

/* ---- Bauplatz wählen: durchscheinendes Gebäude folgt der Maus ---- */
function setzeBau(art){if(setzt)sz.remove(setzt.g);setzt=null;leisteArt='';flaeche.style.cursor='';if(!art)return;setzeVor(false);waehle([]);const g=hausKopie(art,'ich').g;g.visible=false;sz.add(g);setzt={art,g,x:0,z:0}}
function geistZu(e){const p=bodenBei(e.clientX,e.clientY);if(!p)return;setzt.x=Math.round(p.x);setzt.z=Math.round(p.z);setzt.g.visible=true;setzt.g.position.set(setzt.x,hoehe(setzt.x,setzt.z)+.15,setzt.z);const m=hindernis('ich',setzt.art,setzt.x,setzt.z)?GEIST.schlecht:GEIST.gut;if(setzt.m!==m){setzt.m=m;setzt.g.traverse(o=>{if(o.isMesh){o.material=m;o.castShadow=false}})}}
/* ---- Leiste unten: Gebäude oder, bei gewähltem Gebäude, dessen Einheiten ---- */
let leisteArt='';const fotos={};
function fotosMachen(){const s=new THREE.Scene();s.environment=sz.environment;s.environmentIntensity=.9;s.background=new THREE.Color('#2a353b');const l=new THREE.DirectionalLight('#ffe9c8',3);l.position.set(6,9,8);s.add(l);const c=new THREE.PerspectiveCamera(26,1.5,.1,200),b3=new THREE.Box3(),ku=new THREE.Sphere();ren.setPixelRatio(1);ren.setSize(216,144,false);
 const mach=(k,g)=>{s.add(g);b3.setFromObject(g);b3.min.y=Math.max(b3.min.y,0);b3.getBoundingSphere(ku);const d=ku.radius*(k==='turm'?4.6:3.7);c.position.set(ku.center.x+d*.62,ku.center.y+d*.42,ku.center.z+d*.66);c.lookAt(ku.center);ren.render(s,c);fotos[k]=flaeche.toDataURL('image/jpeg',.85);s.remove(g)};
 for(const a in BAU)mach(a,hausKopie(a,'ich').g);for(const a in PRODUKT)mach(a,modell({art:a,klasse:0,stufen:[0,0,0],seite:'ich',erf:1}).g);ren.setPixelRatio(Math.min(devicePixelRatio,1.5))}
function leisteNeu(){const b=bauWahl?.seite==='ich'&&bauWahl.fertig&&BAU[bauWahl.art].baut?bauWahl:null,k=b?b.id:'bau',L=$('leiste');if(k!==leisteArt){leisteArt=k;const l=b?BAU[b.art].baut:Object.keys(BAU).filter(a=>BAU[a].preis);L.innerHTML=l.map(a=>{const P=b?PRODUKT[a]:BAU[a];return`<button class="ware" data-ware="${a}" title="${b?'Rechtsklick bestellt ab':BAU[a].text+(BAU[a].strom>0?' Strom: +'+BAU[a].strom:' Strom: '+BAU[a].strom)}"><img alt="" src="${fotos[a]}"><i></i><em hidden></em><b>${NAME[a]}</b><small>${P.preis}</small></button>`}).join('')}
 for(const e of L.children){const a=e.dataset.ware,p=(b?PRODUKT:BAU)[a].preis;e.classList.toggle('arm',S.geld.ich<p);e.classList.toggle('an',setzt?.art===a);if(b){const n=b.schlange.filter(s=>s.art===a).length,erst=b.schlange[0]?.art===a?b.schlange[0].t:0;e.querySelector('em').hidden=!n;e.querySelector('em').textContent=n;e.querySelector('i').style.width=erst*100+'%'}}}
$('leiste').addEventListener('contextmenu',e=>e.preventDefault());
$('leiste').addEventListener('pointerdown',e=>{const a=e.target.closest('[data-ware]')?.dataset.ware;if(!a||S.ende)return;e.preventDefault();if(bauWahl&&leisteArt===bauWahl.id){if(e.button===2)abbestelle(bauWahl,a);else{const g=bestelle(bauWahl,a);if(g)hinweis(g)}}else if(e.button===0){if(S.geld.ich<BAU[a].preis)hinweis('Nicht genug Material.');else setzeBau(setzt?.art===a?null:a)}else setzeBau(null);leisteNeu()});
$('karte').addEventListener('pointerdown',e=>{const a=e.target.closest('[data-art]')?.dataset.art;if(a){waehle([...auswahl].filter(u=>u.art===a&&u.hp>0));return}if(e.target.closest('#weg')&&bauWahl&&confirm(NAME[bauWahl.art]+' wirklich abreißen?'))abreissen(bauWahl)});
function hausTafel(k,b){const B=BAU[b.art],st=strom(b.seite),eigen=b.seite==='ich';k.innerHTML=`<h2>${B.name}<span>${eigen?'':'Gegner'}</span></h2><i class="leben"><u style="width:${b.hp/b.max*100}%"></u></i><p class="leise">${b.fertig?`Zustand ${Math.ceil(b.hp)} von ${b.max}, Strom: ${B.strom>0?'+':''}${B.strom}`:'Im Bau: '+Math.floor(b.bau*100)+' %'}</p>`+(eigen?`<p>${!b.fertig?B.text:!st.ok&&(B.baut||b.art==='turm'||b.art==='werkstatt')?(b.art==='turm'?'Ohne genug Strom schießt der Turm nicht.':'Zu wenig Strom: Alles dauert mehr als doppelt so lang.'):b.schlange.length?'In Arbeit: '+NAME[b.schlange[0].art]+', '+Math.floor(b.schlange[0].t*100)+' %':B.baut?(b.art==='lager'?'Unten kannst du weitere Lastwagen bestellen.':'Unten Einheiten bestellen. Rechtsklick auf den Boden setzt den Sammelpunkt.'):B.text}</p>${b.art!=='zentrale'?'<p><button id="weg">Abreißen</button></p>':''}`:'')}

/* ================= Ablauf ================= */

let stufe='mittel';try{stufe=localStorage['echtzeit-stufe']||stufe}catch{}if(!STUFEN[stufe])stufe='mittel';
/* Vor jeder Schlacht: Gegner wählen */
function startZeigen(){setzePause(true);document.querySelectorAll('[data-stufe]').forEach(b=>b.classList.toggle('stark',b.dataset.stufe===stufe));if(!$('dlgStart').open)$('dlgStart').showModal()}
$('dlgStart').addEventListener('click',e=>{const s=e.target.closest('[data-stufe]')?.dataset.stufe;if(!s)return;stufe=s;try{localStorage['echtzeit-stufe']=s}catch{}$('dlgStart').close();neu()});
$('dlgStart').addEventListener('close',()=>{if(pause&&!S.ende)setzePause(false)});
function neu(){for(const u of[...bilder.keys()])bildWeg(u);wracks.splice(0).forEach(w=>sz.remove(w.g));verzoegert.length=0;texte.splice(0).forEach(t=>t.e.remove());auswahl.clear();for(const n in gruppen)delete gruppen[n];bauWahl=null;setzeBau(null);land.frisch();quellenWeg();neueSchlacht(stufe);S.quellen.forEach(neueQuelle);Object.assign(blick,{x:-88,z:2,zd:84,w:0});leisteArt='';alarm=-99;setzePause(false);karteNeu=true}
function masse(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();ofk=Math.min(2,devicePixelRatio);ol.width=w*ofk;ol.height=h*ofk;ol.style.width=w+'px';ol.style.height=h+'px';fx.hoeheBild(h*ren.getPixelRatio())}
new ResizeObserver(masse).observe(box);
const uhr=new THREE.Clock(),lahm={n:0,t:0,stufe:0};let anzeige=0,echtZeit=0;
function lenken(dt){const v=blick.d*.85*dt,r=16;let a=0,b=0;if(tasten.has('ArrowLeft'))a--;if(tasten.has('ArrowRight'))a++;if(tasten.has('ArrowUp'))b--;if(tasten.has('ArrowDown'))b++;if(tasten.has('KeyQ'))blick.w-=1.5*dt;if(tasten.has('KeyE'))blick.w+=1.5*dt;
 if(maus.da&&!unten&&!document.querySelector('dialog[open]')){if(maus.x<r)a--;else if(maus.x>innerWidth-r)a++;if(maus.y<5)b--;else if(maus.y>innerHeight-r)b++}if(a||b)schiebe(a*v,b*v);blick.d+=(blick.zd-blick.d)*Math.min(1,dt*9)}
function bild(dt,sicht=true){
 for(let i=verzoegert.length-1;i>=0;i--){const v=verzoegert[i];v.t-=dt;if(v.t<=0){verzoegert.splice(i,1);v.f()}}
 for(const u of S.einheiten){const b=bilder.get(u);if(b)stelle(u,b,dt)}for(const b of S.bauten)hausBild(b,bilder.get(b),dt);truemmerBild(dt);
 for(const g of S.geschosse){const t=Math.min(1,g.t/g.dauer),x0=g.mx??g.sx,z0=g.mz??g.sz,y0=g.my??1.5,y1=hoehe(g.tx,g.tz)+(g.bogen?0:g.hoch),ax=g.x??x0,ay=g.y??y0,az=g.z??z0;g.x=x0+(g.tx-x0)*t;g.z=z0+(g.tz-z0)*t;g.y=y0+(y1-y0)*t+4*g.bogen*t*(1-t);g.dx=g.x-ax||g.tx-x0;g.dy=g.x===ax?.001:g.y-ay;g.dz=g.z-az;const kl=g.art==='infanterie'||g.art==='aufklaerer';g.lang=g.bogen?.9:kl?1.1:1.9;g.dick=kl?.6:g.bogen?2.6:1.6}
 for(let i=wracks.length-1;i>=0;i--){const w=wracks[i];w.t+=dt;if(w.t<16&&(w.r-=dt)<0){w.r=.13+w.t*.02;fx.wolke(w.x+zr(),w.y+1.3,w.z+zr(),.8,2.6,zr(),'#24211e',1.7,2.4,.55);if(w.t<9)fx.wolke(w.x+zr()*1.6,w.y+1,w.z+zr()*1.6,.2,1.8,0,'#ee8a30',1,.45,.8)}if(w.t>50){w.g.position.y=w.y-(w.t-50)*.35;if(w.t>58){sz.remove(w.g);wracks.splice(i,1)}}}
 fx.bild(dt,S.geschosse)}
ren.setAnimationLoop(()=>{const echt=Math.min(.4,uhr.getDelta()),dt=Math.min(.1,echt);echtZeit+=echt;lenken(Math.min(.05,echt));kamera();land.uhr(echtZeit);const still=pause||document.querySelector('dialog[open]');
 if(!still){const n=Math.ceil(dt/.034);for(let i=0;i<n;i++)schritt(dt/n);bild(dt)}else for(const u of S.einheiten){const b=bilder.get(u);if(b)stelle(u,b,0)}
 for(let i=zeiger.length-1;i>=0;i--)if((zeiger[i].t+=echt*1.8)>=1)zeiger.splice(i,1);
 for(let i=texte.length-1;i>=0;i--){const t=texte[i];t.t+=echt;if(t.t>2.6){t.e.remove();texte.splice(i,1);continue}if(t.u.hp>0){t.x=t.u.x;t.z=t.u.z}const[x,y]=aufSchirm(t.x,hoehe(t.x,t.z)+4.4,t.z);t.e.style.transform=`translate(${x}px,${y-14-t.hoch-t.t*12}px) translate(-50%,-100%)`;t.e.style.opacity=Math.min(1,(2.6-t.t)*2)}
 balken();if((anzeige-=echt)<0||karteNeu){if(anzeige<0){anzeige=.2;miniMalen();leisteNeu();const st=strom('ich');$('geld').textContent=Math.floor(S.geld.ich);$('strom').textContent=st.weg+' von '+st.da;$('strom').parentNode.classList.toggle('knapp',!st.ok);$('zeit').textContent=zeitText();$('truppen').textContent=S.einheiten.filter(u=>u.seite==='ich').length+' von '+MAXE}if(karteNeu||auswahl.size===1||!$('karte').matches(':hover'))tafel();karteNeu=false}
 ren.render(sz,cam);
 /* Auf langsamen Geräten Auflösung und Schatten schrittweise verringern */
 if(!document.hidden){lahm.n++;lahm.t+=echt;if(lahm.n===70){if(lahm.t/70>.042&&lahm.stufe<3){lahm.stufe++;ren.setPixelRatio([0,1,1,.75][lahm.stufe]);if(lahm.stufe>1)ren.shadowMap.autoUpdate=false;masse()}lahm.n=lahm.t=0}if(lahm.stufe>1&&lahm.n%3===0)ren.shadowMap.needsUpdate=true}});
/* alle Panzerstufen vorab bauen, damit es mitten in der Schlacht nicht ruckelt */
for(const seite of['ich','feind'])for(let i=0;i<5;i++)panzerModell({klasse:i,seite});for(const seite of['ich','feind'])for(const a in TRUPPE)vorlage(a,[0,0,0],seite);
fotosMachen();masse();neu();
startZeigen();
/* Nur zum Testen */
window.T={bilder,vorlage,vorlagen,umbau,schickeWerkstatt,schickeFlicken,S,ART,STUFEN,BAU,blick,cam,ren,sz,fx,auswahl,waehle,befehl,schritt,bild,suche,neu,neueEinheit,lahm,aufSchirm,setzePause,wracks,strom,baue,bestelle,hindernis,setzeBau,hausWahl:b=>{waehle([]);bauWahl=b}};
