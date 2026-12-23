import * as THREE from 'three';
import {MapControls} from 'three/addons/controls/MapControls.js';
import {neueLandschaft,himmel,ort,HR,DX,DZ,ZEILEN,BREIT,MQ,MR,RX,RZ} from './landschaft.js';
import {EINHEIT,rangErf,saatSetzen,zz,leinwand,M,feldEinheit} from './einheiten.js';
import {neuesDepot,TAT,RAENGE,TEILE,PREIS,MAX_TRUPP,PUNKTE_NOETIG,summe,halbiert,neuerStand,wandle,befKosten,abzeichen,nameVon,zahl} from './depot.js';
const $=id=>document.getElementById(id);

/* ================= Regeln ================= */
const breite=r=>r&1?BREIT-1:BREIT,HALTEN=5;
/* Die Karte ist um den Mittelpunkt gedreht gleich, damit beide Seiten dieselben Chancen haben */
const STAEDTE=[{q:8,r:2,name:'Nordstadt'},{q:10,r:6,name:'Mittelstadt'},{q:12,r:10,name:'Südstadt'}],gegenueber=(q,r)=>[breite(r)-1-q,ZEILEN-1-r];
const stadtBei=p=>S.staedte.find(s=>s.q===p.q&&s.r===p.r),hat=seite=>S.staedte.filter(s=>s.besitzer===seite).length,mehrheit=()=>hat('ich')>1?'ich':hat('feind')>1?'feind':null;
const drin=(q,r)=>r>=0&&r<ZEILEN&&q>=0&&q<breite(r),key=(q,r)=>q+','+r;
const nachbarn=(q,r)=>{const u=r&1;return[[q+1,r],[q-1,r],[q-1+u,r-1],[q+u,r-1],[q-1+u,r+1],[q+u,r+1]].filter(n=>drin(...n))};
const abstand=(a,b)=>{const x=(a.q-(a.r-(a.r&1))/2)-(b.q-(b.r-(b.r&1))/2),z=a.r-b.r;return(Math.abs(x)+Math.abs(z)+Math.abs(x+z))/2};
const GELAENDE={wiese:{name:'Wiese',kosten:1},acker:{name:'Acker',kosten:1},wald:{name:'Wald',kosten:2},stadt:{name:'Stadt',kosten:1}};
const VORTEIL={panzer:{panzer:1,infanterie:1.3,panzerjaeger:1.1,artillerie:1.4,aufklaerer:1.3},infanterie:{panzer:.7,infanterie:1,panzerjaeger:1.5,artillerie:1.5,aufklaerer:.9},
 panzerjaeger:{panzer:1.6,infanterie:.5,panzerjaeger:1,artillerie:.7,aufklaerer:1.4},artillerie:{panzer:.8,infanterie:1.5,panzerjaeger:1.3,artillerie:1.2,aufklaerer:.8},aufklaerer:{panzer:.6,infanterie:.9,panzerjaeger:.9,artillerie:1.7,aufklaerer:1}};
/* Luft: nur Flak und Jagdflugzeuge greifen Flieger an; die kleinen Werte der anderen gelten nur für Gegenwehr */
const LUFTWERTE={jaeger:{panzer:.25,infanterie:.5,panzerjaeger:.5,artillerie:.65,aufklaerer:.6,flak:.35,jaeger:1,bomber:1.6},bomber:{panzer:1.05,infanterie:.85,panzerjaeger:1.15,artillerie:1.3,aufklaerer:1,flak:.55,jaeger:.35,bomber:.3},
 flak:{panzer:.4,infanterie:.65,panzerjaeger:.5,artillerie:.5,aufklaerer:.8,flak:.6,jaeger:1.4,bomber:1.7}};
const GEGENLUFT={panzer:.12,infanterie:.3,panzerjaeger:.08,artillerie:.05,aufklaerer:.3},GEGENFLAK={panzer:1.4,infanterie:1.3,panzerjaeger:1.1,artillerie:1.4,aufklaerer:1.6};
for(const a in GEGENLUFT)Object.assign(VORTEIL[a],{jaeger:GEGENLUFT[a],bomber:GEGENLUFT[a],flak:GEGENFLAK[a]});Object.assign(VORTEIL,LUFTWERTE);
const HOCH=4.6,luft=u=>!!EINHEIT[u.art].luft,hoehe=u=>luft(u)?HOCH:0,greiftLuft=u=>u.art==='flak'||u.art==='jaeger';
const BEUTE={flak:[0,'Geschützteile'],jaeger:[2,'Motorteile'],bomber:[2,'Motorteile'],artillerie:[0,'Geschützteile'],panzerjaeger:[0,'Geschützteile'],panzer:[1,'Stahlplatten'],infanterie:[1,'Stahlplatten'],aufklaerer:[2,'Motorteile']};
let S=null; // Spielstand
const WERTE={};for(const a in EINHEIT)WERTE[a]=EINHEIT[a].zweige.map(z=>[0,1,2,3,4,5].map(s=>+z.wert(s).match(/\d+/)[0]));
const wert=(u,i)=>WERTE[u.art][i][u.stufen[i]];
const rang=u=>rangErf(u.erf);
/* Jede Erfahrungsstufe: 4 % mehr Angriff und Schutz */
const kraft=(u,i)=>wert(u,i)*(i<2?1+.04*(u.erf-1):1);
const land=p=>S.karte.get(key(p.q,p.r));
const auf=(q,r)=>S.einheiten.find(u=>u.q===q&&u.r===r);
const deckung=p=>['wald','stadt'].includes(land(p));
function schaden(st,a,pa,b,pb){let v=VORTEIL[a.art][b.art];if(a.art==='infanterie'&&b.art==='panzer'){if(a.stufen[0]>1)v=1.1;if(deckung(pa)||deckung(pb))v*=1.6}
 if(a.art==='panzer'&&b.art==='infanterie'&&deckung(pb))v=.65;
 if(a.art==='artillerie'&&abstand(pa,pb)<2)v*=.5;
 let d=kraft(b,1);if(deckung(pb)&&!luft(b)){let s=b.art==='infanterie'?(land(pb)==='stadt'?4:3):1;if(a.art==='artillerie')s/=2;d+=s}
 const A=kraft(a,0)*v;return st*.72*A/(A+d)}
const reichweite=(u,z)=>u.art==='artillerie'?[2,3]:u.art==='flak'&&luft(z)?[1,2]:[1,1];
const erreicht=(u,p,z)=>{if(luft(z)&&!greiftLuft(u))return false;const d=abstand(p,z),w=reichweite(u,z);return d>=w[0]&&d<=w[1]};
/* Artillerie schützt Nachbarn vor Angriffen am Boden, Flak vor Angriffen aus der Luft */
const schuetzer=(a,b)=>{if(a.art==='artillerie'||!luft(a)&&luft(b))return null;const wer=luft(a)?'flak':'artillerie';return S.einheiten.find(u=>u!==b&&u.seite===b.seite&&u.art===wer&&abstand(u,b)===1)};
function kampfRechnen(a,p,b,wurf=()=>1){const R=x=>wurf===fest?x:Math.max(0,Math.round(x)),s=schuetzer(a,b);
 const v0=s?Math.min(a.st,R(schaden(s.st,s,{q:b.q,r:b.r},a,p)*.5*wurf())):0,sa=a.st-v0;
 const d=sa>0?Math.min(b.st,R(schaden(sa,a,p,b,b)*wurf())):0,sb=b.st-d;
 const c=abstand(p,b)<2&&sa>0&&sb>.4?Math.min(sa,R(schaden(sb,b,b,a,p)*.75*wurf())):0;return{schuetzer:s,v0,d,c}}
const fest=()=>1,zufall=()=>.8+Math.random()*.4;
/* Nachbarfelder einmal ausrechnen, Belegung einmal je Suche */
const NB=new Map();for(let r=0;r<ZEILEN;r++)for(let q=0;q<breite(r);q++)NB.set(key(q,r),nachbarn(q,r).map(([a,b])=>[a,b,key(a,b)]));
/* Flieger überfliegen alles, dürfen aber nicht auf besetzten Feldern oder Städten enden */
function flugFelder(u){const f=new Map(),max=wert(u,2),wer=new Set(S.einheiten.filter(e=>e!==u).map(e=>key(e.q,e.r)));for(const k of S.karte.keys()){const[q,r]=k.split(',').map(Number),d=abstand(u,{q,r});if(d===0||d<=max&&!wer.has(k)&&S.karte.get(k)!=='stadt')f.set(k,{q,r,k:d,vor:null})}return f}
function felder(u){if(luft(u))return flugFelder(u);const wer=new Map(S.einheiten.map(e=>[key(e.q,e.r),e])),f=new Map([[key(u.q,u.r),{q:u.q,r:u.r,k:0,vor:null}]]);const max=wert(u,2),offen=[f.get(key(u.q,u.r))];
 const gegnernah=k=>NB.get(k).some(n=>{const e=wer.get(n[2]);return e&&e.seite!==u.seite&&!luft(e)});
 while(offen.length){offen.sort((a,b)=>a.k-b.k);const n=offen.shift();const nk=key(n.q,n.r);if(f.get(nk)!==n||n.k>0&&gegnernah(nk))continue;
  for(const[q,r,fk]of NB.get(nk)){const e=wer.get(fk);if(e&&e.seite!==u.seite&&!luft(e))continue;const k=n.k+GELAENDE[S.karte.get(fk)].kosten;if(k>max&&!(n.k===0))continue;const alt=f.get(fk);if(!alt||k<alt.k){const x={q,r,k,vor:n};f.set(fk,x);offen.push(x)}}}
 for(const[k,n]of f){const e=wer.get(k);if(e&&e!==u)f.delete(k)}return f}
const ziele=(u,p=u)=>S.einheiten.filter(e=>e.seite!==u.seite&&erreicht(u,p,e));
const darfZiehen=u=>!u.gezogen&&(!u.angriffe||u.art==='panzer'||u.art==='aufklaerer');

/* ================= Aufstellung ================= */
const VORN=[[4,6],[3,5],[3,7],[4,3],[4,9],[4,4],[4,8],[3,4],[3,8],[2,6],[4,5],[4,7]],HINTEN=[[2,5],[2,7],[2,4],[2,8],[1,6],[1,5],[1,7],[2,3],[2,9],[1,4],[1,8],[0,6]];
const FEINDE=['infanterie','panzer','panzerjaeger','artillerie','aufklaerer','infanterie','bomber','flak','panzer','jaeger','infanterie','artillerie'];
const PRESTIGE={sieg:100,gegner:10,stadt:5,trost:40,trostGegner:5};
/* Mit ?test in der Adresse läuft alles in einem eigenen Spielstand */
const SPEICHER=new URLSearchParams(location.search).has('test')?'hexpanzer-test':'hexpanzer';
const laden=()=>{try{return wandle(JSON.parse(localStorage[SPEICHER]))}catch{return null}};
const sichern=o=>{if(schnell)return;try{localStorage[SPEICHER]=JSON.stringify(o)}catch{}};
const WACHSTUM={zahl:.35,stufen:.3,erf:.18},gegnerPlan=nr=>({zahl:Math.min(12,5+Math.floor((nr-1)*WACHSTUM.zahl)),stufen:Math.min(15,Math.round((nr-1)*WACHSTUM.stufen)),erf:Math.min(10,1+Math.floor((nr-1)*WACHSTUM.erf))});
function neuesGefecht(st){S={nr:st.nr,einheiten:[],karte:new Map(),runde:1,staedte:STAEDTE.map(s=>({...s,besitzer:null})),vorn:null,gehalten:0,stadtRunden:0,verloren:0,siege:0,vorbei:false,beute:[0,0,0]};
 saatSetzen(1234+st.nr*777);for(let i=0;i<5;i++)zz();
 /* Wald wächst in Gruppen: neben Wald ist neuer Wald wahrscheinlicher */
 for(let r=0;r<ZEILEN;r++)for(let q=0;q<breite(r);q++){if(S.karte.has(key(q,r)))continue;const waldNah=nachbarn(q,r).filter(n=>S.karte.get(key(...n))==='wald').length,z=zz(),w=waldNah>3?.2:waldNah?.38:.17,nah=Math.min(...STAEDTE.map(s=>abstand({q,r},s)));
  let a=z<w?'wald':z<w+.24?'acker':'wiese';if(a==='wald'&&(q<5&&r>2&&r<10&&zz()>.3||nah===1&&zz()>.5))a='wiese';S.karte.set(key(q,r),a);S.karte.set(key(...gegenueber(q,r)),a)}
 STAEDTE.forEach(s=>S.karte.set(key(s.q,s.r),'stadt'));
 const dazu=(seite,t)=>{const platz=(q,r)=>seite==='ich'?[q,r]:gegenueber(q,r),[q,r]=(['artillerie','flak','jaeger','bomber'].includes(t.art)?[...HINTEN,...VORN]:[...VORN,...HINTEN]).map(p=>platz(...p)).find(p=>!auf(...p));
  S.einheiten.push({id:t.id,nr:t.nr,seite,art:t.art,q,r,stufen:[...t.stufen],erf:t.erf,st:10,gezogen:false,geschossen:false,angriffe:0,siege:0,punkte:0})};
 st.trupp.forEach(t=>dazu('ich',t));
 const g=gegnerPlan(st.nr);FEINDE.slice(0,g.zahl).forEach(art=>{const s=[0,0,0];for(let i=0;i<g.stufen;i++){const frei=[0,1,2].filter(j=>s[j]<5);s[frei[Math.floor(zz()*frei.length)]]++}dazu('feind',{art,stufen:s,erf:g.erf,nr:1})})}
const prestigeBisher=()=>S.siege*PRESTIGE.gegner+S.stadtRunden*PRESTIGE.stadt;

/* ================= Bild ================= */
const box=$('buehne'),ren=new THREE.WebGLRenderer({antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,1.75));ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.05;box.prepend(ren.domElement);
const sz=new THREE.Scene();sz.fog=new THREE.Fog('#b9c0b8',120,420);himmel(ren,sz);sz.environmentIntensity=.75;
const cam=new THREE.PerspectiveCamera(32,1,1,800),ctl=new MapControls(cam,ren.domElement);ctl.enableDamping=true;ctl.dampingFactor=.12;ctl.maxPolarAngle=1.25;ctl.minDistance=14;ctl.maxDistance=250;
const sonne=new THREE.DirectionalLight('#ffe9c8',3.1);sonne.position.set(-55,62,38);sonne.castShadow=true;sonne.shadow.mapSize.set(4096,4096);sonne.shadow.bias=-.0004;sonne.shadow.normalBias=.05;sonne.shadow.radius=2.5;Object.assign(sonne.shadow.camera,{near:1,far:330});sz.add(sonne,sonne.target);
/* Schatten nur dort rechnen, wo die Kamera hinsieht; Schritte in ganzen Schattenpunkten, damit nichts flimmert */
const SR=new THREE.Vector3(-55,62,38).normalize(),SA=new THREE.Vector3(0,1,0).cross(SR).normalize(),SB2=SR.clone().cross(SA);let schattenGroesse=0;
function schattenFolgen(){const d=cam.position.distanceTo(ctl.target),h=d<45?34:d<85?58:d<150?92:124,p=2*h/4096,t=ctl.target,a=Math.round(t.dot(SA)/p)*p,b=Math.round(t.dot(SB2)/p)*p;
 sonne.target.position.copy(SA).multiplyScalar(a).addScaledVector(SB2,b);sonne.position.copy(sonne.target.position).addScaledVector(SR,150);if(h!==schattenGroesse){schattenGroesse=h;Object.assign(sonne.shadow.camera,{left:-h,right:h,top:h*.85,bottom:-h*.85});sonne.shadow.camera.updateProjectionMatrix()}
 sz.fog.near=120+Math.max(0,d-140);sz.fog.far=sz.fog.near+300}

saatSetzen(99);const LS=neueLandschaft(sz);
let brett=null,fahnen=new Map();const FAHNE={ich:M('#8f3424',.9,0),feind:M('#36537f',.9,0),null:M('#bdb7a4',.9,0)};Object.values(FAHNE).forEach(m=>m.side=THREE.DoubleSide);
function baueBrett(){brett=true;fahnen=LS.baue(S.karte,S.nr,FAHNE)}
const mat=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,toneMapped:false});
const ringGeo=new THREE.RingGeometry(3.08,3.2,64);ringGeo.rotateX(-Math.PI/2);const RING={ich:mat('#c9442c',.6),feind:mat('#5a8acb',.65),fertig:mat('#6a3a2e',.3)};
const RINGL=Object.fromEntries(Object.entries(RING).map(([k,m])=>{const c=m.clone();c.depthTest=false;return[k,c]})),stabGeo=new THREE.CylinderGeometry(.035,.035,HOCH-.4,6).translate(0,(HOCH-.4)/2+.2,0),STAB=mat('#f3efdc',.4);
const winkel=(a,b)=>Math.atan2(-(b.z-a.z),b.x-a.x);
function stelleAuf(u){const g=new THREE.Group();g.position.copy(ort(u.q,u.r));g.rotation.y=u.seite==='ich'?0:Math.PI;u.bild=g;g.userData.ring=new THREE.Mesh(ringGeo,RING[u.seite]);g.userData.ring.position.y=.2;g.add(g.userData.ring);if(luft(u))g.add(new THREE.Mesh(stabGeo,STAB));sz.add(g);u.marke=document.createElement('div');u.marke.className='marke '+u.seite;box.append(u.marke);modell(u);beschrifte(u)}
function modell(u){if(schnell&&u.modell)return;const g=u.bild;if(u.modell){g.remove(u.modell);u.modell.traverse(o=>o.geometry?.dispose())}u.modell=schnell?new THREE.Group():feldEinheit(u.art,u.stufen,u.seite==='feind',u.erf);u.modell.scale.setScalar(.92);u.modell.position.y=hoehe(u);const fw=u.modell.userData.fahrwerk;if(fw)fw.visible=false;g.add(u.modell)}
function beschrifte(u){u.marke.innerHTML=Math.max(0,u.st)+' '+abzeichen(u.erf);u.marke.classList.toggle('gold',u.erf>9);const f=u.seite==='ich'&&!hatWas(u);u.marke.classList.toggle('fertig',f);u.bild.userData.ring.material=(luft(u)?RINGL:RING)[f?'fertig':u.seite]}
const hatWas=u=>darfZiehen(u)||(!u.geschossen&&ziele(u).length>0);
function weg(u){sz.remove(u.bild);u.modell.traverse(o=>o.geometry?.dispose());u.marke.remove()}

/* ---- Animation, Rauch, Ton ---- */
let schnell=false;const laeufer=[],wolken=[];
const animiere=(ms,f)=>schnell?(f(1),Promise.resolve()):new Promise(ok=>laeufer.push({t:0,ms,f,ok}));
const warte=ms=>animiere(ms,()=>{});
const rauchTex=leinwand(64,g=>{const v=g.createRadialGradient(32,32,2,32,32,31);v.addColorStop(0,'rgba(255,255,255,.9)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,64,64)});
function wolke(pos,v,farbe,gr,dauer,a=.6){if(schnell)return;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:rauchTex,color:farbe,transparent:true,depthWrite:false,opacity:a}));s.position.copy(pos);s.scale.setScalar(gr);sz.add(s);wolken.push({s,v,gr,dauer,t:0,a})}
const zr=()=>Math.random()-.5;
function knallwolke(p,st){wolke(p,new THREE.Vector3(),'#ffd36b',2.6*st,.18,1);for(let i=0;i<10;i++)wolke(p,new THREE.Vector3(zr()*4,Math.random()*3,zr()*4),i%3?'#6d655a':'#e08a35',.9*st,.9+Math.random(),.7)}
let ton=true,ak=null;function krach(laut=.5,tief=500,dauer=.5){if(!ton||schnell)return;try{ak??=new AudioContext();const n=ak.sampleRate*dauer,b=ak.createBuffer(1,n,ak.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);const s=ak.createBufferSource(),f=ak.createBiquadFilter(),g=ak.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=tief;g.gain.value=laut;s.connect(f).connect(g).connect(ak.destination);s.start()}catch{}}
function schweb(pos,text,art=''){if(schnell)return;const v=pos.clone().setY(3).project(cam),e=document.createElement('div');e.className='schweb '+art;e.textContent=text;e.style.left=(v.x+1)/2*box.clientWidth+'px';e.style.top=(1-v.y)/2*box.clientHeight+'px';box.append(e);setTimeout(()=>e.remove(),2300)}
async function drehe(u,ziel){const g=u.bild,a=g.rotation.y;let d=(winkel(g.position,ziel)-a)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;if(Math.abs(d)<.02)return;await animiere(120+Math.abs(d)*90,t=>g.rotation.y=a+d*t)}
async function schaue(p){if(schnell)return;const v=p.clone().project(cam);if(Math.abs(v.x)<.94&&v.y<.92&&v.y>-.75)return;const d=p.clone().sub(ctl.target).setY(0).multiplyScalar(Math.max(0,1-.6/Math.max(Math.abs(v.x),Math.abs(v.y)))),a=ctl.target.clone(),c=cam.position.clone();await animiere(350,t=>{ctl.target.copy(a).addScaledVector(d,t);cam.position.copy(c).addScaledVector(d,t)})}
async function feuere(u){if(schnell)return;const m=u.modell.userData,R=m.rohr,st=m.knall||1+u.stufen[0]*.4;const eins=(o,x)=>{o.updateWorldMatrix(true,false);const p=o.localToWorld(new THREE.Vector3(x+.15,0,0)),v=new THREE.Vector3(1,0,0).transformDirection(o.matrixWorld);wolke(p,v.clone().multiplyScalar(2),'#ffd36b',1.3*st,.16,1);for(let i=0;i<(st<.7?2:6);i++)wolke(p,v.clone().multiplyScalar(1+i*.7).add(new THREE.Vector3(zr(),Math.random()*.6,zr())),'#d8d2c2',.6*st,1+Math.random(),.6)};
 if(m.muend){for(let n=0;n<3;n++){m.muend.forEach(e=>eins(e.obj,e.x));krach(.25,1800,.12);await warte(110)}}
 else{eins(R,R.userData.ende);krach(.35+.12*u.stufen[0],420,.6);const x=R.userData.x;await animiere(260,t=>R.position.x=x-Math.sin(Math.min(1,t*1.3)*Math.PI)*.35);R.position.x=x}}

/* ================= Aktionen ================= */
/* Flug in einem Bogen: Drehen, geradeaus, leichte Schräglage */
async function fliege(u,f){u.gezogen=true;u.q=f.q;u.r=f.r;const a=u.bild.position.clone(),b=ort(f.q,f.r);await schaue(b);await drehe(u,b);await animiere(380+a.distanceTo(b)*15,t=>{const s=t*t*(3-2*t);u.bild.position.lerpVectors(a,b,s);u.modell.rotation.z=.12*Math.cos(t*Math.PI);u.modell.rotation.x=.12*Math.sin(t*6.283)});u.modell.rotation.set(0,0,0);u.bild.position.copy(b)}
/* Angriff im Flug: Schleife über das Ziel; Jäger schießen im Anflug, Bomber werfen über dem Ziel ab */
async function anflug(u,ziel){if(schnell)return;const g=u.bild,a=g.position.clone(),v=ziel.bild.position.clone().sub(a).setY(0),D=v.length()*(u.art==='bomber'?1:.72);v.normalize();const s=new THREE.Vector3(-v.z,0,v.x),w0=g.rotation.y,P=2*Math.PI;let los=null;
 const dreh=(x,y,k)=>{let d=(y-x)%P;if(d>Math.PI)d-=P;if(d<-Math.PI)d+=P;return x+d*k};
 await animiere(u.art==='bomber'?2100:1700,t=>{const h=D*(1-Math.cos(P*t))/2,q=2.6*Math.sin(P*t),dh=D*Math.PI*Math.sin(P*t),dq=2.6*P*Math.cos(P*t);g.position.copy(a).addScaledVector(v,h).addScaledVector(s,q);
  const w=Math.atan2(-(v.z*dh+s.z*dq),v.x*dh+s.x*dq),k=Math.min(1,t/.16,(1-t)/.16);g.rotation.y=dreh(w0,w,k*k*(3-2*k));u.modell.rotation.x=.55*Math.sin(Math.PI*t)*(k);if(!los&&t>(u.art==='bomber'?.4:.2))los=u.art==='bomber'?bomben(u,ziel):feuere(u)});
 await los;u.modell.rotation.set(0,0,0);g.position.copy(a);g.rotation.y=w0}
const bombenGeo=new THREE.CapsuleGeometry(.14,.6,4,10).rotateZ(Math.PI/2),BOMBE=M('#33382c',.8,.2);
async function bomben(u,ziel){const n=3+Math.min(4,u.stufen[0]),l=[];for(let i=0;i<n;i++){l.push((async()=>{const m=new THREE.Mesh(bombenGeo,BOMBE),von=u.bild.position.clone().setY(u.bild.position.y+HOCH-1),nach=ziel.bild.position.clone().add(new THREE.Vector3(zr()*4,.3,zr()*4));m.castShadow=true;sz.add(m);await animiere(430,t=>{m.position.lerpVectors(von,nach,t);m.position.y=von.y+(nach.y-von.y)*t*t;m.rotation.z=-1.3*t});sz.remove(m);knallwolke(nach,.75);krach(.35,260,.7)})());await warte(95)}await Promise.all(l)}
async function ziehe(u,f){if(luft(u)){await fliege(u,f);beschrifte(u);return}const weg=[];for(let n=f;n;n=n.vor)weg.unshift(n);u.gezogen=true;u.q=f.q;u.r=f.r;await schaue(ort(f.q,f.r));
 for(let i=1;i<weg.length;i++){const a=ort(weg[i-1].q,weg[i-1].r),b=ort(weg[i].q,weg[i].r);await drehe(u,b);const st=u.modell.userData.still;let puff=0;await animiere(u.art==='infanterie'&&!u.stufen[2]?340:230,t=>{u.bild.position.lerpVectors(a,b,t);if(!st&&t-puff>.3){puff=t;wolke(u.bild.position.clone().setY(.4),new THREE.Vector3(zr(),.5,zr()),'#b3a47c',.9,.8,.35)}})}
 u.bild.position.copy(ort(u.q,u.r));const st=!luft(u)&&stadtBei(u);if(st&&st.besitzer!==u.seite){st.besitzer=u.seite;const f=fahnen.get(key(st.q,st.r));if(f)f.material=FAHNE[u.seite];schweb(u.bild.position,st.name+(u.seite==='ich'?' eingenommen':' gehört dem Gegner'))}
 beschrifte(u);kopf()}
async function treffer(u,n,von){u.st-=n;if(von)von.punkte+=n;const p=u.bild.position.clone().setY(1.2+hoehe(u));if(n){knallwolke(p,.6+n*.09);krach(.3,300,.4)}schweb(u.bild.position,n?'−'+n:'0','zahl');beschrifte(u);await warte(380)}
async function gefallen(u,sieger){S.einheiten.splice(S.einheiten.indexOf(u),1);if(u.seite==='ich')S.verloren++;else{S.siege++;kopf()}krach(.8,220,1.1);if(luft(u)&&!schnell){u.faellt=true;const dr=Math.random()<.5?1:-1;let rauch=0;await animiere(900,t=>{u.modell.position.y=HOCH*(1-t*t);u.modell.rotation.z=-.7*t;u.modell.rotation.x=dr*t*2.2;if(t-rauch>.07){rauch=t;wolke(u.bild.position.clone().setY(u.modell.position.y+.6),new THREE.Vector3(0,.6,0),'#4a4540',1.2,1.3,.7)}});krach(.8,200,1.1)}const p=u.bild.position.clone().setY(1);for(let i=0;i<3;i++)knallwolke(p.clone().add(new THREE.Vector3(zr()*3,i*.5,zr()*3)),1.5);
 await animiere(500,t=>{u.bild.scale.setScalar(1-t*.9);u.bild.position.y-=t*.03});weg(u);
 if(!sieger||sieger.st<=0)return;sieger.siege++;const[z,name]=BEUTE[u.art];sieger.st=Math.min(10,sieger.st+2);const dein=sieger.seite==='ich',pre=dein?', +'+PRESTIGE.gegner+' Prestige':'';
 if(sieger.stufen[z]<5){sieger.stufen[z]++;modell(sieger);schweb(sieger.bild.position,name+' erbeutet: '+EINHEIT[sieger.art].zweige[z].name+' '+sieger.stufen[z]+pre,'beute');for(let i=0;i<14;i++)wolke(sieger.bild.position.clone().add(new THREE.Vector3(Math.cos(i*.449)*3,.3,Math.sin(i*.449)*3)),new THREE.Vector3(0,2.2,0),'#ffd75e',.8,1.1,.8)}
 else if(dein){S.beute[z]++;schweb(sieger.bild.position,name+' kommen ins Lager'+pre,'beute')}
 beschrifte(sieger);await animiere(420,t=>sieger.modell.scale.setScalar(.92*(1+.18*Math.sin(t*Math.PI))));sieger.modell.scale.setScalar(.92);await warte(500)}
async function greifeAn(a,b){a.angriffe++;a.geschossen=a.angriffe>=(a.erf>9?2:1);await schaue(ort(b.q,b.r));const e=kampfRechnen(a,a,b,zufall);
 if(e.schuetzer){schweb(e.schuetzer.bild.position,EINHEIT[e.schuetzer.art].name+' schützt');await drehe(e.schuetzer,a.bild.position);await feuere(e.schuetzer);await treffer(a,e.v0,e.schuetzer);if(a.st<=0){await gefallen(a,e.schuetzer);return}}
 await drehe(a,b.bild.position);await(luft(a)?anflug(a,b):feuere(a));await warte(120);await treffer(b,e.d,a);if(b.st<=0){await gefallen(b,a);return}
 if(abstand(a,b)<2){await drehe(b,a.bild.position);await feuere(b);await warte(120);await treffer(a,e.c,b);if(a.st<=0)await gefallen(a,b)}}

/* ---- Computer ---- */
/* Jede Einheit bekommt eine Stadt als Ziel; volle Ziele und sichere eigene Städte sind weniger wert */
function stadtZiele(seite){const m=new Map(),zahl=new Map(),gegner=S.einheiten.filter(e=>e.seite!==seite);
 const l=S.einheiten.filter(u=>u.seite===seite&&!luft(u)&&u.art!=='artillerie'&&u.art!=='flak').map(u=>({u,d:Math.min(...S.staedte.map(s=>abstand(u,s)))})).sort((a,b)=>a.d-b.d);
 for(const{u}of l){let best=null,bk=1e9;for(const s of S.staedte){const k=abstand(u,s)/Math.max(2,wert(u,2))*2.2+(zahl.get(s)||0)*1.6+(s.besitzer!==seite?0:gegner.some(e=>abstand(e,s)<6)?.8:5);if(k<bk){bk=k;best=s}}zahl.set(best,(zahl.get(best)||0)+1);m.set(u,best)}return m}
const zur0=f=>Math.min(...S.staedte.map(s=>abstand(f,s)));
async function computer(seite){const plan=stadtZiele(seite);
const folge=['jaeger','artillerie','bomber','panzerjaeger','panzer','infanterie','aufklaerer','flak'];
 for(const u of S.einheiten.filter(u=>u.seite===seite).sort((a,b)=>folge.indexOf(a.art)-folge.indexOf(b.art))){if(pruefeEnde())return;if(!S.einheiten.includes(u))continue;
  const alle=S.einheiten.filter(e=>e.seite!==seite),gegner=alle.filter(e=>!luft(e)),flieger=alle.filter(luft),freunde=S.einheiten.filter(e=>e!==u&&e.seite===seite&&!luft(e));if(!gegner.length)return;
  const beute=u.art==='jaeger'?(flieger.length?flieger:gegner.filter(e=>e.art==='artillerie'||e.art==='panzerjaeger')):gegner,suche=beute.length?beute:gegner;let best=null;
  for(const f of felder(u).values()){let p=0;const nah=gegner.filter(e=>abstand(e,f)===1).length;const zs=plan.get(u),zur=zs?abstand(f,zs):0,hier=stadtBei(f),naechster=Math.min(...gegner.map(e=>abstand(e,f)));
   if(luft(u)){p-=.35*Math.min(...suche.map(e=>abstand(e,f)))+gegner.filter(e=>e.art==='flak'&&abstand(e,f)<3).length*2;if(u.art==='bomber')p-=flieger.filter(e=>e.art==='jaeger'&&abstand(e,f)<4).length;if(u.st<5)p-=Math.max(0,6-naechster)*1.2}
   else if(u.art==='flak'){p-=nah*2.5+zur0(f)*.3;p+=.7*Math.min(2,freunde.filter(e=>abstand(e,f)===1).length);if(flieger.length)p-=.15*Math.min(...flieger.map(e=>abstand(e,f)))}
   else if(u.art==='artillerie'){p-=nah*4+Math.max(0,naechster-3)*.8+(naechster<2?3:0);p+=S.einheiten.some(e=>e!==u&&e.seite===seite&&abstand(e,f)===1)?.7:0}
   else{p-=zs.besitzer===seite?Math.min(zur,naechster+1)*.55:zur*.75;if(hier)p+=hier.besitzer!==seite?5:naechster<6?2:0;if(u.art==='infanterie'&&deckung(f))p+=1.2;if(u.st<5)p-=nah*1.5;p-=Math.max(0,nah-1)*.8;
    for(const e of gegner)if(abstand(e,f)<=wert(e,2)/2+1&&VORTEIL[e.art][u.art]>1.25)p-=.5}
   p-=f.k*.02;const moegl=[[null,0]];for(const z of ziele(u,f)){const e=kampfRechnen(u,f,z,fest),wz=1+.12*(z.stufen[0]+z.stufen[1]);let w=e.d*wz*1.25-(e.c+e.v0)*(1+.12*(u.stufen[0]+u.stufen[1]));if(z.st-e.d<.6)w+=5;if(u.st-e.c-e.v0<.6)w-=5;if(stadtBei(z))w+=2.5;moegl.push([z,w])}
   for(const[z,w]of moegl)if(!best||p+w>best.p)best={p:p+w,f,z}}
  if(best.f.q!==u.q||best.f.r!==u.r)await ziehe(u,best.f);if(best.z&&S.einheiten.includes(best.z)){await greifeAn(u,best.z);await warte(180);
   /* Helden greifen ein zweites Mal an, wenn es sich lohnt */
   if(!u.geschossen&&S.einheiten.includes(u)){const l=ziele(u).map(z=>{const e=kampfRechnen(u,u,z,fest);return[z,e.d*1.25-e.c-e.v0+(z.st-e.d<.6?5:0)-(u.st-e.c-e.v0<.6?5:0)]}).sort((a,b)=>b[1]-a[1])[0];if(l&&l[1]>0){await greifeAn(u,l[0]);await warte(180)}}}}}
function erholen(seite){for(const u of S.einheiten)if(u.seite===seite){if(!u.gezogen&&!u.angriffe&&u.st<10&&!nachbarn(u.q,u.r).some(([q,r])=>{const e=auf(q,r);return e&&e.seite!==seite})){u.st=Math.min(10,u.st+2);schweb(u.bild.position,'+2 erholt')}u.gezogen=u.geschossen=false;u.angriffe=0}}

/* ================= Bedienung ================= */
let gewaehlt=null,sperre=false,moeglich=new Map(),tippZiel=null;
function pruefeEnde(){if(S.vorbei)return true;const da=s=>S.einheiten.some(u=>u.seite===s&&!luft(u)),i=da('ich'),f=da('feind'),rest=s=>S.einheiten.some(u=>u.seite===s);let sieg=null,warum='';
 if(!f){sieg=true;warum=rest('feind')?'Der Gegner hat keine Bodentruppen mehr.':'Alle Gegner sind besiegt.'}else if(!i){sieg=false;warum=rest('ich')?'Du hast keine Bodentruppen mehr.':'Alle deine Einheiten sind verloren.'}else if(S.gehalten>=HALTEN){sieg=S.vorn==='ich';warum=sieg?'Du hast fünf Runden lang die Mehrheit der Städte gehalten.':'Der Gegner hat fünf Runden lang die Mehrheit der Städte gehalten.'}
 if(sieg===null)return false;S.vorbei=true;S.sieg=sieg;if(!schnell)setTimeout(()=>endeZeigen(sieg,warum),700);return true}
/* Sieg: Überlebende behalten alles, Verlorene kann man im Depot zurückholen. Niederlage: gleiche Truppe noch einmal, etwas Prestige zum Trost */
function nachGefecht(){const a=structuredClone(stand);a.phase='depot';if(!S.sieg){a.prestige+=PRESTIGE.trost+S.siege*PRESTIGE.trostGegner;return a}
 a.nr++;a.prestige+=PRESTIGE.sieg+prestigeBisher();S.beute.forEach((n,i)=>a.lager[i]+=n);const da=[];for(const t of a.trupp){const u=S.einheiten.find(u=>u.seite==='ich'&&u.id===t.id);if(u){t.stufen=[...u.stufen];t.bef=t.erf<10&&(t.bef||u.siege>0||u.punkte>=PUNKTE_NOETIG);da.push(t)}else{t.stufen=halbiert(t.stufen);t.bef=false;a.verloren.push(t)}}a.trupp=da;return a}
function endeZeigen(sieg,warum){const d=$('dlgEnde'),st=nachGefecht(),li=l=>'<li>'+l.join('</li><li>')+'</li>';sichern(st);d.querySelector('h2').textContent=sieg?'Gefecht '+S.nr+' gewonnen':'Gefecht '+S.nr+' verloren';d.querySelector('p').textContent=warum;
 const l=sieg?[`<b>${st.prestige-stand.prestige} Prestige verdient:</b> ${PRESTIGE.sieg} für den Sieg, ${S.siege*PRESTIGE.gegner} für besiegte Gegner (${S.siege}), ${S.stadtRunden*PRESTIGE.stadt} für gehaltene Städte`]:[`<b>${st.prestige-stand.prestige} Prestige</b> bekommst du trotzdem`,'Deine Truppe ist wieder so da wie vor dem Gefecht. Du kannst sie im Depot verstärken und es noch einmal versuchen.'];
 if(sieg){const bef=st.trupp.filter(t=>t.bef),weg=st.verloren.filter(t=>stand.trupp.some(s=>s.id===t.id));if(bef.length)l.push('Beförderung möglich: '+bef.map(nameVon).join(', '));if(weg.length)l.push('Verloren, im Depot zum halben Preis zurückzuholen: '+weg.map(nameVon).join(', '));if(S.beute.some(Boolean))l.push('Neu im Lager: '+S.beute.map((n,i)=>n?n+' × '+TEILE[i]:'').filter(Boolean).join(', '))}
 d.querySelector('ul').innerHTML=li(l);$('weiter').textContent='Ins Depot';$('weiter').onclick=()=>{d.close();insDepot(st)};d.oncancel=e=>e.preventDefault();d.showModal()}
function kopf(){$('prestige').textContent='Prestige '+(stand.prestige+prestigeBisher());$('runde').textContent='Gefecht '+S.nr+', Runde '+S.runde;const m=mehrheit(),st=$('stadt');st.querySelectorAll('i').forEach((e,i)=>{e.className=S.staedte[i].besitzer||'';e.title=S.staedte[i].name});
 st.lastElementChild.textContent=m?(m==='ich'?'Mehrheit bei dir':'Mehrheit beim Gegner')+', '+(m===S.vorn?S.gehalten:0)+' von '+HALTEN:'Keine Mehrheit'}

function karteZeigen(u,ziel,feld){const k=$('karte');if(ziel&&gewaehlt){const e=kampfRechnen(gewaehlt,gewaehlt,ziel,fest),v=Math.round(e.c+e.v0);k.innerHTML=`<h2>Angriff auf ${EINHEIT[ziel.art].name}<span>${ziel.st} Stärke</span></h2><p>Gegner verliert etwa <b>${Math.round(e.d)}</b>, du etwa <b>${v}</b>.</p>${e.d>=ziel.st-.5?'<p>Der Gegner wird wahrscheinlich besiegt. Beute: '+BEUTE[ziel.art][1]+'.</p>':''}${e.schuetzer?'<p>Gegnerische '+EINHEIT[e.schuetzer.art].name+' schießt zuerst.</p>':''}<p class="leise">${luft(ziel)?'Flugzeuge haben keine Deckung.':land(ziel)==='wiese'||land(ziel)==='acker'?'Er steht ohne Deckung.':'Er steht in Deckung: '+GELAENDE[land(ziel)].name+'.'}${tippZiel===ziel?' Noch einmal antippen zum Angreifen.':''}</p>`;return}
 u=u||gewaehlt;if(!u){k.innerHTML='<p>'+(sperre?'Der Gegner ist am Zug.':'Wähle eine deiner roten Einheiten.')+'</p>'+(feld?`<p class="leise">${GELAENDE[land(feld)].name}</p>`:'');return}
 const E=EINHEIT[u.art],namen=['Angriff','Schutz','Bewegung'];let h=`<h2>${nameVon(u)}<span>${RAENGE[rang(u)]}${u.seite==='feind'?', Gegner':''}</span></h2><p class="leise">Stärke ${u.st} von 10, ${luft(u)?'fliegt über':'steht auf'} ${GELAENDE[land(u)].name}</p><div class="wert erfz">Erfahrung<b>${u.erf}</b>${abzeichen(u.erf)}</div>`+namen.map((n,i)=>`<div class="wert">${n}<b>${zahl(kraft(u,i))}</b><span class="pkt" title="${E.zweige[i].txt[u.stufen[i]]}">${[0,1,2,3,4].map(j=>`<i class="${j<u.stufen[i]?'an':''}"></i>`).join('')}</span></div>`).join('');
 if(u.seite==='ich'){const z=!u.geschossen&&ziele(u).length;h+='<p>'+(darfZiehen(u)?(z?(u.angriffe?'Darf noch einmal angreifen oder ziehen.':'Kann ziehen und angreifen.'):'Kann noch ziehen.'):z?'Kann noch angreifen.':'Ist für diesen Zug fertig.')+'</p>'}k.innerHTML=h}
function waehle(u){gewaehlt=u;tippZiel=null;LS.leere(0,1);moeglich=new Map();if(u){if(darfZiehen(u)){moeglich=felder(u);moeglich.delete(key(u.q,u.r));for(const f of moeglich.values())LS.markiere(f.q,f.r,0,128)}if(!u.geschossen)for(const z of ziele(u))LS.markiere(z.q,z.r,0,255);LS.markiere(u.q,u.r,1,255)}karteZeigen()}
async function mitSperre(f){sperre=true;LS.leere(0,1);knoepfe();try{await f()}finally{sperre=false;knoepfe()}}
const knoepfe=()=>{$('ende').disabled=$('naechste').disabled=sperre};
let eile=2300;
async function klick(p,touch){if(sperre&&!$('ansage').hidden){eile=7000;$('ansage').textContent='Der Gegner zieht schneller';return}if(sperre||S.vorbei||!p)return;const e=auf(p.q,p.r),g=gewaehlt;
 if(e&&e.seite==='ich'){waehle(e===g?null:e);return}
 if(e&&g&&!g.geschossen&&erreicht(g,g,e)){if(touch&&tippZiel!==e){tippZiel=e;karteZeigen(null,e);return}
  await mitSperre(()=>greifeAn(g,e));nachAktion(g);return}
 if(!e&&g&&moeglich.has(key(p.q,p.r))){const f=moeglich.get(key(p.q,p.r));await mitSperre(()=>ziehe(g,f));nachAktion(g);return}
 waehle(null);karteZeigen(e,null,p)}
function nachAktion(g){S.einheiten.forEach(beschrifte);if(pruefeEnde()){waehle(null);return}waehle(S.einheiten.includes(g)&&hatWas(g)?g:null)}
function naechste(){if(sperre||S.vorbei||depot.offen)return;const l=S.einheiten.filter(u=>u.seite==='ich'&&hatWas(u));if(!l.length){waehle(null);return}const u=l[(l.indexOf(gewaehlt)+1)%l.length];waehle(u);schaue(u.bild.position)}
async function zugEnde(){if(sperre||S.vorbei)return;waehle(null);await mitSperre(async()=>{karteZeigen();erholen('ich');S.einheiten.forEach(beschrifte);eile=2300;$('ansage').textContent='Der Gegner zieht (Karte antippen: schneller)';$('ansage').hidden=false;await computer('feind');$('ansage').hidden=true;erholen('feind');rundeFertig()});S.einheiten.forEach(beschrifte);kopf();karteZeigen();pruefeEnde()}
function rundeFertig(){const m=mehrheit();S.gehalten=m?(m===S.vorn?S.gehalten+1:1):0;S.vorn=m;S.stadtRunden+=hat('ich');S.runde++}
const strahl=new THREE.Raycaster(),eben=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function feldBei(ev){const b=ren.domElement.getBoundingClientRect();strahl.setFromCamera(new THREE.Vector2((ev.clientX-b.left)/b.width*2-1,1-(ev.clientY-b.top)/b.height*2),cam);let best=null,bd=1e9;const h=new THREE.Vector3();
 for(const u of S.einheiten){const p=u.bild.position,k=new THREE.Box3(new THREE.Vector3(p.x-2,hoehe(u)*.92,p.z-2),new THREE.Vector3(p.x+2,hoehe(u)+2.3,p.z+2));if(strahl.ray.intersectBox(k,h)){const d=h.distanceTo(cam.position);if(d<bd){bd=d;best={q:u.q,r:u.r}}}}if(best)return best;
 if(!strahl.ray.intersectPlane(eben,h))return null;const r0=Math.round(h.z/DZ)+MR;for(let r=r0-1;r<=r0+1;r++){const q0=Math.round(h.x/DX+MQ-(r&1)/2);for(let q=q0-1;q<=q0+1;q++)if(drin(q,r)){const d=ort(q,r).distanceTo(h);if(d<bd){bd=d;best={q,r}}}}return bd<HR?best:null}
let druck=null;ren.domElement.addEventListener('pointerdown',e=>{druck=druck?{weg:true}:{x:e.clientX,y:e.clientY,b:e.button}});
addEventListener('pointerup',e=>{const d=druck;druck=null;if(d&&!d.weg&&d.b===0&&e.target===ren.domElement&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)klick(feldBei(e),e.pointerType==='touch')});addEventListener('pointercancel',()=>druck=null);
ren.domElement.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||druck||!S)return;const p=feldBei(e);LS.leere(2);if(p)LS.markiere(p.q,p.r,2,255);if(!p||sperre)return;const u=auf(p.q,p.r),g=gewaehlt;const kann=u&&u.seite==='feind'&&g&&!g.geschossen&&erreicht(g,g,u);ren.domElement.style.cursor=kann?'crosshair':u?.seite==='ich'||moeglich.has(key(p.q,p.r))?'pointer':'default';karteZeigen(u,kann?u:null,p)});
$('ende').onclick=zugEnde;$('naechste').onclick=naechste;$('hilfe').onclick=()=>$('dlgHilfe').showModal();$('ton').onclick=()=>{ton=!ton;$('ton').textContent=ton?'Ton an':'Ton aus'};
$('neu').onclick=()=>{if(sperre)return;$('dlgHilfe').close();if(confirm('Feldzug wirklich neu beginnen? Truppe, Ausrüstung und Prestige gehen verloren.')){if(depot.offen)depot.zu();starte(neuerStand())}};
addEventListener('keydown',e=>{if(depot.offen||document.querySelector('dialog[open]'))return;if(e.code==='Space'){e.preventDefault();document.activeElement?.blur();naechste()}if(e.key==='Escape')waehle(null)});

let stand=null;
const depot=neuesDepot(ren,sz.environment,{sichern,vorschau:st=>{const m=new Map();FEINDE.slice(0,gegnerPlan(st.nr).zahl).forEach(a=>m.set(a,(m.get(a)||0)+1));return[...m].map(([a,n])=>(n>1?n+' × ':'')+EINHEIT[a].name).join(', ')},klang:t=>t.startsWith('teil')?krach(.12,900,.12):t==='befoerdern'?krach(.3,1600,.35):krach(.3,1100,.22)});
function insDepot(st){st.phase='depot';stand=st;sichern(st);waehle(null);S.einheiten.forEach(u=>u.marke.hidden=true);depot.auf(st,()=>starte(st))}
function starte(st){st.phase='gefecht';stand=st;sichern(st);if(S)S.einheiten.forEach(weg);wolken.splice(0).forEach(w=>sz.remove(w.s));neuesGefecht(st);if(!schnell||!brett)baueBrett();S.einheiten.forEach(stelleAuf);S.einheiten.forEach(beschrifte);waehle(null);kopf();kamera()}
function kamera(){const a=cam.aspect,d=a<1?95:Math.min(165,Math.max(115,140*1.27/a));ctl.target.copy(ort(a<1?4:6,MR));cam.position.set(ctl.target.x,d*.76,ctl.target.z+d*.65);ctl.update()}
/* Kleine Übersichtskarte: antippen oder ziehen springt dorthin */
const mini=$('mini'),mg=mini.getContext('2d'),MF={wiese:'#7f8650',acker:'#b39c5c',wald:'#3d4f2b',stadt:'#cfc6ad'},MS=mini.width/(2*RX+2);mini.height=Math.round((2*RZ+2)*MS);let miniZeit=0;
const mx=x=>(x+RX+1)*MS,my=z=>(z+RZ+1)*MS;
function miniMalen(){const e=(x,y,r)=>{mg.beginPath();for(let i=0;i<6;i++)mg.lineTo(x+Math.sin(i*Math.PI/3)*r,y+Math.cos(i*Math.PI/3)*r);mg.closePath()};mg.clearRect(0,0,mini.width,mini.height);
 for(const[k,a]of S.karte){const p=ort(...k.split(',').map(Number));mg.fillStyle=MF[a];e(mx(p.x),my(p.z),HR*MS*1.03);mg.fill()}
 for(const s of S.staedte){const p=ort(s.q,s.r);e(mx(p.x),my(p.z),HR*MS*1.15);mg.lineWidth=5;mg.strokeStyle=s.besitzer==='ich'?'#a5371f':s.besitzer?'#2459a8':'#23281f';mg.stroke()}
 for(const u of S.einheiten){if(!u.bild)continue;const p=u.bild.position;mg.beginPath();mg.arc(mx(p.x),my(p.z),HR*MS*.62,0,7);mg.fillStyle=u.seite==='ich'?'#c9402a':'#2f6fcc';mg.fill();mg.lineWidth=2;mg.strokeStyle='#fff';mg.stroke()}
 mg.beginPath();const v=new THREE.Vector3();for(const[x,y]of[[-1,-1],[1,-1],[1,.85],[-1,.85]]){strahl.setFromCamera(new THREE.Vector2(x,y),cam);if(strahl.ray.intersectPlane(eben,v))mg.lineTo(mx(v.x),my(v.z))}mg.closePath();mg.lineWidth=3;mg.strokeStyle='#fffbe8';mg.stroke()}
{const hin=e=>{const b=mini.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*mini.width/MS-RX-1,z=(e.clientY-b.top)/b.height*mini.height/MS-RZ-1,d=new THREE.Vector3(x-ctl.target.x,0,z-ctl.target.z);ctl.target.add(d);cam.position.add(d)};mini.onpointerdown=e=>{mini.setPointerCapture(e.pointerId);hin(e)};mini.onpointermove=e=>{if(e.buttons)hin(e)}}
function masse(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;const erst=!masse.ok;masse.ok=true;ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();if(erst)kamera()}
new ResizeObserver(masse).observe(box);const lahm={n:0,t:0,stufe:0},uhr=new THREE.Clock(),vv=new THREE.Vector3(),zurK=new THREE.Vector3();
ren.setAnimationLoop(()=>{const echt=Math.min(.4,uhr.getDelta()),dt=Math.min(.05,echt),t=uhr.elapsedTime;
 for(const l of[...laeufer]){l.t+=echt*(sperre&&!$("ansage").hidden?eile:1000);const k=Math.min(1,l.t/l.ms);l.f(k);if(k===1){laeufer.splice(laeufer.indexOf(l),1);l.ok()}}
 for(let i=wolken.length-1;i>=0;i--){const w=wolken[i];w.t+=dt;w.s.position.addScaledVector(w.v,dt);w.v.multiplyScalar(.97);w.s.scale.setScalar(w.gr*(1+w.t*1.6));w.s.material.opacity=w.a*Math.max(0,1-w.t/w.dauer);if(w.t>w.dauer){sz.remove(w.s);w.s.material.dispose();wolken.splice(i,1)}}
 if(depot.offen){depot.bild(dt);return}
 for(const f of fahnen.values()){const p=f.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*3-t*5)*.16*(p.getX(i)+1.05));p.needsUpdate=true}
 LS.bild(t,(S?.einheiten||[]).filter(u=>!luft(u)));for(const u of S?.einheiten||[])if(u.modell&&luft(u)&&!u.faellt){u.modell.position.y=HOCH+Math.sin(t*1.3+u.q)*.13;u.modell.userData.propeller?.forEach(p=>p.rotation.x=t*31)}ctl.target.x=THREE.MathUtils.clamp(ctl.target.x,-RX+4,RX-4);ctl.target.z=THREE.MathUtils.clamp(ctl.target.z,-RZ+6,RZ-4);ctl.update();schattenFolgen();if(t-miniZeit>.12){miniZeit=t;miniMalen()}
 zurK.copy(cam.position).sub(ctl.target).setY(0).normalize().multiplyScalar(3.3);for(const u of S?.einheiten||[]){if(!u.bild)continue;vv.copy(u.bild.position).add(zurK).project(cam);u.marke.style.transform=`translate(${(vv.x+1)/2*box.clientWidth}px,${(1-vv.y)/2*box.clientHeight}px) translate(-50%,-50%)`;u.marke.hidden=vv.z>1}
 ren.render(sz,cam);
 /* Auf langsamen Geräten Auflösung und Schatten schrittweise verringern */
 if(!document.hidden&&!schnell){lahm.n++;lahm.t+=echt;if(lahm.n===70){if(lahm.t/70>.042&&lahm.stufe<3){lahm.stufe++;ren.setPixelRatio([0,1,1,.75][lahm.stufe]);if(lahm.stufe>1){ren.shadowMap.autoUpdate=false}}lahm.n=lahm.t=0}if(lahm.stufe>1&&lahm.n%4===0)ren.shadowMap.needsUpdate=true}});
masse();const alt=laden();{const depotZuerst=alt?.phase==='depot';starte(alt||neuerStand());if(depotZuerst)insDepot(stand)}if(!alt)$('dlgHilfe').showModal();
/* Nur zum Testen: ganze Feldzüge Computer gegen Computer ohne Bilder, mit einfachem Einkauf im Depot */
function einkauf(st){for(const v of[...st.verloren])TAT.zurueckholen(st,null,v.id);for(const t of[...st.trupp].sort((a,b)=>b.erf-a.erf))if(t.bef)TAT.befoerdern(st,t);
 const soll=Math.min(MAX_TRUPP,gegnerPlan(st.nr).zahl);if(soll>6&&!st.trupp.some(t=>t.art==="flak"))TAT.anwerben(st,null,"flak");for(const art of FEINDE)if(st.trupp.length<soll&&st.trupp.filter(t=>t.art===art).length<FEINDE.slice(0,soll).filter(a=>a===art).length)TAT.anwerben(st,null,art);
 for(let n=0;n<40;n++){const t=[...st.trupp].sort((a,b)=>summe(a.stufen)-summe(b.stufen))[0],i=t.stufen.indexOf(Math.min(...t.stufen));if(!TAT.einbauen(st,t,i))break}}
window.testfeldzug=async(gefechte,kaufen=true)=>{await new Promise(ok=>setTimeout(ok));const merk=stand,e=[];schnell=true;let st=neuerStand();try{for(let i=0;i<gefechte;i++){starte(st);while(!S.vorbei&&S.runde<40){await computer('ich');if(pruefeEnde())break;erholen('ich');await computer('feind');if(pruefeEnde())break;erholen('feind');rundeFertig();pruefeEnde()}
 const nr=S.nr,zahl=st.trupp.length,aus=summe(st.trupp.reduce((a,t)=>a.map((x,i)=>x+t.stufen[i]),[0,0,0])),erf=Math.max(...st.trupp.map(t=>t.erf));st=nachGefecht();e.push([nr,S.sieg?1:0,S.runde,S.siege,S.verloren,zahl,Math.round(aus/zahl*10)/10,erf,st.prestige]);if(kaufen)einkauf(st)}}finally{schnell=false;starte(merk)}return e};
window.stand=()=>({S,ort,cam,box,klick,ren,ctl,lahm,mehrheit,rundeFertig,kopf,WACHSTUM,PRESTIGE,depot,insDepot,nachGefecht,stand});
