/* Vorlage für den Paradefilm im Hauptmenü (filme/parade.mp4), im Spiel selbst nicht geladen. Neu aufnehmen: feldzug-rohfilme/paradefilm.js.
   Militärparade: Hinten ein Bild vom Paradeplatz, auf der Tribüne salutieren die Generäle, vorne fährt die eigene Truppe in 3D vorbei. */
import * as THREE from 'three';
import {baue,bauart} from './modelle.js';
import {leereMannschaft} from './truppe.js';
import {truppenlaster} from './soldaten.js';
import {FAHRT} from './panzer.js';
import {luft,klassig} from './regeln.js';
/* Alle Bildmaße beziehen sich auf den Paradeplatz mit 1100 × 619 Punkten. Blick genau von vorne; Horizont und Augenhöhe sind aus Pflaster und Brüstung gemessen. */
const BB=1100,BH=619,MITTE=555,HORIZONT=308,F=863,HOCH=4.1,SICHT=960,UNTEN=588;
const weg=new THREE.Vector3(-1,0,0),NAH=new THREE.Vector3(7,0,-16.3),ABSTAND=7.4,TEMPO=1.4,WEIT=48;
/* Größen passend zu den Generälen auf der Tribüne; Panzer je Klasse */
const GROSS={panzer:[.74,.7,.66,.58],laster:.8,aufklaerer:.82,rad:.8,kette:.74},massstab=u=>u.art==='panzer'?GROSS.panzer[u.klasse]:GROSS[u.art]||(u.art==='pionier'?[.62,.78][u.stufen[2]]||.74:u.stufen[2]===1?.46:u.stufen[2]>1?GROSS.kette:GROSS.rad);
/* Reihenfolge der Kolonne, jede Art höchstens einmal, dazwischen Lastwagen mit Truppen. Panzer mit Klasse; der Mammutpanzer fährt nicht mit, der Sturmpanzer nur mit General */
const KOLONNE=[['panzer',1],['laster'],['aufklaerer'],['panzer',0],['artillerie'],['pionier'],['laster'],['panzer',2],['flak'],['panzer',3],['panzerjaeger']];
/* Reihenfolge im Bilderbogen (6 Spalten, 4 Zeilen) */
const BOGEN=['brandt','hagen','steiner','rabe','winter','falk','sturm','jim','blaulicht','berger','havanna','busch','hammer','zora','billanzia','rot','granata','tuareg','samurai','ninja','frost','methusalem','stahl'];
/* Aufstellung in lockeren Grüppchen. Je General: Name, x in Punkten, Größe, Neigung in Grad, 1 = steht halb hinter den Nachbarn. Oben links das Büro, oben rechts die Generäle späterer Seasons, unten Season 1 */
const GRUPPEN=[{y:309.5,h:39,ton:'#ecc9ae',wer:[['billanzia',507,.97,-.8,0],['methusalem',534,1,0,0],['granata',556,.95,1,1],['stahl',598,1.02,0,0],
  ['winter',726,1,-1,0],['hagen',748,1.03,1.2,1],['rabe',773,.94,.6,0],['sturm',813,1.04,-.6,0],['tuareg',835,.95,1.5,1],['samurai',871,1,-.8,0],['ninja',893,.95,.8,1],['frost',921,1.03,1,0]]},
 {y:371.5,h:46,ton:'#fbd8bd',wer:[['zora',523,.95,-1,0],['hammer',547,1.05,.8,1],['havanna',589,.93,1.2,0],['brandt',614,1.03,-.7,0],['falk',639,1.05,1,1],['steiner',665,.95,-.5,0],
  ['blaulicht',689,1.02,.7,1],['jim',740,.99,-1.2,0],['rot',769,1.04,.5,0],['berger',791,.98,-.9,1],['busch',817,1.01,1.1,0]]}];
/* der Doppelgeneral Stahl belegt zwei Felder im Bilderbogen */
const BREIT={stahl:2};
/* sitzt im Rollstuhl: so viel vom Bild verschwindet hinter der Brüstung */
const TIEFER={methusalem:.24};
export function neueParade({ren,env,name,schleife=0}){
 /* schleife: Länge in Sekunden, nach der alles wieder gleich aussieht */const takt=w=>schleife?Math.round(w*schleife/6.283185307179586)*6.283185307179586/schleife:w;let flug=0;
 const P={offen:false,auf,zu,bild};let hg=null,ortho,sz,cam,zug=[],liste=[],naechste=0,jets=[],jetListe=[],jetUhr=6,staub=[],figuren=[],uhr=0,schild='';
 const lade=n=>{const t=new THREE.TextureLoader().load(new URL('./bilder/'+n+'?v=3',import.meta.url).href);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
 function bauen(){hg=new THREE.Scene();ortho=new THREE.OrthographicCamera(0,1,0,-1,-10,10);
  const platz=new THREE.Mesh(new THREE.PlaneGeometry(BB,BH),new THREE.MeshBasicMaterial({map:lade('parade.jpg'),color:new THREE.Color(1.3,1.27,1.25),toneMapped:false,depthTest:false}));platz.position.set(BB/2,-BH/2,0);platz.renderOrder=-10;hg.add(platz);
  const bogen=lade('salut.webp');bogen.generateMipmaps=true;
  GRUPPEN.forEach((r,i)=>r.wer.forEach(([w,x,gr,neig,hinten],k)=>{const n=BOGEN.indexOf(w),ab=TIEFER[w]||0,br=BREIT[w]||1,g=new THREE.PlaneGeometry(1,1),u=g.attributes.uv,s=n%6,z=Math.floor(n/6);for(let j=0;j<4;j++)u.setXY(j,(s+u.getX(j)*br)/6,1-(z+1-Math.max(ab,u.getY(j)))/4);
   const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:bogen,transparent:true,toneMapped:false,depthTest:false,depthWrite:false,color:new THREE.Color(r.ton).multiplyScalar(hinten?.8:1)})),h=r.h*gr*(1-ab);
   m.scale.set(r.h*gr*br*312/384,h,1);m.position.set(x,-r.y+h/2,0);m.rotation.z=neig*Math.PI/180;m.renderOrder=i*2+1-hinten;hg.add(m);figuren.push({m,x,y:m.position.y,t:k*2.3+i,w:neig*Math.PI/180,f:.7+(k*37%11)*.07})}));
  sz=new THREE.Scene();sz.environment=env;sz.environmentIntensity=.42;cam=new THREE.PerspectiveCamera();cam.position.set(0,HOCH,0);
  const boden=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.ShadowMaterial({opacity:.55}));boden.rotation.x=-Math.PI/2;boden.receiveShadow=true;sz.add(boden);
  const sonne=new THREE.DirectionalLight('#ffa566',3.2);sonne.position.set(-16,24,8);sonne.target.position.set(-2,0,-16);sonne.castShadow=true;sonne.shadow.mapSize.setScalar(schleife?4096:2048);Object.assign(sonne.shadow.camera,{left:-34,right:34,top:26,bottom:-26,near:1,far:110});sonne.shadow.bias=-.0006;sonne.shadow.normalBias=.04;sz.add(sonne,sonne.target);
  const front=new THREE.DirectionalLight('#ffdcbc',1.6);front.position.set(12,9,16);front.target.position.set(0,0,-20);sz.add(front,front.target,new THREE.HemisphereLight('#c9735a','#4a3630',.7));
  const c=Object.assign(document.createElement('canvas'),{width:64,height:64}),g=c.getContext('2d'),v=g.createRadialGradient(32,32,2,32,32,31);v.addColorStop(0,'rgba(255,255,255,.55)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);
  for(let i=0;i<46;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,color:'#9a7763',transparent:true,opacity:0,depthWrite:false}));s.visible=false;sz.add(s);staub.push({s,t:1,v:new THREE.Vector3()})}}
 /* die eigene Truppe, Einheiten mit General zuerst; Leute zu Fuß und Geschütze ohne eigenes Fahrwerk fahren nicht mit */
 function auf(st){zu();P.offen=true;document.body.classList.add('immenue');if(!hg)bauen();
  const alle=st?.trupp||[],wert=t=>(t.general?100:0)+(t.erf||0);jetListe=alle.filter(luft);
  /* eigene Einheiten zuerst; was dem Spieler fehlt, stellt die übrige Armee */
  liste=KOLONNE.map(([art,klasse])=>{if(art==='laster')return{art,stufen:[0,0,0],name:'Lastwagen mit Truppen'};
   const u=alle.filter(t=>t.art===art&&!t.alt&&(klasse===undefined?!['panzerjaeger','artillerie','flak'].includes(art)||t.stufen?.[2]:t.klasse===klasse)).sort((a,b)=>wert(b)-wert(a))[0];
   return klasse===3&&!u?.general?null:u||{art,stufen:[2,2,2],klasse:klasse||0,erf:1,st:10}}).filter(Boolean);
  if(!jetListe.length)jetListe=[{art:'jaeger',stufen:[0,0,0],klasse:0,erf:1,st:10}];
  naechste=0;zug=[];jetUhr=5;schild='';for(let s=8;s<WEIT;s+=ABSTAND)zug.push({s,b:null,u:null});}
 function raus(e){if(e.b)sz.remove(e.b.g);e.b=null}
 function zu(){if(!P.offen)return;P.offen=false;FAHRT.value=0;document.body.classList.remove('immenue');zug.forEach(raus);jets.forEach(raus);zug=[];jets=[];for(const f of staub){f.t=1;f.s.visible=false}ren.autoClear=true}
 /* Fahrzeuge ohne die Leute, die sonst daneben knien */const leer=new Map();
 function fahrzeug(u){if(luft(u))return baue(u);let g;if(klassig(u))g=baue(u).g;else{const k=[u.art,u.stufen].join();if(!leer.has(k))leer.set(k,u.art==='laster'?truppenlaster():leereMannschaft(bauart(u),u.stufen,false).g);g=leer.get(k).clone(true)}g.scale.setScalar(massstab(u));return{g}}
 function stelle(u){const b=fahrzeug(u);b.g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});sz.add(b.g);return b}
 function wolke(o){const f=staub.find(f=>f.t>=1);if(!f)return;f.t=0;f.s.visible=true;f.s.position.copy(o);f.s.position.x+=(Math.random()-.5)*2.4;f.s.position.z+=(Math.random()-.5)*2.4;f.s.position.y=.3;f.v.set(-.5+Math.random()*.4,.35+Math.random()*.3,-.3)}
 function bild(dt){uhr+=dt;FAHRT.value+=TEMPO*dt;
  const gr=ren.getSize(new THREE.Vector2()),a=gr.x/gr.y,h=Math.min(SICHT/a,UNTEN),w=h*a,x1=BB,x0=x1-w,y1=UNTEN,y0=y1-h;
  Object.assign(ortho,{left:x0,right:x1,top:-y0,bottom:-y1});ortho.updateProjectionMatrix();
  const n=.5;cam.projectionMatrix.makePerspective((x0-MITTE)/F*n,(x1-MITTE)/F*n,(HORIZONT-y0)/F*n,(HORIZONT-y1)/F*n,n,300,cam.coordinateSystem);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  for(const f of figuren){f.m.position.y=f.y+Math.sin(uhr*takt(1.5*f.f)+f.t)*.22-.6;f.m.position.x=f.x+Math.sin(uhr*takt(.6*f.f)+f.t*2)*.35;f.m.rotation.z=f.w+Math.sin(uhr*takt(.5*f.f)+f.t)*.006}
  /* höchstens ein neues Fahrzeug je Bild, damit nichts ruckelt */
  let neu=true,vorn=null;for(const e of zug){e.s-=TEMPO*dt;if(!e.b&&neu){neu=false;e.u=liste[naechste++%liste.length];e.b=stelle(e.u);e.b.g.rotation.y=-Math.atan2(-weg.z,-weg.x)}
   if(!e.b)continue;const g=e.b.g;g.position.copy(NAH).addScaledVector(weg,e.s);g.position.y=Math.sin(uhr*takt(9)+e.s*2)*.012;g.rotation.z=Math.sin(uhr*takt(5)+e.s)*.0035;if(e.s<46&&Math.random()<dt*2.6)wolke(g.position.clone().addScaledVector(weg,1.8));if(e.s>-2&&e.s<9&&(!vorn||e.s<vorn.s))vorn=e}
  if(zug.length&&zug[0].s<-11){raus(zug.shift());zug.push({s:zug.at(-1).s+ABSTAND,b:null,u:null})}
  if(vorn){const u=vorn.u,t=name(u)+(u.general?', geführt von '+u.general.name:'');if(t!==schild){schild=t;document.getElementById('mParade').textContent=t}}
  jetUhr-=dt;if(jetUhr<0&&!jets.length){jetUhr=schleife?jetUhr+schleife/3:22;flug++;for(let i=0;i<3;i++){const b=stelle(jetListe[(schleife&&i<1?flug:i)%jetListe.length]);b.g.position.set(-62-(i?8:0),17+(i===1?1.2:0),-75+(i===1?-7:i===2?6:0));if(b.rad)b.rad.visible=false;jets.push({b})}}
  for(const j of jets){j.b.g.position.x+=dt*34;}if(jets.length&&jets.every(j=>j.b.g.position.x>70)){jets.forEach(raus);jets=[]}
  for(const f of staub){if(f.t>=1)continue;f.t+=dt/2.4;if(f.t>=1){f.s.visible=false;continue}f.s.position.addScaledVector(f.v,dt);f.s.scale.setScalar(1.2+f.t*3.4);f.s.material.opacity=.3*(1-f.t)*Math.min(1,f.t*6)}
  ren.autoClear=false;ren.clear();ren.render(hg,ortho);ren.clearDepth();ren.render(sz,cam);ren.autoClear=true}
 return P}
