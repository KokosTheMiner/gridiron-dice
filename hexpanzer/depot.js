import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {EINHEIT,rangErf,feldEinheit,netz,M,rohr,strebe,kistenUV,verschmelze,HOLZ,STAHL,ROST,leinwand,fleck,zz} from './einheiten.js';

/* ================= Regeln des Depots ================= */
export const TEILE=['Geschützteile','Stahlplatten','Motorteile'],TEIL_KAUF=40,TEIL_VERKAUF=15,MAX_TRUPP=12;
export const PREIS={infanterie:60,aufklaerer:80,flak:80,panzerjaeger:90,artillerie:110,panzer:120,jaeger:140,bomber:160};
export const RAENGE=['Rekrut','Kampferprobt','Veteran','Elite','Held'],PUNKTE_NOETIG=8;
export const summe=s=>s[0]+s[1]+s[2],befKosten=erf=>10*(erf+1);
export const STARTTRUPP=()=>['infanterie','panzer','panzerjaeger','artillerie','aufklaerer','infanterie'].map((art,i)=>({id:i+1,art,nr:i>4?2:1,stufen:[0,0,0],erf:1,bef:false}));
export const neuerStand=()=>({v:3,nr:1,prestige:0,lager:[0,0,0],trupp:STARTTRUPP(),verloren:[],phase:'gefecht'});
/* Alte Spielstände (nur Ausbauten) übernehmen: der bisherige Rang wird zu Erfahrung */
export function wandle(a){if(a?.v===3)return a;/* Fassung 2 hatte fünf Einheiten zum Start: eine Infanterie dazu */if(a?.v===2){a.v=3;if(a.trupp.length<6)a.trupp.push(frisch(a,'infanterie'));return a}if(!a?.nr)return null;const n=neuerStand();n.nr=a.nr;n.trupp.forEach((t,i)=>{t.stufen=[...(a.stufen?.[i]||[0,0,0])];const s=summe(t.stufen);t.erf=s===0?1:s<3?2:s<6?4:7});if(a.nr>1){n.prestige=100;n.phase='depot'}return n}
export function halbiert(st){const s=[...st];let n=Math.ceil(summe(s)/2);while(n-->0)s[s.indexOf(Math.max(...s))]--;return s}
const frisch=(st,art)=>({id:Math.max(0,...[...st.trupp,...st.verloren].map(t=>t.id))+1,art,nr:Math.max(0,...[...st.trupp,...st.verloren].filter(t=>t.art===art).map(t=>t.nr))+1,stufen:[0,0,0],erf:1,bef:false});
/* Jede Handlung prüft selbst, ob sie erlaubt ist, und meldet true oder false */
export const TAT={
 befoerdern(st,u){if(!u.bef||u.erf>9||st.prestige<befKosten(u.erf))return false;st.prestige-=befKosten(u.erf);u.erf++;u.bef=false;return true},
 ausbauen(st,u,i){if(!u.stufen[i])return false;u.stufen[i]--;st.lager[i]++;return true},
 einbauen(st,u,i){if(u.stufen[i]>4)return false;if(st.lager[i])st.lager[i]--;else if(st.prestige>=TEIL_KAUF)st.prestige-=TEIL_KAUF;else return false;u.stufen[i]++;return true},
 teilKaufen(st,_,i){if(st.prestige<TEIL_KAUF)return false;st.prestige-=TEIL_KAUF;st.lager[i]++;return true},
 teilVerkaufen(st,_,i){if(!st.lager[i])return false;st.lager[i]--;st.prestige+=TEIL_VERKAUF;return true},
 anwerben(st,_,art){if(st.trupp.length>=MAX_TRUPP||st.prestige<PREIS[art])return false;st.prestige-=PREIS[art];st.trupp.push(frisch(st,art));return true},
 zurueckholen(st,_,id){const u=st.verloren.find(t=>t.id===+id);if(!u||st.trupp.length>=MAX_TRUPP||st.prestige<PREIS[u.art]/2)return false;st.prestige-=PREIS[u.art]/2;st.verloren.splice(st.verloren.indexOf(u),1);st.trupp.push(u);return true}};
/* Stufe 1-5 Streifen, 6-9 Sterne, 10 Held */
export const abzeichen=erf=>erf>9?'<span class="abz held" title="Held">★ Held</span>':erf>5?`<span class="abz" title="Erfahrung ${erf} von 10">${'★'.repeat(erf-5)}</span>`:`<span class="abz" title="Erfahrung ${erf} von 10">${'<i></i>'.repeat(erf)}</span>`;
export const nameVon=u=>EINHEIT[u.art].name+(u.nr>1?' '+u.nr:'');
export const zahl=x=>String(Math.round(x*10)/10).replace('.',',');

/* ================= Halle ================= */
const quader=(a,b,c)=>new THREE.BoxGeometry(a,b,c),FAHRT=.56,BUEHNE=.24;
const gekachelt=(g,m)=>{g=kistenUV(g);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*3.6/m,u.getY(i)*3.6/m);return g};
function schein(farbe,gr,a){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),v=g.createRadialGradient(32,32,0,32,32,32);v.addColorStop(0,'#fff');v.addColorStop(.18,'rgba(255,255,255,.55)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,64,64);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),color:farbe,opacity:a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));s.scale.setScalar(gr);return s}
function halle(env){const s=new THREE.Scene(),K=new THREE.Group();s.background=new THREE.Color('#0f1417');s.fog=new THREE.Fog('#1b242a',22,95);s.environment=env;s.environmentIntensity=.42;s.add(K);
 const H=17,W=28;
 const beton=leinwand(1024,(g,n)=>{g.fillStyle='#6a6a66';g.fillRect(0,0,n,n);for(let i=0;i<12000;i++){const h=80+zz()*55;g.fillStyle=`rgba(${h},${h},${h-6},.22)`;g.fillRect(zz()*n,zz()*n,1+zz()*4,1+zz()*3)}
  g.filter='blur(16px)';for(let i=0;i<40;i++)fleck(g,n,zz()*n,zz()*n,30+zz()*95,i%3?`rgba(24,23,21,${.1+zz()*.22})`:'rgba(150,146,134,.16)',1.6);g.filter='blur(3px)';for(let i=0;i<16;i++)fleck(g,n,zz()*n,zz()*n,6+zz()*20,`rgba(14,13,12,${.25+zz()*.3})`);g.filter='none';
  g.strokeStyle='rgba(22,21,20,.55)';for(let i=0;i<26;i++){g.lineWidth=.7+zz();let x=zz()*n,y=zz()*n,w=zz()*6.3;g.beginPath();g.moveTo(x,y);for(let j=0;j<9;j++){w+=(zz()-.5)*1.1;x+=Math.cos(w)*22;y+=Math.sin(w)*22;g.lineTo(x,y)}g.stroke()}
  g.lineWidth=5;g.strokeStyle='#2e2e2c';g.strokeRect(0,0,n,n)});
 const glanz=leinwand(512,(g,n)=>{g.fillStyle='#c4c4c4';g.fillRect(0,0,n,n);g.filter='blur(14px)';for(let i=0;i<20;i++)fleck(g,n,zz()*n,zz()*n,18+zz()*50,`rgba(70,70,70,${.3+zz()*.5})`,1.8);g.filter='none'});glanz.colorSpace=THREE.NoColorSpace;
 const blech=leinwand(512,(g,n)=>{for(let x=0;x<n;x++){const h=70+Math.sin(x/n*Math.PI*32)*20;g.fillStyle=`rgb(${h*.86},${h*.97},${h*1.03})`;g.fillRect(x,0,1,n)}for(let i=0;i<70;i++){g.fillStyle=`rgba(98,56,30,${zz()*.28})`;g.fillRect(zz()*n,zz()*n*.7,2+zz()*7,40+zz()*200)}});
 const riffel=leinwand(256,(g,n)=>{g.fillStyle='#5d5e5c';g.fillRect(0,0,n,n);for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.save();g.translate(x*32+16,y*32+16);g.rotate((x+y)%2?.785:-.785);g.fillStyle='#8b8c88';g.fillRect(-11,-3,22,6);g.fillStyle='#343533';g.fillRect(-11,3,22,2);g.restore()}g.filter='blur(7px)';for(let i=0;i<16;i++)fleck(g,n,zz()*n,zz()*n,10+zz()*26,i%2?'rgba(96,56,32,.34)':'rgba(24,22,20,.34)');g.filter='none'});
 const streifen=leinwand(256,(g,n)=>{g.fillStyle='#b98a25';g.fillRect(0,0,n,n);g.fillStyle='#1d1c19';for(let i=-1;i<5;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64+32,0);g.lineTo(i*64+96,n/4);g.lineTo(i*64+64,n/4);g.fill()}g.drawImage(g.canvas,0,0,n,n/4,0,n/4,n,n/4);g.drawImage(g.canvas,0,0,n,n/2,0,n/2,n,n/2);for(let i=0;i<260;i++){g.fillStyle='rgba(60,54,46,.5)';g.fillRect(zz()*n,zz()*n,2+zz()*9,1+zz()*4)}});
 const farbe=leinwand(256,(g,n)=>{g.clearRect(0,0,n,n);g.fillStyle='#b98d2c';g.fillRect(0,0,n,n);g.globalCompositeOperation='destination-out';for(let i=0;i<420;i++){g.fillStyle=`rgba(0,0,0,${.3+zz()*.6})`;g.fillRect(zz()*n,zz()*n,2+zz()*14,2+zz()*10)}});
 beton.repeat.set(5,5);glanz.repeat.set(3,3);blech.repeat.set(5,1);
 const S=(o)=>new THREE.MeshStandardMaterial(o),BETON=S({map:beton,roughnessMap:glanz,roughness:1,metalness:.05}),BLECH=S({map:blech,roughness:.75,metalness:.25,side:THREE.DoubleSide}),RIFFEL=S({map:riffel,roughness:.5,metalness:.55}),WARN=S({map:streifen,roughness:.75}),LINIE=S({map:farbe,transparent:true,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2});
 const TRAEGER=M('#39444b',.6,.5),KRAN=M('#a06f16',.55,.4),WAGEN=M('#33424d',.5,.5),OLIV=M('#474c35',.8,.2),ROTL=M('#7c2f20',.6,.3),SCHWARZ=M('#0c0e0f',.9,.1),HELL=new THREE.MeshBasicMaterial({color:'#dfe9ee',fog:false}),LAMPE=new THREE.MeshBasicMaterial({color:'#ffe9bd',fog:false});
 const flach=(a,b,m,x,z,r=0,y=.012)=>{const p=netz(K,new THREE.PlaneGeometry(a,b),m,x,y,z,-Math.PI/2,0,r);p.castShadow=false;return p};
 flach(56,56,BETON,0,0,0,0);
 /* Wände mit Trägern und Fensterband */
 for(let i=0;i<4;i++){const g=new THREE.Group();g.rotation.y=i*Math.PI/2;K.add(g);netz(g,new THREE.PlaneGeometry(56,H),BLECH,0,H/2,-W);netz(g,quader(56,1.5,.3),TRAEGER,0,.75,-W+.2);
  for(let x=-24.5;x<=24.5;x+=7){netz(g,quader(.7,H,.16),TRAEGER,x,H/2,-W+.95);netz(g,quader(.7,H,.16),TRAEGER,x,H/2,-W+.3);netz(g,quader(.14,H,.6),TRAEGER,x,H/2,-W+.6)}
  for(let x=-21;x<=21;x+=7){netz(g,new THREE.PlaneGeometry(5,3),HELL,x,8.6,-W+.1).castShadow=false;for(let q=-2.5;q<=2.5;q+=1)netz(g,quader(.09,3,.12),TRAEGER,x+q,8.6,-W+.16);for(const y of[-1.5,-.5,.5,1.5])netz(g,quader(5,.09,.12),TRAEGER,x,8.6+y,-W+.16)}
  netz(g,quader(56,.5,.5),TRAEGER,0,11.4,-W+1);netz(g,quader(56,.16,1),KRAN,0,11.7,-W+1.2)}
 /* Dach mit Fachwerk und Oberlichtern */
 netz(K,new THREE.PlaneGeometry(56,56),BLECH,0,H,0,Math.PI/2).castShadow=false;
 for(let x=-21;x<=21;x+=7){netz(K,quader(.3,.3,56),TRAEGER,x,H-.3,0);netz(K,quader(.3,.3,56),TRAEGER,x,H-2.3,0);for(let z=-26;z<26;z+=4){strebe(K,[x,H-.3,z],[x,H-2.3,z+2],.09,TRAEGER);strebe(K,[x,H-2.3,z+2],[x,H-.3,z+4],.09,TRAEGER)}}
 for(const x of[-10.5,10.5])for(const z of[-14,0,14])netz(K,new THREE.PlaneGeometry(3,8),HELL,x,H-.05,z,Math.PI/2).castShadow=false;
 /* Laufkrane mit Haken und Kabeln */
 for(const[z,x]of[[11,-6],[-13,7]]){for(const q of[-.9,.9]){netz(K,quader(54,1.1,.16),KRAN,0,12.5,z+q);for(const y of[-.55,.55])netz(K,quader(54,.12,.6),KRAN,0,12.5+y,z+q)}for(let i=-26;i<=26;i+=2)netz(K,quader(.1,1,.5),KRAN,i,12.5,z+.95);
  netz(K,quader(2.4,1.1,2.6),KRAN,x,13.3,z);netz(K,rohr(.5,.5,2,20),TRAEGER,x,12.2,z,Math.PI/2);for(const q of[-.22,.22])netz(K,rohr(.035,.035,4.4,8),SCHWARZ,x+q,9.9,z);netz(K,quader(.8,.7,.45),KRAN,x,7.6,z);netz(K,new THREE.TorusGeometry(.34,.1,10,20,4.5),STAHL,x,6.85,z,0,0,-.4);
  for(let i=0;i<8;i++){const a=x+3+i*2.4,k=new THREE.QuadraticBezierCurve3(new THREE.Vector3(a,11.8,z-1),new THREE.Vector3(a+1.2,10.6,z-1),new THREE.Vector3(a+2.4,11.8,z-1));if(a<24)netz(K,new THREE.TubeGeometry(k,10,.05,6),SCHWARZ)}}
 /* Bodenlinien, Gitter, Schläuche */
 for(const z of[-6.6,6.6])flach(40,.26,LINIE,0,z);for(const x of[-11.5,11.5])flach(.26,40,LINIE,x,0);for(let i=0;i<7;i++)flach(1.6,.24,LINIE,8+0*i,-3.6+i*1.2,.785);
 for(const[x,z]of[[7,8.6],[-8.6,-8],[-8.2,8.4]]){flach(2.2,1.3,SCHWARZ,x,z,0,.014);for(let i=0;i<9;i++)netz(K,quader(.07,.04,1.3),STAHL,x-1+i*.25,.02,z)}
 const schlauch=(...p)=>netz(K,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([x,z,y=.07])=>new THREE.Vector3(x,y,z))),90,.07,8),SCHWARZ);schlauch([-13,13],[-9,9.4],[-7,11],[-4.5,8],[-6.8,5.6],[-5.6,3.4],[-4,2.6]);schlauch([14,-12],[9,-9],[10,-6.4],[6.6,-6],[7.4,-3.8],[5.6,-2.4]);
 /* Werkzeugwagen, Kisten, Fässer, Regale, Werkbank */
 const wagen=(x,z,r,offen)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=r;K.add(g);for(const a of[-.8,.8])for(const b of[-.4,.4])netz(g,rohr(.14,.14,.1,14),SCHWARZ,a,.14,b,Math.PI/2);if(offen){for(const y of[.5,1.5])netz(g,quader(2,.1,1.1),WAGEN,0,y,0);for(const a of[-.95,.95])for(const b of[-.5,.5])netz(g,quader(.08,1.4,.08),WAGEN,a,.9,b)}else{netz(g,quader(2,1.35,1.05),WAGEN,0,.95,0);for(let i=0;i<5;i++)for(const b of[1,-1]){netz(g,quader(1.86,.21,.03),TRAEGER,0,.45+i*.25,b*.54);netz(g,quader(.9,.035,.05),STAHL,0,.51+i*.25,b*.57)}}
  const y=offen?1.55:1.63;netz(g,quader(.8,.32,.4),offen?WAGEN:ROTL,.4,y+.16,.1);netz(g,rohr(.03,.03,.7,8),STAHL,.4,y+.42,.1,0,0,Math.PI/2);for(let i=0;i<5;i++)netz(g,quader(.5,.04,.06),i%2?STAHL:ROTL,-.5+zz()*.3,y+.03,-.35+i*.16,0,zz()*2)};
 wagen(1.6,10.2,.25);wagen(-9.6,-3.4,1.4,true);wagen(9.6,8,-.8,true);
 const kistchen=(x,y,z,a,r)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=r;K.add(g);netz(g,quader(a*1.4,a*.8,a),OLIV,0,a*.4,0);for(const q of[-1,1])netz(g,quader(.1,a*.84,a*1.04),STAHL,q*a*.45,a*.41,0)};
 for(const[x,z]of[[-20,5],[-18,17],[7,21],[20,-4],[-6,-21],[18,15]]){kistchen(x,0,z,2,zz());kistchen(x+.2,1.6,z,1.5,zz()*2);kistchen(x+2.6,0,z+1,1.6,zz()*2)}
 for(const[x,z]of[[-15,20],[21,3],[-21,-10],[12,-21],[-19,11]])for(let i=0;i<3;i++){const a=x+i%2*1.3,b=z+(i>>1)*1.3,m=[OLIV,ROST,WAGEN][(i+Math.abs(x))%3];netz(K,rohr(.6,.6,1.7,22),m,a,.85,b);for(const y of[.5,1.2])netz(K,rohr(.63,.63,.06,22),STAHL,a,y,b)}
 for(const[x,z,r]of[[-12,24.5,0],[2,25,0],[24.5,8,1.57],[-24.5,-3,1.57],[-3,-24.5,0],[14,-24.5,0]]){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=r;K.add(g);for(const a of[-3.4,3.4])for(const b of[-.7,.7])netz(g,quader(.16,5.4,.16),KRAN,a,2.7,b);for(const y of[.5,2.2,3.9]){netz(g,quader(7,.12,1.7),STAHL,0,y,0);for(let i=0;i<5;i++){const h=.6+zz()*.6;netz(g,quader(.8+zz()*.4,h,1),[OLIV,HOLZ,WAGEN][Math.floor(zz()*3)],-2.6+i*1.3,y+.06+h/2,0,0,zz()*.3)}}}
 /* Gerüst */
 {const g=new THREE.Group();g.position.set(6,0,19);K.add(g);for(const a of[-2,2])for(const b of[-.9,.9])netz(g,rohr(.07,.07,7.5,8),KRAN,a,3.75,b);for(const y of[2.4,4.8,7.2]){netz(g,quader(4.2,.1,2),HOLZ,0,y,0);strebe(g,[-2,y-2.3,-.9],[2,y,-.9],.045,KRAN)}}
 verschmelze(K);
 /* Lichtbahnen aus den Fenstern und Hängelampen */
 {const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d'),v=g.createLinearGradient(0,0,0,128);v.addColorStop(0,'rgba(255,255,255,.75)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,64,128);g.globalCompositeOperation='destination-in';const q=g.createLinearGradient(0,0,64,0);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(.3,'#000');q.addColorStop(.7,'#000');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,128);
  const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),color:'#a9c4d6',transparent:true,opacity:.13,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
  for(let i=0;i<4;i++){const g=new THREE.Group();g.rotation.y=i*Math.PI/2;K.add(g);for(let x=-21;x<=21;x+=7){const p=new THREE.Mesh(new THREE.PlaneGeometry(5.4,15),m);p.position.set(x,4.2,-W+6.2);p.rotation.x=-.95;g.add(p)}}}
 for(const[x,z]of[[-10,8],[0,14],[-14,18],[11,12],[12,-8],[-9,-11],[2,-16],[-19,0],[19,4]]){const g=new THREE.Group();g.position.set(x,9.6,z);K.add(g);netz(g,rohr(.03,.03,6.6,6),SCHWARZ,0,3.6,0);netz(g,rohr(.14,.75,.5,22),WAGEN,0,.1,0);netz(g,new THREE.SphereGeometry(.26,14,10),LAMPE,0,-.14,0).castShadow=false;const l=schein('#ffdca0',3.6,.65);l.position.y=-.2;g.add(l)}
 /* Standplätze: Rampe mit Grube für Fahrzeuge, runde Bühne für alles andere */
 const rampe=new THREE.Group(),buehne=new THREE.Group();s.add(rampe,buehne);
 for(const q of[1,-1]){const z=q*1.24;netz(rampe,gekachelt(quader(6.8,.09,1.5),1.4),RIFFEL,0,FAHRT-.045,z);for(const b of[-.7,.7])netz(rampe,quader(6.8,.4,.1),TRAEGER,0,.3,z+b);for(let x=-3.2;x<=3.2;x+=1.06)netz(rampe,quader(.1,.44,1.4),TRAEGER,x,.26,z);
  for(const e of[1,-1]){const w=Math.atan2(FAHRT-.03,2.3),l=Math.hypot(FAHRT,2.3);netz(rampe,gekachelt(quader(l,.08,1.5),1.4),RIFFEL,e*(3.4+1.14),FAHRT/2-.02,z,0,0,-e*w);for(const b of[-.72,.72])netz(rampe,quader(l,.12,.05),TRAEGER,e*(3.4+1.14),FAHRT/2+.02,z+b,0,0,-e*w)}
  netz(rampe,gekachelt(quader(6.8,.13,.06),1.2),WARN,0,FAHRT-.12,q*2.02)}
 for(const x of[-2.4,2.4])netz(rampe,quader(.24,.3,1),TRAEGER,x,.24,0);{const p=netz(rampe,new THREE.PlaneGeometry(6.6,.96),SCHWARZ,0,.02,0,-Math.PI/2);p.castShadow=false}for(const x of[-1.5,1.5])netz(rampe,quader(1,.05,.12),LAMPE,x,.06,0).castShadow=false;
 netz(buehne,new THREE.CylinderGeometry(5.5,5.7,BUEHNE,72),TRAEGER,0,BUEHNE/2-.01,0);{const d=netz(buehne,gekachelt(new THREE.CircleGeometry(5.2,72),1.6),RIFFEL,0,BUEHNE+.002,0,-Math.PI/2);d.castShadow=false;const r=new THREE.RingGeometry(5.2,5.5,72,1),u=r.attributes.uv,p=r.attributes.position;for(let i=0;i<p.count;i++){const w=Math.atan2(p.getY(i),p.getX(i));u.setXY(i,i%73/72*12,i>72?.25:0)}netz(buehne,r,WARN,0,BUEHNE+.002,0,-Math.PI/2).castShadow=false}
 verschmelze(rampe);verschmelze(buehne);
 /* Schweißfunken */
 const orte=[[-9,1.1,18],[-19,1.3,9.5]],funken=[];for(const[x,y,z]of orte){const n=70,p=new THREE.BufferGeometry();p.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3).fill(-99),3));const P=new THREE.Points(p,new THREE.PointsMaterial({color:'#ffb357',size:.11,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));P.frustumCulled=false;K.add(P);const g=schein('#ffc27a',4,.9);g.position.set(x,y,z);K.add(g);const l=new THREE.PointLight('#ff9d45',0,16,1.8);l.position.set(x,y+.4,z);s.add(l);funken.push({x,y,z,P,g,l,t:Array.from({length:n},()=>({a:9,v:[0,0,0]})),an:0,uhr:Math.random()*2})}
 s.userData={K,rampe,buehne,lebt(dt){for(const f of funken){f.uhr-=dt;if(f.uhr<0){f.an=f.an?0:1;f.uhr=f.an?.7+Math.random()*1.8:1+Math.random()*3.5}const h=f.an?.55+Math.random()*.45:0;f.g.material.opacity=h;f.l.intensity=h*130;const p=f.P.geometry.attributes.position;f.t.forEach((t,i)=>{t.a+=dt;if(t.a>.8&&f.an&&Math.random()<.16){t.a=Math.random()*.25;const w=Math.random()*6.283,k=1+Math.random()*2.4;t.v=[Math.cos(w)*k,1.5+Math.random()*4.2,Math.sin(w)*k]}t.a>.95?p.setXYZ(i,0,-99,0):p.setXYZ(i,f.x+t.v[0]*t.a,Math.max(.04,f.y+t.v[1]*t.a-4.9*t.a*t.a),f.z+t.v[2]*t.a)});p.needsUpdate=true}}};
 s.add(new THREE.HemisphereLight('#b4c6d4','#4a4034',1.7));
 const l=new THREE.SpotLight('#ffe2b4',640,40,.62,.75,1.8);l.position.set(8,13.5,-5);l.castShadow=true;l.shadow.mapSize.set(2048,2048);l.shadow.bias=-.0004;l.shadow.normalBias=.03;l.shadow.camera.near=4;l.shadow.camera.far=32;s.add(l,l.target);
 const k=new THREE.SpotLight('#a8cdf0',430,45,.75,.8,1.8);k.position.set(-10,10,10);s.add(k,k.target);
 const warm=[[-14,9,16],[14,9,16],[-14,9,-14],[14,9,-14]].map(([x,y,z])=>{const p=new THREE.PointLight("#ffd49a",170,30,1.7);p.position.set(x,y,z);s.add(p);return p});
 const f=new THREE.SpotLight('#ffd9a8',150,34,.9,1,1.8);f.position.set(3,5,-13);s.add(f,f.target);
 return s}

/* ================= Bildschirm ================= */
const zeichnung={
 waffe:'<path d="M3 17.5 6.5 21l3-3-3.500-3.500zM8 13l3 3 8-8-3-3zM17 4l3 3 1.500-1.500-3-3z"/>',schild:'<path d="M12 2.500 20 5v6.500c0 5-3.400 8.300-8 10-4.600-1.700-8-5-8-10V5z"/><path d="M12 6v11.500"/>',motor:'<path d="M7 8h7l3 3h3v7h-3l-2 2H8l-3-3v-6zM9 8V5M6 5h7M2 11v6M2 14h3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',links:'<path d="m15 5-7 7 7 7"/>',rechts:'<path d="m9 5 7 7-7 7"/>',zu:'<path d="M6 6l12 12M18 6 6 18"/>'};
const symbol=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${zeichnung[n]}</svg>`,ZW=['waffe','schild','motor'],WERT=['Angriff','Schutz','Bewegung'];
const wertVon=(art,i,s,erf)=>parseFloat(EINHEIT[art].zweige[i].wert(s).replace(',','.').match(/[\d.]+/)[0])*(i<2?1+.04*(erf-1):1);
const HOECHST=[0,1,2].map(i=>Math.max(...Object.keys(PREIS).map(a=>wertVon(a,i,5,10))));
/* Rangabzeichen: Sechseck wie das Spielfeld, darin Winkel oder Stern */
const plakette=r=>`<svg class="plakette r${r}" viewBox="0 0 60 66" aria-hidden="true"><path class="rand" d="M30 2 57 17.500v31L30 64 3 48.500v-31z"/><path class="innen" d="M30 8 52 20.700v24.600L30 58 8 45.300V20.700z"/>${r>2?'<path class="bild" d="m30 16 4.700 10.200 11.100 1.300-8.200 7.600 2.200 11L30 40.600 20.200 46.100l2.200-11-8.200-7.600 11.100-1.300z"/>':Array.from({length:r+1},(_,i)=>`<path class="strich" d="m18 ${37+r*4-i*9} 12-9 12 9"/>`).join('')}</svg>`;
export function neuesDepot(ren,env,{sichern,klang,vorschau}){
 const $=id=>document.getElementById(id),wurzel=$('depot'),schau=$('dSchau'),linien=$('dLinien'),schmal=matchMedia('(max-width:900px)');let sz=null,cam,ctl,modell=null,st=null,wahl=null,fertig=null,puls=0,groesse='',kaufen=false,mass=null,anker=[],zeigt=-1,drehung=2.44;
 const D={offen:false,auf,zu,bild,tat:mach,get wahl(){return wahl}};
 function auf(stand,weiter){if(!sz){sz=halle(env);cam=new THREE.PerspectiveCamera(36,1,.5,90);cam.position.set(8,3.6,-9.5);ctl=new OrbitControls(cam,schau);ctl.enablePan=false;ctl.enableDamping=true;ctl.minPolarAngle=.7;ctl.maxPolarAngle=1.5;ctl.autoRotate=!matchMedia('(prefers-reduced-motion:reduce)').matches;ctl.autoRotateSpeed=.5;ctl.addEventListener('start',()=>ctl.autoRotate=false)}
  st=stand;fertig=weiter;kaufen=false;wahl=st.trupp.find(t=>t.bef)||st.trupp[0];D.offen=true;groesse='';wurzel.hidden=false;wurzel.scrollTop=0;document.body.classList.add('imdepot');zeige(true)}
 function zu(){D.offen=false;wurzel.hidden=true;document.body.classList.remove('imdepot');ren.setScissorTest(false);const w=ren.domElement.clientWidth,h=ren.domElement.clientHeight;ren.setViewport(0,0,w,h);if(modell)raeume();schlange.length=0}
 function raeume(){sz.remove(modell);modell.traverse(o=>o.geometry?.dispose());modell=null}
 const aufRampe=(art,s)=>art==='panzer'||art==='aufklaerer'||['panzerjaeger','artillerie','flak'].includes(art)&&s[2]>0;
 function neu(){if(modell)raeume();modell=feldEinheit(wahl.art,wahl.stufen,false,wahl.erf);const r=aufRampe(wahl.art,wahl.stufen),u=sz.userData;u.rampe.visible=r;u.buehne.visible=!r;modell.updateMatrixWorld(true);mass=new THREE.Box3().setFromObject(modell);const g=mass.getSize(new THREE.Vector3()),m=mass.getCenter(new THREE.Vector3()),q=modell.userData.muend,w=Array.isArray(q)?q[0]:q;
  const O=(x,y,z)=>{const o=new THREE.Object3D();o.position.set(x,y,z);modell.add(o);return o};let vorn;if(w?.obj){vorn=new THREE.Object3D();vorn.position.x=(w.x||1)*.7;w.obj.add(vorn)}else vorn=O(m.x+g.x*.3,mass.min.y+g.y*.6,m.z);
  anker=[vorn,O(m.x+g.x*.04,mass.min.y+g.y*.48,m.z-g.z*.12),O(m.x-g.x*.26,mass.min.y+g.y*.2,m.z-g.z*.3)];
  modell.position.y=r?FAHRT:BUEHNE;sz.add(modell);groesse=''}
 function mach(tat,wert){if(tat==='waehle'){wahl=st.trupp.find(t=>t.id===+wert);kaufen=false;zeige(true);return true}if(tat==='kaufmenue'){kaufen=!kaufen;zeige(false);if(kaufen)$('dKauf').querySelector('button:not(:disabled)')?.focus({preventScroll:true});return true}
  if(tat==='blaettern'){$('dListe').scrollBy({left:wert*Math.max(200,$('dListe').clientWidth*.7),behavior:'smooth'});return true}
  const alt=st.trupp.length;if(!TAT[tat]?.(st,wahl,wert))return false;if(st.trupp.length>alt){wahl=st.trupp.at(-1);kaufen=false}const sicht=!tat.startsWith('teil');if(sicht)puls=1;sichern(st);klang?.(tat);zeige(sicht);return true}
 wurzel.addEventListener('click',e=>{const b=e.target.closest('[data-tat]');if(b&&!b.disabled)mach(b.dataset.tat,b.dataset.wert)});
 wurzel.addEventListener('keydown',e=>{if(e.key==='Escape'&&kaufen)mach('kaufmenue')});
 $('dListe').addEventListener('wheel',e=>{if(!e.deltaX&&e.deltaY){$('dListe').scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
 const betont=e=>{const z=e.target.closest?.('.zweig');hebe(z&&e.type!=='pointerleave'?+z.dataset.i:-1)};['pointerover','focusin','pointerleave'].forEach(t=>$('dUmbau').addEventListener(t,betont));
 function hebe(i){if(i===zeigt)return;zeigt=i;wurzel.querySelectorAll('.zweig,.balken').forEach(e=>e.classList.toggle('hell',+e.dataset.i===i));[...linien.children].forEach((g,j)=>g.classList.toggle('hell',j===i))}
 /* Kartenbilder: jede Einheit wird einmal in der Halle fotografiert, ein Bild je Durchlauf */
 const fotos=new Map(),schlange=[],FW=224,FH=126;let fotoCam,fotoGrund;
 const foto=(art,s,erf)=>{const k=[art,...s,rangErf(erf)].join();if(!fotos.has(k)&&!schlange.some(f=>f.k===k))schlange.push({k,art,s:[...s],erf});return`<img alt="" data-foto="${k}"${fotos.has(k)?` src="${fotos.get(k)}"`:''}>`};
 function knipse(){const f=schlange.shift(),u=sz.userData,G=feldEinheit(f.art,f.s,false,f.erf),b=new THREE.Box3().setFromObject(G),g=b.getSize(new THREE.Vector3()),m=b.getCenter(new THREE.Vector3());
  fotoCam??=new THREE.PerspectiveCamera(24,FW/FH,.5,90);fotoGrund??=(()=>{const t=leinwand(128,(c,n)=>{const v=c.createRadialGradient(n*.55,n*.5,0,n*.55,n*.5,n*.75);v.addColorStop(0,'#59604f');v.addColorStop(.6,'#2d3431');v.addColorStop(1,'#151a1c');c.fillStyle=v;c.fillRect(0,0,n,n)});return t})();
  const d=Math.max(Math.hypot(g.x,g.z)*.44/(Math.tan(.2094)*FW/FH),g.y*.95/Math.tan(.2094)*.62);fotoCam.position.set(.66,.34,-.72).normalize().multiplyScalar(d+1.5).add(m);fotoCam.lookAt(m);
  const an=[modell,u.K,u.rampe,u.buehne].filter(o=>o?.visible),alt=sz.background;an.forEach(o=>o.visible=false);sz.background=fotoGrund;sz.add(G);const pr=ren.getPixelRatio(),c=document.createElement('canvas');c.width=FW*1.5;c.height=FH*1.5;
  ren.setScissorTest(true);ren.setScissor(0,0,FW,FH);ren.setViewport(0,0,FW,FH);ren.shadowMap.needsUpdate=true;ren.render(sz,fotoCam);c.getContext('2d').drawImage(ren.domElement,0,ren.domElement.height-FH*pr,FW*pr,FH*pr,0,0,c.width,c.height);const url=c.toDataURL('image/jpeg',.86);
  sz.remove(G);G.traverse(o=>o.geometry?.dispose());an.forEach(o=>o.visible=true);sz.background=alt;fotos.set(f.k,url);document.querySelectorAll('#depot img[data-foto]').forEach(i=>{if(i.dataset.foto===f.k)i.src=url})}
 const knopf=(tat,wert,text,geht,art='',grund='')=>`<button data-tat="${tat}" data-wert="${wert}" class="${art}" ${geht?'':'disabled'}${grund?` title="${grund}" aria-label="${grund}"`:''}>${text}</button>`;
 function zeige(modellNeu){const a=document.activeElement?.closest?.('[data-tat]'),merk=a&&[a.dataset.tat,a.dataset.wert],p=st.prestige,voll=st.trupp.length>=MAX_TRUPP,u=wahl,E=EINHEIT[u.art],rang=rangErf(u.erf),k=befKosten(u.erf),darf=u.bef&&p>=k;if(modellNeu)neu();
  $('prestige').textContent='Prestige '+p;$('runde').textContent='Depot vor Gefecht '+st.nr;
  $('dInfo').innerHTML=`<div class="wer">${foto(u.art,u.stufen,u.erf)}${plakette(rang)}<div><h2>${nameVon(u)}</h2><span>${RAENGE[rang]}</span></div></div><div class="innen"><p class="leise">${E.raenge[rang]}</p>`
   +WERT.map((n,i)=>{const w=wertVon(u.art,i,u.stufen[i],u.erf),x=u.stufen[i]>4?w:wertVon(u.art,i,u.stufen[i]+1,u.erf);return`<div class="balken" data-i="${i}">${symbol(ZW[i])}<span>${n}</span><b>${zahl(w)}${x>w?`<em> +${zahl(x-w)}</em>`:""}</b><div><u style="width:${x/HOECHST[i]*100}%"></u><i style="width:${w/HOECHST[i]*100}%"></i></div></div>`}).join('')
   +`<h3>Erfahrung <span>${u.erf} von 10</span></h3><div class="erf">${Array.from({length:10},(_,i)=>`<i class="${i<u.erf?'an':''}${i===9?' gold':''}"></i>`).join('')}</div>`
   +(u.erf>9?'<p>Ein Held darf zweimal pro Zug angreifen.</p>':knopf('befoerdern','',`<span>Befördern auf Stufe ${u.erf+1}</span><b>${k}</b>`,darf,'breit'+(darf?' stark':''))+`<p class="leise">${u.bef?(p>=k?'Jede Stufe bringt 4 % mehr Angriff und Schutz.':'Dafür fehlen noch '+(k-p)+' Prestige.'):`Erst wieder möglich, wenn sie im Gefecht einen Gegner besiegt oder ${PUNKTE_NOETIG} Schaden macht.`}</p>`)+'</div>';
  $('dUmbau').innerHTML=`<h3>Ausrüstung <span>${summe(u.stufen)} von 15</span></h3>`+E.zweige.map((z,i)=>{const s=u.stufen[i],lager=st.lager[i]>0,geht=lager||p>=TEIL_KAUF;
    return`<div class="zweig" data-i="${i}"><div class="kachel">${symbol(ZW[i])}</div><div class="kopf"><b>${z.name}</b><span>${z.wert(s)}</span></div><div class="reihe">${[0,1,2,3,4].map(j=>j<s?`<i class="an">${symbol(ZW[i])}</i>`:j===s?knopf('einbauen',i,symbol('plus'),geht,'naechst',lager?'Teil aus dem Lager einbauen':`Teil kaufen und einbauen, ${TEIL_KAUF} Prestige`):'<i></i>').join('')}</div><p>${z.txt[s]}</p><div class="fuss"><span>${s>4?'Voll ausgebaut':lager?'Nächste Stufe: Lager':`Nächste Stufe: ${TEIL_KAUF} Prestige`}</span>${knopf('ausbauen',i,'Ausbauen',s>0,'klein','Letztes Teil ausbauen und ins Lager legen')}</div></div>`}).join('')
   +'<h3>Lager und Markt</h3>'+TEILE.map((t,i)=>`<div class="markt">${symbol(ZW[i])}<span>${t}</span><b>${st.lager[i]}</b>${knopf('teilVerkaufen',i,"Verkauf +"+TEIL_VERKAUF,st.lager[i]>0,'klein')}${knopf('teilKaufen',i,"Kauf −"+TEIL_KAUF,p>=TEIL_KAUF,'klein')}</div>`).join('');
  $('dListe').innerHTML=st.trupp.map(t=>`<button class="einheit" data-tat="waehle" data-wert="${t.id}" aria-pressed="${t===u}">${foto(t.art,t.stufen,t.erf)}${abzeichen(t.erf)}${t.bef&&t.erf<10?'<em>Beförderung</em>':''}<b>${nameVon(t)}</b><small title="Ausrüstung">${summe(t.stufen)}/15</small></button>`).join('')
   +`<button class="einheit neu" data-tat="kaufmenue" data-wert="" aria-expanded="${kaufen}" ${voll?'disabled':''}>${symbol('plus')}<b>${voll?'Truppe ist voll':'Neue Einheit'}</b><small>${st.trupp.length}/${MAX_TRUPP}</small></button>`;
  $('dKauf').hidden=!kaufen;if(kaufen)$('dKauf').innerHTML=`<div class="titel"><h2>Neue Einheit</h2><span>Prestige ${p}</span>${knopf('kaufmenue','x',symbol('zu'),true,'zu','Schließen')}</div><div class="waren">`+Object.keys(PREIS).sort((a,b)=>PREIS[a]-PREIS[b]).map(k=>knopf('anwerben',k,`${foto(k,[0,0,0],1)}<b>${EINHEIT[k].name}</b><small>${PREIS[k]}</small>`,!voll&&p>=PREIS[k],'einheit')).join('')+'</div>'
   +(st.verloren.length?'<h3>Verlorene zurückholen <span>halber Preis, halbe Ausrüstung</span></h3><div class="waren">'+st.verloren.map(t=>knopf('zurueckholen',t.id,`${foto(t.art,t.stufen,t.erf)}${abzeichen(t.erf)}<b>${nameVon(t)}</b><small>${PREIS[t.art]/2}</small>`,!voll&&p>=PREIS[t.art]/2,'einheit')).join('')+'</div>':'');
  $('dGegner').innerHTML='<b>Nächster Gegner</b> '+vorschau(st);$('los').innerHTML=`<b>Gefecht starten</b><small>Gefecht ${st.nr}</small>`;
  const h=zeigt;zeigt=-2;hebe(h);if(modellNeu){const l=$('dListe'),b=l.querySelector('[aria-pressed=true]');if(b)l.scrollLeft=Math.min(Math.max(l.scrollLeft,b.offsetLeft+b.offsetWidth-l.clientWidth+12),b.offsetLeft-12)}pfeile();
  if(merk)wurzel.querySelector(`[data-tat="${merk[0]}"][data-wert="${merk[1]}"]`)?.focus({preventScroll:true})}
 function pfeile(){const l=$('dListe'),n=l.scrollWidth<=l.clientWidth+2;wurzel.querySelectorAll('.pfeil').forEach((b,i)=>{b.hidden=n;b.disabled=i?l.scrollLeft+l.clientWidth>=l.scrollWidth-2:l.scrollLeft<2})}$('dListe').addEventListener('scroll',pfeile);
 $('los').onclick=()=>{if(D.offen){zu();fertig()}};
 const v=new THREE.Vector3();
 function bild(dt){const b=schau.getBoundingClientRect(),c=ren.domElement.getBoundingClientRect(),w=b.width,h=b.height;if(w<2||h<2||b.bottom<=c.top)return;if(schlange.length)knipse();const s=schmal.matches,g=[w,h,s].join();
  if(g!==groesse){groesse=g;pfeile();const L=s?0:$('dInfo').offsetWidth+16,R=s?w:$('dUmbau').offsetLeft,U=s?h:$('dTrupp').offsetTop,k=mass.getSize(v),rw=Math.hypot(k.x,k.z)/2,rh=k.y/2+rw*.25,tan=Math.tan(cam.fov*Math.PI/360);
   cam.aspect=w/h;cam.setViewOffset(w,h,w/2-(L+R)/2,h/2-(U*.54),w,h);const d=THREE.MathUtils.clamp(Math.max(rw*.9*h/(tan*(R-L)*.94),rh*h/(tan*U*.62)),8.5,17);ctl.target.set(mass.min.x*.5+mass.max.x*.5,modell.position.y+k.y*.42,0);ctl.minDistance=d*.5;ctl.maxDistance=Math.min(19,d*1.35);cam.position.sub(ctl.target).setLength(d).add(ctl.target);linien.setAttribute('viewBox',`0 0 ${w} ${h}`)}
  const az=ctl.getAzimuthalAngle();if(ctl.autoRotate&&Math.abs(az-drehung)>.45)ctl.autoRotateSpeed=Math.abs(ctl.autoRotateSpeed)*(az>drehung?1:-1);
  ctl.update();sz.userData.lebt(dt);puls=Math.max(0,puls-dt*2.6);modell?.scale.setScalar(1+Math.sin(puls*Math.PI)*.07);
  const x=b.left-c.left,y=c.bottom-b.bottom;ren.setScissorTest(true);ren.setScissor(x,y,w,h);ren.setViewport(x,y,w,h);if(!ren.shadowMap.autoUpdate)ren.shadowMap.needsUpdate=true;ren.render(sz,cam);
  /* Linien von den Ausrüstungszweigen zur passenden Stelle am Modell */
  if(!s){const kante=$('dUmbau').getBoundingClientRect();$('dUmbau').querySelectorAll('.zweig').forEach((z,i)=>{const q=z.firstElementChild.getBoundingClientRect(),y0=q.top+q.height/2-b.top,x0=kante.left-b.left,g=linien.children[i],da=q.top>kante.top-20&&q.bottom<kante.bottom+20;anker[i].getWorldPosition(v).project(cam);const px=(v.x+1)/2*w,py=(1-v.y)/2*h;g.style.display=da?'':'none';g.children[0].setAttribute('points',`${x0},${y0} ${x0-34},${y0} ${px},${py}`);g.children[1].setAttribute('cx',px);g.children[1].setAttribute('cy',py)})}}
 return D}
