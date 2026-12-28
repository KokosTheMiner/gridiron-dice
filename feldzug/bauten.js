/* Was im Gefecht gebaut wird: Schanzen, Pontonbrücke, Artillerie-Bunker. Dazu Regen als Bild. */
import * as THREE from 'three';
import {netz,M,rohr,verschmelze} from './einheiten.js';
import {mitDecke} from './gelaende.js';
import {WASSER,hoehe} from './karte.js';
const kist=(a,b,c)=>new THREE.BoxGeometry(a,b,c),stoff=(f,r=1,m=0)=>mitDecke(M(f,r,m).clone());
const SACK=[stoff('#8d7f5c'),stoff('#7d7050'),stoff('#978963')],ERDE=stoff('#5b4933'),BRETT=stoff('#7a6647'),KAHN=stoff('#46503c',.7,.3),EISEN=stoff('#4a4f50',.55,.6),BETON=[stoff('#85847a'),stoff('#767a80')],DUNKEL=stoff('#15171a',.8,.2),NETZ=stoff('#4d5a34');
let saat=5;const zz=()=>(saat=(saat*16807)%2147483647)/2147483647,sackForm=new THREE.SphereGeometry(1,8,6);
/* ein Bogen aus Sandsäcken mit Erdwall davor; r ist der Radius der Einheit */
const schanzen=new Map();
export function schanze(r){const k=Math.round(r*4);if(!schanzen.has(k)){saat=5+k;const G=new THREE.Group(),R=r+.75,auf=2.15;for(let a=-auf;a<=auf;a+=.13){const h=.42+zz()*.16,m=netz(G,sackForm.clone(),ERDE,Math.cos(a)*(R+.55),.05,Math.sin(a)*(R+.55),0,-a,0);m.scale.set(.75,h,.62)}
  for(let l=0;l<3;l++)for(let a=-auf+l*.08;a<=auf-l*.08;a+=.62/R){const b=a+(l%2)*.3/R,m=netz(G,sackForm.clone(),SACK[Math.floor(zz()*3)],Math.cos(b)*(R-l*.06),.2+l*.27,Math.sin(b)*(R-l*.06),0,-b+(zz()-.5)*.15,0);m.scale.set(.25,.17,.37)}
  schanzen.set(k,verschmelze(G))}return schanzen.get(k).clone(true)}
/* Schwimmkähne mit Bohlen, Rampen reichen bis ans Ufer */
export function ponton([x,z,w,l,b]){const G=new THREE.Group(),y=WASSER+.68;G.position.set(x,0,z);G.rotation.y=w;const n=Math.round(l*2/.5);for(let i=0;i<n;i++){const u=(i+.5)/n*2*l-l,c=Math.cos(w),s=Math.sin(w),o=v=>Math.max(y,...[-b,-b/2,0,b/2,b].map(q=>hoehe(x+v*c+q*s,z-v*s+q*c)+.06));netz(G,kist(.47,.14,2*b),BRETT,u,o(u),0,0,0,Math.atan2(o(u+.3)-o(u-.3),.6))}
 for(let u=-4.8;u<=4.9;u+=2.4){netz(G,kist(1.25,.75,2*b+1.8),KAHN,u,WASSER+.18,0);for(const q of[1,-1]){netz(G,new THREE.CylinderGeometry(.625,.625,.75,16,1,false,q>0?-Math.PI/2:Math.PI/2,Math.PI),KAHN,u,WASSER+.18,q*(b+.9));netz(G,kist(.12,.5,.12),EISEN,u,y+.3,q*(b-.1))}}
 for(const q of[1,-1]){netz(G,kist(12.6,.2,.22),EISEN,0,y+.02,q*(b-.1));netz(G,rohr(.035,.035,10,6),EISEN,0,y+.52,q*(b-.1),0,0,Math.PI/2)}
 verschmelze(G);return G}
/* Betonklotz mit schrägen Wänden, drehbarer Geschützkuppel und Tarnnetz */
export function bunker(feind){const G=new THREE.Group(),B=BETON[feind?1:0],T=new THREE.Group();const s=new THREE.CylinderGeometry(3.1,4.1,1.7,8,1);s.rotateY(Math.PI/8);netz(G,s,B,0,.75,0);const d=new THREE.CylinderGeometry(3.25,3.25,.3,8);d.rotateY(Math.PI/8);netz(G,d,B,0,1.7,0);
 for(const a of[0,1.2,-1.2]){netz(G,kist(.3,.32,1.3),DUNKEL,Math.cos(a)*3.42,1.05,Math.sin(a)*3.42,0,-a,0)}netz(G,kist(.35,1.2,.9),EISEN,-3.45,.65,0,0,0,-.2);
 for(let i=0;i<30;i++){const a=i/30*6.283;if(Math.abs(a-Math.PI)<.35)continue;const m=netz(G,sackForm.clone(),SACK[i%3],Math.cos(a)*4.25,.2,Math.sin(a)*4.25,0,-a,0);m.scale.set(.32,.24,.5)}for(let i=0;i<9;i++){const m=netz(G,sackForm.clone(),NETZ,-1.2-zz()*1.5,1.85,(zz()-.5)*4.4);m.scale.set(.6+zz()*.4,.16,.6+zz()*.4)}
 T.position.set(.3,1.85,0);G.add(T);netz(T,new THREE.SphereGeometry(1.75,24,10,0,6.284,0,1.45),feind?BETON[1]:KAHN,0,-.1,0).scale.y=.72;netz(T,new THREE.CylinderGeometry(1.85,1.95,.25,24),EISEN,0,0,0);netz(T,kist(.7,.75,.9),EISEN,1.35,.5,0,0,0,.25);
 const R=new THREE.Group();R.position.set(1.4,.6,0);R.rotation.z=.32;T.add(R);netz(R,rohr(.19,.24,3.4,18),EISEN,1.7,0,0,0,0,-Math.PI/2);netz(R,rohr(.29,.29,.5,18),EISEN,3.3,0,0,0,0,-Math.PI/2);netz(R,rohr(.3,.3,.9,18),KAHN,.5,0,0,0,0,-Math.PI/2);
 const f=netz(T,kist(.05,1.7,.05),EISEN,-1.1,1.6,.5);f.castShadow=true;netz(T,kist(.8,.42,.03),stoff(feind?'#3b6fc4':'#c23a22'),-1.5,2.2,.5);
 verschmelze(G,[T,R]);R.userData={x:1.4,ende:3.5,hoch:0};G.userData={turm:T,rohre:[R]};return G}
/* Regenstriche rund um den Blickpunkt */
export function regen(){const H=44,n=4200,p=new Float32Array(n*12);for(let i=0;i<n;i++){const x=(zz()-.5)*150,z=(zz()-.5)*150,y=zz()*H,l=1+zz()*1.3;for(const k of[0,1])p.set([x,y+k*H,z,x+l*.12,y+k*H+l,z],i*12+k*6)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#c3d2dc',transparent:true,opacity:0,depthWrite:false,fog:false}));m.frustumCulled=false;m.visible=false;return{m,bild(k,t,um,stark=0){m.visible=k>.02;g.setDrawRange(0,Math.round(n*(2/3+stark/3))*2);m.material.opacity=.46*k+.4*stark;m.position.set(um.x,-((t*62)%H)-4,um.z)}}}

/* Minenfeld: halb eingegrabene Tellerminen, zwei Warnschilder */
const SCHILD=stoff('#c9b23a'),MINE=stoff('#3c4236',.6,.4);
export function minenfeld(x,z){const G=new THREE.Group();G.position.set(x,0,z);const da=(a,b)=>hoehe(x+a,z+b);for(let i=0;i<9;i++){const w=i?i*.785:0,r=i?2+(i%2)*1.1:0,a=Math.cos(w)*r,b=Math.sin(w)*r;netz(G,new THREE.CylinderGeometry(.62,.72,.1,12),ERDE,a,da(a,b)+.04,b);netz(G,new THREE.CylinderGeometry(.36,.4,.16,12),MINE,a,da(a,b)+.12,b);netz(G,new THREE.CylinderGeometry(.13,.13,.1,8),DUNKEL,a,da(a,b)+.23,b)}
 for(const[a,b]of[[-3.4,2.6],[3.4,-2.6]]){netz(G,kist(.09,1.3,.09),BRETT,a,da(a,b)+.65,b);netz(G,kist(.95,.6,.06),SCHILD,a,da(a,b)+1.25,b+.05);netz(G,kist(.5,.09,.08),DUNKEL,a,da(a,b)+1.25,b+.05,0,0,.7);netz(G,kist(.5,.09,.08),DUNKEL,a,da(a,b)+1.25,b+.05,0,0,-.7)}
 return verschmelze(G)||G}

/* Reihe kleiner Fahnen als Markierung am Boden */
export function fahnen(l,farbe){const G=new THREE.Group(),T=new THREE.MeshStandardMaterial({color:farbe,emissive:farbe,emissiveIntensity:.35,roughness:.8,side:THREE.DoubleSide});for(const[x,z]of l){const y=hoehe(x,z);netz(G,new THREE.CylinderGeometry(.07,.07,3.4,6),BRETT,x,y+1.7,z);netz(G,new THREE.PlaneGeometry(1.7,1),T,x+.88,y+2.85,z)}return verschmelze(G)||G}
