/* Fünf Panzerstufen nach Bildvorlage: Leicht, Mittel, Schwer, Sturm, Mammut. Vorne ist +x, y ist oben. Alle Bleche sind abgeschrägte Körper, deren Kanten heller (abgewetzt) sind. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {leinwand,fleck,zz,saatSetzen} from './einheiten.js';
/* Kopie aus echtzeit/panzer.js für Feldzug: Räder und Ketten können laufen */
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

/* ---------- Oberflächen ---------- */
const KACHEL=4.2;
function tarnung(f){saatSetzen(f?91:37);const F=f?['#6d757a','#4a535a','#8d9594','#30373d']:['#62654a','#495037','#777052','#51463a'];return leinwand(1024,(g,n)=>{g.fillStyle=F[0];g.fillRect(0,0,n,n);
 g.filter='blur(2px)';for(let i=0;i<20;i++)fleck(g,n,zz()*n,zz()*n,40+zz()*50,F[1],2.1);for(let i=0;i<13;i++)fleck(g,n,zz()*n,zz()*n,26+zz()*36,F[2],2);for(let i=0;i<14;i++)fleck(g,n,zz()*n,zz()*n,18+zz()*30,F[3],2.3);
 g.filter='blur(16px)';for(let i=0;i<60;i++)fleck(g,n,zz()*n,zz()*n,30+zz()*80,i%2?'rgba(34,28,18,.2)':'rgba(190,178,146,.12)');g.filter='none';
 for(let i=0;i<16000;i++){g.fillStyle=zz()>.5?'rgba(255,245,215,.06)':'rgba(14,12,6,.09)';const s=1+zz()*3;g.fillRect(zz()*n,zz()*n,s,s)}
 /* Regenschlieren, Kratzer, abgeplatzter Lack */
 for(let i=0;i<120;i++){const x=zz()*n,y=zz()*n,l=30+zz()*110,v=g.createLinearGradient(0,y,0,y+l);v.addColorStop(0,'rgba(44,30,16,.26)');v.addColorStop(1,'rgba(44,30,16,0)');g.fillStyle=v;g.fillRect(x,y,2+zz()*4,l)}
 for(let i=0;i<150;i++){g.strokeStyle=zz()>.4?'rgba(172,166,146,.4)':'rgba(25,20,14,.45)';g.lineWidth=.6+zz();g.beginPath();const x=zz()*n,y=zz()*n;g.moveTo(x,y);g.lineTo(x+(zz()-.5)*46,y+(zz()-.5)*16);g.stroke()}
 for(let i=0;i<110;i++)fleck(g,n,zz()*n,zz()*n,1.5+zz()*3.5,zz()>.5?'rgba(52,38,26,.8)':'rgba(128,122,108,.65)',1.6)})}
/* Höhenbild in Normalenkarte umrechnen: raues Gussblech mit Dellen */
const luft=()=>new Promise(r=>setTimeout(r,8));
async function relief(n,staerke,mal){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#808080';g.fillRect(0,0,n,n);await luft();mal(g,n);await luft();const h=g.getImageData(0,0,n,n).data,o=g.createImageData(n,n),H=(x,y)=>h[(((y+n)%n)*n+(x+n)%n)*4];
 for(let y=0;y<n;y++){if(y%128===127)await luft();for(let x=0;x<n;x++){const a=(H(x-1,y)-H(x+1,y))*staerke/255,b=(H(x,y+1)-H(x,y-1))*staerke/255,l=Math.hypot(a,b,1),i=(y*n+x)*4;o.data[i]=(a/l+1)*127.5;o.data[i+1]=(-b/l+1)*127.5;o.data[i+2]=(1/l+1)*127.5;o.data[i+3]=255}}
 g.putImageData(o,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
/* zwischen den großen Bildern Luft holen, damit der Paradefilm weiterläuft; die Reihenfolge des Zufalls bleibt gleich */
saatSetzen(5);
const GUSS=await relief(512,2.6,(g,n)=>{for(let i=0;i<9000;i++){const v=zz()*255|0;g.fillStyle=`rgba(${v},${v},${v},.13)`;const s=1+zz()*4;g.fillRect(zz()*n,zz()*n,s,s)}g.filter='blur(5px)';for(let i=0;i<34;i++)fleck(g,n,zz()*n,zz()*n,8+zz()*26,zz()>.5?'rgba(255,255,255,.2)':'rgba(0,0,0,.2)');g.filter='none'});
await luft();const RAU=leinwand(512,(g,n)=>{g.fillStyle='rgb(0,184,40)';g.fillRect(0,0,n,n);g.filter='blur(6px)';for(let i=0;i<60;i++)fleck(g,n,zz()*n,zz()*n,14+zz()*50,zz()>.5?'rgba(0,120,110,.45)':'rgba(0,235,20,.45)');g.filter='none'});RAU.colorSpace=THREE.NoColorSpace;
const stoff=(c,r,m,mehr={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,vertexColors:true,...mehr});
await luft();const TARN=[tarnung(0)];await luft();TARN.push(tarnung(1));
const LACK=[0,1].map(f=>stoff('#ffffff',1,1,{map:TARN[f],normalMap:GUSS,normalScale:new THREE.Vector2(.55,.55),roughnessMap:RAU,metalnessMap:RAU}));
const STAHL=stoff('#5b5a55',.5,.7,{normalMap:GUSS}),KETTE=stoff('#4f4840',.72,.5,{normalMap:GUSS}),GUMMI=stoff('#24241f',.95,0),DUNKEL=stoff('#121310',.9,.1),ROST=stoff('#5d4230',.95,.25,{normalMap:GUSS}),SCHILD=stoff('#857c69',.7,.3,{normalMap:GUSS,map:leinwand(512,(g,n)=>{g.fillStyle='#d6d0c2';g.fillRect(0,0,n,n);for(let i=0;i<70;i++)fleck(g,n,zz()*n,zz()*n,8+zz()*42,zz()>.6?'rgba(108,66,36,.3)':'rgba(70,66,58,.35)',1.8);for(let i=0;i<260;i++){g.fillStyle=zz()>.5?'rgba(255,250,235,.4)':'rgba(40,30,20,.35)';g.fillRect(zz()*n,zz()*n,1+zz()*2,20+zz()*90)}})}),
 WEISS=stoff('#cfccc0',.55,.1),ROT=stoff('#a5301f',.5,.1),PLANE=stoff('#5b5a42',.95,0),SCHUESSEL=stoff('#54573f',.8,.1,{side:2}),GLAS=stoff('#1c2b30',.12,.6),LICHT=new THREE.MeshStandardMaterial({color:'#fff3d0',emissive:'#ffd58a',emissiveIntensity:1.9}),MESSING=stoff('#9a7c3c',.45,.8);
const TEAM=[stoff('#94301f',.7,.15,{side:2}),stoff('#2f5796',.7,.15,{side:2})];

/* ---------- Laufende Räder und Ketten ---------- */
/* Gefahrener Weg, für alle Fahrzeuge gemeinsam; bei 0 steht alles still. Rad: lauf = 1, Mitte x, Mitte y, Halbmesser. Kettenglied: lauf = 2, Ort x, Ort y, Gliedabstand; schritt = Weg und Drehung bis zum Platz des nächsten Glieds */
export const FAHRT={value:0};
export const LAUF=`attribute vec4 lauf;attribute vec3 schritt;uniform float fahrt;
vec3 laufWert(){float d=fahrt/length(modelMatrix[0].xyz);if(lauf.x>1.5){float f=fract(d/lauf.w);return vec3(schritt.xy*f,schritt.z*f);}return vec3(0.,0.,lauf.x>.5?-d/lauf.w:0.);}
vec2 laufDreh(vec2 p,float w){float c=cos(w),s=sin(w);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
`;
function laeuft(s){s.uniforms.fahrt=FAHRT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+LAUF).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 lw=laufWert();if(lauf.x>.5)objectNormal.xy=laufDreh(objectNormal.xy,lw.z);').replace('#include <begin_vertex>','#include <begin_vertex>\nif(lauf.x>.5)transformed.xy=laufDreh(transformed.xy-lauf.yz,lw.z)+lauf.yz+lw.xy;')}
for(const m of[...LACK,STAHL,KETTE,GUMMI])m.onBeforeCompile=laeuft;
/* alles, was seit dem Kind Nummer ab an G hängt, dreht sich um x, y */
export const dreht=(G,ab,x,y,r)=>{for(const o of G.children.slice(ab))if(!o.userData.lauf)o.userData.lauf={art:1,x,y,r,von:G}};
/* Laufdaten eines Bauteils in Werte je Eckpunkt umrechnen */
function laufDaten(g,l,inv){const n=g.attributes.position.count,a=new Float32Array(n*4),b=new Float32Array(n*3);if(l){const M=inv.clone().multiply(l.von.matrixWorld),p=V(l.x,l.y,0).applyMatrix4(M),k=M.getMaxScaleOnAxis(),w=[l.art,p.x,p.y,l.r*k],s=[(l.dx||0)*k,(l.dy||0)*k,l.dw||0];for(let i=0;i<n;i++){a.set(w,i*4);b.set(s,i*3)}}g.setAttribute('lauf',new THREE.BufferAttribute(a,4));g.setAttribute('schritt',new THREE.BufferAttribute(b,3))}

/* ---------- Bausteine ---------- */
const HELL=[1.42,1.38,1.28];
/* Konvexer Körper aus Punkten mit abgeschrägten Kanten (b): Flächen suchen, Ecken nach innen rücken, Fasen und Ecken füllen */
/* Gleiche Körper nur einmal berechnen: beim Ausbau ändert sich immer nur ein Teil der Einheit */
const KOERPER=new Map();
function block(P,b=.03,kante=HELL){let k=b+'|'+kante;for(const p of P)k+='|'+Math.round(p.x*1e4)+','+Math.round(p.y*1e4)+','+Math.round(p.z*1e4);let g=KOERPER.get(k);if(!g)KOERPER.set(k,g=blockNeu(P,b,kante));return g}
function blockNeu(P,b,kante){const n=P.length,F=[],eps=1e-4;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){const N=P[j].clone().sub(P[i]).cross(P[k].clone().sub(P[i]));if(N.length()<1e-7)continue;N.normalize();let d=N.dot(P[i]),plus=0,minus=0;for(const p of P){const e=N.dot(p)-d;if(e>eps)plus++;else if(e<-eps)minus++}if(plus&&minus)continue;if(plus){N.negate();d=-d}if(F.some(f=>f.N.dot(N)>.99999&&Math.abs(f.d-d)<1e-3))continue;
   const ids=[];P.forEach((p,q)=>{if(Math.abs(N.dot(p)-d)<=eps*5)ids.push(q)});const m=ids.reduce((s,q)=>s.add(P[q]),V(0,0,0)).multiplyScalar(1/ids.length),u=P[ids[0]].clone().sub(m).normalize(),w=N.clone().cross(u);ids.sort((x,y)=>{const a=P[x].clone().sub(m),c=P[y].clone().sub(m);return Math.atan2(a.dot(w),a.dot(u))-Math.atan2(c.dot(w),c.dot(u))});
   /* Punkte auf einer Kante weglassen */
   const l=ids.filter((q,t)=>{const a=P[ids[(t+ids.length-1)%ids.length]],c=P[ids[(t+1)%ids.length]];return P[q].clone().sub(a).cross(c.clone().sub(P[q])).length()>1e-5});F.push({N,d,l,m})}
 const pos=[],col=[];const tri=(a,c,e,N,f)=>{const q=c.clone().sub(a).cross(e.clone().sub(a)).dot(N)<0?[a,e,c]:[a,c,e];for(const p of q){pos.push(p.x,p.y,p.z);col.push(...f)}};
 for(const f of F){f.i=new Map();const L=f.l.length;f.l.forEach((q,t)=>{const p=P[q],a=P[f.l[(t+L-1)%L]],c=P[f.l[(t+1)%L]],e1=p.clone().sub(a),e2=c.clone().sub(p),l1=e1.length(),l2=e2.length();e1.normalize();e2.normalize();const s=Math.max(.25,e1.clone().cross(e2).length()),r=Math.min(b/s,l1*.42,l2*.42);f.i.set(q,p.clone().addScaledVector(e2,r).addScaledVector(e1,-r))});const v=f.l.map(q=>f.i.get(q));for(let t=1;t<L-1;t++)tri(v[0],v[t],v[t+1],f.N,[1,1,1])}
 const mitte=P.reduce((s,p)=>s.add(p),V(0,0,0)).multiplyScalar(1/n);
 for(let x=0;x<F.length;x++)for(let y=x+1;y<F.length;y++){const g=F[x].l.filter(q=>F[y].i.has(q));if(g.length!==2)continue;const[a,c]=g,N=F[x].N.clone().add(F[y].N);tri(F[x].i.get(a),F[x].i.get(c),F[y].i.get(c),N,kante);tri(F[x].i.get(a),F[y].i.get(c),F[y].i.get(a),N,kante)}
 P.forEach((p,q)=>{const v=F.filter(f=>f.i.has(q));if(v.length<3)return;const N=v.reduce((s,f)=>s.add(f.N),V(0,0,0)).normalize(),m=v.reduce((s,f)=>s.add(f.i.get(q)),V(0,0,0)).multiplyScalar(1/v.length),u=v[0].i.get(q).clone().sub(m),w=N.clone().cross(u),o=v.map(f=>f.i.get(q)).sort((a,c)=>{const A=a.clone().sub(m),C=c.clone().sub(m);return Math.atan2(A.dot(w),A.dot(u))-Math.atan2(C.dot(w),C.dot(u))});for(let t=1;t<o.length-1;t++)tri(o[0],o[t],o[t+1],N,kante)});
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('color',new THREE.Float32BufferAttribute(col,3));G.computeVertexNormals();return G}
const acht=(a,b,c)=>{const l=[];for(const x of[-a/2,a/2])for(const y of[-b/2,b/2])for(const z of[-c/2,c/2])l.push(V(x,y,z));return l};
/* Farbe und Oberflächenlage ergänzen, damit alles zusammengefasst werden kann */
function fertig(g){if(g.index)g=g.toNonIndexed();const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);if(!g.attributes.color)g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3));
 for(let i=0;i<p.count;i+=3){let a=0,b=0,c=0;for(let k=0;k<3;k++){a+=n.getX(i+k);b+=n.getY(i+k);c+=n.getZ(i+k)}a=Math.abs(a);b=Math.abs(b);c=Math.abs(c);for(let k=i;k<i+3;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),[u,v]=b>=a&&b>=c?[x,z]:a>=c?[z,y]:[x,y];uv[k*2]=u/KACHEL;uv[k*2+1]=v/KACHEL}}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));for(const k in g.attributes)if(!['position','normal','color','uv'].includes(k))g.deleteAttribute(k);return g}
function setz(e,g,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);e.add(m);return m}
const q=(e,mat,a,b,c,x,y,z,rx=0,ry=0,rz=0,f)=>setz(e,block(acht(a,b,c),f??Math.min(.03,Math.min(a,b,c)*.2)),mat,x,y,z,rx,ry,rz);
const kl=(e,mat,a,b,c,x,y,z,ry=0)=>setz(e,new THREE.BoxGeometry(a,b,c),mat,x,y,z,0,ry,0);
const form=(e,mat,pkt,f=.04)=>setz(e,block(pkt.map(p=>V(...p)),f),mat);
/* Drehkörper entlang x: Liste [x, Radius] */
const dreh=(e,mat,l,x,y,z,s=28,ry=0,rz=0)=>setz(e,new THREE.LatheGeometry(l.map(([a,r])=>new THREE.Vector2(r,a)),s).rotateZ(-Math.PI/2),mat,x,y,z,0,ry,rz);
const rund=(e,mat,r1,r2,h,x,y,z,s=24,rx=0,ry=0,rz=0)=>setz(e,new THREE.CylinderGeometry(r1,r2,h,s),mat,x,y,z,rx,ry,rz);
function stab(e,mat,a,b,r,s=10){const A=V(...a),B=V(...b),m=rund(e,mat,r,r,A.distanceTo(B),0,0,0,s);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize());return m}
function niete(e,l,r=.032,mat=STAHL){for(const p of l)setz(e,new THREE.SphereGeometry(r,6,3,0,6.283,0,1.7),mat,...p)}
/* Platten in einem Raster auf eine schräge Fläche ABCD legen (A→B waagrecht, A→D nach oben) */
function kacheln(e,mat,A,B,C,D,nx,ny,dick,luft=.03,fase=.02,ab=0){[A,B,C,D]=[A,B,C,D].map(p=>V(...p));const N=B.clone().sub(A).cross(D.clone().sub(A)).normalize(),lx=A.distanceTo(B)/nx,ly=A.distanceTo(D)/ny,P=(u,v)=>A.clone().lerp(B,u).lerp(D.clone().lerp(C,u),v);
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=luft/2/lx,b=luft/2/ly,l=[];for(const u of[(i+a)/nx,(i+1-a)/nx])for(const v of[(j+b)/ny,(j+1-b)/ny]){const p=P(u,v);l.push(p.clone().addScaledVector(N,ab),p.addScaledVector(N,ab+dick))}setz(e,block(l,fase),mat)}return N}
function fassen(G,frei){G.updateMatrixWorld(true);for(const k of[G,...frei]){const topf=new Map(),weg=[],inv=k.matrixWorld.clone().invert();k.traverse(o=>{if(!o.isMesh||o.userData.lose)return;let p=o.parent;while(p!==k&&!frei.includes(p)&&p!==G)p=p.parent;if(p!==k)return;const g=fertig(o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld));if(!topf.has(o.material))topf.set(o.material,[]);topf.get(o.material).push({g,l:o.userData.lauf||o.parent.userData.lauf});weg.push(o)});
  weg.forEach(o=>o.removeFromParent());for(const[m,t]of topf){if(t.some(e=>e.l))for(const e of t)laufDaten(e.g,e.l,inv);const g=mergeGeometries(t.map(e=>e.g)),lf=g.attributes.lauf;
   /* Staub und Schlamm: unten bräunlich dunkler */
   if(k===G){const p=g.attributes.position,c=g.attributes.color;for(let i=0;i<p.count;i++){const t=Math.min(1,Math.max(0,((lf?.getX(i)>1?.45:lf?.getX(i)>0?lf.getZ(i):p.getY(i))-.1)/1.5)),s=.62+.38*t;c.setXYZ(i,c.getX(i)*(s+.1*(1-t)),c.getY(i)*s,c.getZ(i)*(s-.1*(1-t)))}}
   const n=new THREE.Mesh(g,m);n.castShadow=n.receiveShadow=true;k.add(n)}}
 const leer=[];G.traverse(o=>{if(o!==G&&!frei.includes(o)&&!o.isMesh&&!o.children.length)leer.push(o)});leer.forEach(o=>o.removeFromParent())}

/* ---------- Kettenlaufwerk: eines von vieren ---------- */
function raupe(G,L,x0,z0,s,hl,kb,r,raeder,ky=.86,kr2=.33){const z=s*z0,k=[[hl-.32,ky,kr2],[-hl+.32,ky-.04,kr2-.02]],sp=2*(hl-.57)/(raeder-1);for(let i=0;i<raeder;i++)k.push([.57-hl+i*sp,r+.08,r]);
 /* Hülle um alle Räder */
 const pk=[];for(const[x,y,w]of k)for(let i=0;i<36;i++){const a=i/36*6.2832;pk.push([x+Math.cos(a)*(w+.05),y+Math.sin(a)*(w+.05)])}pk.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const kr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),halb=l=>{const h=[];for(const p of l){while(h.length>1&&kr(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();return h},H=[...halb(pk),...halb([...pk].reverse())];
 let ges=0;const seg=H.map((a,i)=>{const b=H[(i+1)%H.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);ges+=d;return[a,b,d]}),n=Math.round(ges/.2),kette=[];let si=0,acc=0;
 for(let i=0;i<n;i++){const d=i*ges/n;while(d>acc+seg[si][2]){acc+=seg[si][2];si++}const[a,b,l]=seg[si],t=(d-acc)/l,w=Math.atan2(b[1]-a[1],b[0]-a[0]),x=x0+a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,g=new THREE.Group();g.position.set(x,y,z);g.rotation.z=w;G.add(g);kette.push({g,x,y,w});
  kl(g,KETTE,.17,.06,kb,0,0,0);kl(g,KETTE,.06,.075,kb*.42,.02,-.055,kb*.26,.28);kl(g,KETTE,.06,.075,kb*.42,.02,-.055,-kb*.26,-.28);for(const e of[1,-1])kl(g,STAHL,.09,.09,.07,.09,0,e*kb*.49)}
 /* das Fahrzeug fährt nach +x, die Kette läuft unten nach hinten: jedes Glied rückt auf den Platz seines Vorgängers */
 kette.forEach((e,i)=>{const v=kette[(i+n-1)%n];e.g.userData.lauf={art:2,x:e.x,y:e.y,r:ges/n,dx:v.x-e.x,dy:v.y-e.y,dw:Math.atan2(Math.sin(v.w-e.w),Math.cos(v.w-e.w)),von:G}});
 k.forEach(([x,y,w],i)=>{const X=x0+x,ab=G.children.length;if(i<2){rund(G,STAHL,w,w,kb*.5,X,y,z,14,Math.PI/2);for(let j=0;j<7;j++){const a=j*.898;q(G,STAHL,.1,.1,kb*.56,X+Math.cos(a)*w,y+Math.sin(a)*w,z,0,0,a)}}else rund(G,GUMMI,w,w,kb*.86,X,y,z,26,Math.PI/2);
  dreh(G,L,[[0,.01],[0,w*.78],[.05,w*.78],[.02,w*.68],[-.03,w*.6],[-.03,w*.4],[.05,w*.34],[.09,w*.3],[.1,.01]].map(([a,b])=>[a,b]),X,y,z+s*kb*.43,22,-s*Math.PI/2);
  for(let j=0;j<6;j++){const a=j*1.047;setz(G,new THREE.SphereGeometry(.03,6,5),STAHL,X+Math.cos(a)*w*.5,y+Math.sin(a)*w*.5,z+s*kb*.43-s*.01)}dreht(G,ab,X,y,w+.05)});
}
function laufwerk(G,L,x0,z0,s,vorn){const hl=1.5,kb=.98,z=s*z0;raupe(G,L,x0,z0,s,hl,kb,.35,4);
 /* Kasten über der Kette: vorne schräg, seitlich dicke Schürze */
 const i=s*(z0-.6),a=s*(z0+.62),v=vorn?1:0,xv=x0+hl+.22,xh=x0-hl-.16;
 form(G,L,[[xv,1.12,i],[xv,1.12,a],[xv-.05,1.34,i],[xv-.05,1.34,a-s*.05],[xv-(v?1.05:.5),1.86,i],[xv-(v?1.05:.5),1.86,a-s*.2],[xh+.35,1.86,i],[xh+.35,1.86,a-s*.2],[xh,1.45,i],[xh,1.45,a-s*.05],[xh,1.2,i],[xh,1.2,a]],.06);
 /* Schürzenplatten außen */
 const tl=(xv-xh-.5)/3;for(let j=0;j<3;j++){const x=xh+.25+tl*(j+.5);form(G,L,[[x-tl/2+.03,1.5,a],[x+tl/2-.03,1.5,a],[x-tl/2+.03,1.42,a+s*.12],[x+tl/2-.03,1.42,a+s*.12],[x-tl/2+.05,.72,a+s*.13],[x+tl/2-.05,.72,a+s*.13],[x-tl/2+.05,.72,a+s*.02],[x+tl/2-.05,.72,a+s*.02]],.035);niete(G,[[x-tl*.36,1.3,a+s*.13],[x+tl*.36,1.3,a+s*.13],[x-tl*.36,.86,a+s*.135],[x+tl*.36,.86,a+s*.135]],.036)}
 /* Schmutzfänger */
 q(G,GUMMI,.04,.24,kb*.96,vorn?xv-.02:xh+.02,1.06,z,0,0,vorn?.12:-.12);
 /* Deckel, Griffe und Fugen oben auf dem Kasten */
 const tx=vorn?x0-.45:x0+.25;q(G,L,.8,.05,.62,tx,1.88,z-s*.06);q(G,L,.5,.05,.62,tx+(vorn?-.75:.75),1.88,z-s*.06);for(const e of[-.28,.28])stab(G,STAHL,[tx+e-.07,1.93,z-s*.1],[tx+e+.07,1.93,z-s*.1],.018,6);niete(G,[[-.34,-.24],[.34,-.24],[-.34,.24],[.34,.24]].map(([a,b])=>[tx+a,1.91,z-s*.06+b]));
 if(vorn){kacheln(G,L,...(s>0?[[xv-.12,1.4,a-s*.14],[xv-.12,1.4,i+s*.72],[xv-.98,1.84,i+s*.72],[xv-.98,1.84,a-s*.26]]:[[xv-.12,1.4,i+s*.72],[xv-.12,1.4,a-s*.14],[xv-.98,1.84,a-s*.26],[xv-.98,1.84,i+s*.72]]),1,3,.06,.05,.02)}}

function rakete(e,x,y,z){dreh(e,WEISS,[[-.2,.115],[.34,.115],[.42,.108]],x,y,z,16);dreh(e,ROT,[[.42,.109],[.52,.095],[.62,.062],[.69,.02],[.7,.001]],x,y,z,16);dreh(e,ROT,[[.2,.118],[.25,.118]],x,y,z,16)}
function werfer(T,L,s){const W=new THREE.Group();W.position.set(-.35,1.28,s*1.98);W.rotation.z=.1;W.rotation.y=-s*.03;T.add(W);
 for(let r=0;r<3;r++)for(let c=0;c<2;c++){const y=(r-1)*.4,z=(c-.5)*.4;dreh(W,L,[[-.95,.02],[-.98,.13],[-.9,.17],[.72,.17],[.74,.185],[.86,.185],[.86,.14],[.4,.135]],0,y,z,20);dreh(W,DUNKEL,[[-.985,.09],[-.985,.001]],0,y,z,14);rakete(W,.62,y,z)}
 for(const x of[-.62,.02,.52]){q(W,STAHL,.08,1.3,.94,x,0,0,0,0,0,.02)}q(W,L,1.3,.1,.9,-.08,.68,0);q(W,L,1.3,.1,.9,-.08,-.68,0);q(W,L,.5,.42,.5,-.2,-.12,-s*.62);rund(W,STAHL,.17,.17,.6,-.2,-.12,-s*.7,18,Math.PI/2);stab(W,DUNKEL,[-.9,-.1,-s*.3],[-1.1,-.6,-s*.75],.03)}

function luke(T,L,x,y,z,r=.36){rund(T,L,r+.05,r+.12,.16,x,y+.06,z,28);rund(T,STAHL,r+.02,r+.02,.03,x,y+.15,z,28);rund(T,L,r-.02,r,.07,x,y+.19,z,24);q(T,STAHL,.08,.05,.3,x-r+.02,y+.23,z);stab(T,STAHL,[x+.1,y+.25,z-.1],[x+.1,y+.25,z+.1],.018);for(let i=0;i<8;i++){const a=i*.785+.39;q(T,GLAS,.05,.09,.16,x+Math.cos(a)*(r+.07),y+.12,z+Math.sin(a)*(r+.07),0,-a,0,.01)}}
function lampen(G,L,x,y,z,w=0){q(G,L,.24,.26,.66,x,y,z);for(let i=-1;i<2;i++){rund(G,STAHL,.095,.095,.06,x+.13,y,z+i*.2,18,0,0,Math.PI/2);rund(G,LICHT,.072,.072,.07,x+.135,y,z+i*.2,16,0,0,Math.PI/2)}q(G,L,.3,.03,.72,x+.05,y+.15,z)}

function raeumschild(G,L,x,k,kz){const B=new THREE.Group();B.position.set(x,.12,0);B.scale.set(k,k,kz);G.add(B);const p=[];for(let i=0;i<=10;i++){const t=i/10;p.push([.34*Math.pow(2*t-1,2)-.02,t*1.32])}const S=new THREE.Shape();p.forEach(([x,y],i)=>i?S.lineTo(x,y):S.moveTo(x,y));for(const[x,y]of[...p].reverse())S.lineTo(x-.11,y);S.closePath();const br=5.1;
  setz(B,new THREE.ExtrudeGeometry(S,{depth:br,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1}).translate(0,0,-br/2),SCHILD);q(B,SCHILD,.14,.14,br+.1,.27,1.33,0);q(B,STAHL,.16,.2,br,.31,.06,0,0,0,.5);
  for(let i=0;i<11;i++){const z=-2.4+i*.48;form(B,STAHL,[[.24,.22,z-.13],[.24,.22,z+.13],[.4,.2,z-.12],[.4,.2,z+.12],[.62,-.1,z-.06],[.62,-.1,z+.06],[.5,-.1,z-.06],[.5,-.1,z+.06]],.02)}
  for(const z of[-2.56,2.56])form(B,SCHILD,[[-.12,.05,z-.04],[-.12,.05,z+.04],[.5,.05,z-.04],[.5,.05,z+.04],[.42,1.3,z-.04],[.42,1.3,z+.04],[-.05,1.36,z-.04],[-.05,1.36,z+.04]],.02);
  for(const z of[-1.7,-.6,.6,1.7])q(B,L,.14,1.05,.12,-.14,.66,z);for(const z of[-1.15,1.15]){form(B,L,[[-.15,.2,z-.14],[-.15,.2,z+.14],[-.15,.55,z-.14],[-.15,.55,z+.14],[-1.1,.62,z-.12],[-1.1,.62,z+.12],[-1.1,.92,z-.12],[-1.1,.92,z+.12]],.03);stab(B,STAHL,[-.15,1.05,z],[-.75,1.15,z],.055);stab(B,L,[-.55,1.12,z],[-1.05,1.2,z],.09)}}
function mg(T,L,x,y,z){const M=new THREE.Group();M.position.set(x,y,z);M.rotation.z=.06;T.add(M);rund(M,STAHL,.05,.07,.34,0,.06,0,12);q(M,DUNKEL,.62,.15,.13,.05,.3,0);q(M,PLANE,.24,.24,.18,.06,.27,.17);dreh(M,DUNKEL,[[.3,.045],[.75,.045],[.76,.028],[1.25,.028],[1.26,.045],[1.36,.045],[1.36,.02]],0,.31,0,12);q(M,L,.05,.42,.6,.3,.34,0,0,0,-.18)}
function antenne(T,x,y,z,h){rund(T,DUNKEL,.05,.075,.18,x,y+.08,z,10);stab(T,DUNKEL,[x,y+.14,z],[x-.1,y+.14+h,z],.014,6)}
function wimpel(T,TF,x,y,z,k=1){const g=new THREE.PlaneGeometry(.95*k,.42*k,10,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i)/k+.475;p.setZ(i,Math.sin(a*6)*.06);p.setY(i,p.getY(i)*(1-a*.55))}g.rotateY(Math.PI);g.computeVertexNormals();setz(T,g,TF,x-.475*k,y,z)}
/* Rohr mit Blende; l streckt die Länge, d die Dicke */
function kanone(T,L,x,y,z,l,d){const r=new THREE.Group();r.position.set(x,y,z);r.scale.set(l,d,d);T.add(r);
  form(r,L,[[-.1,-.32,-.36],[-.1,-.32,.36],[-.1,.32,-.36],[-.1,.32,.36],[.5,-.2,-.22],[.5,-.2,.22],[.5,.2,-.22],[.5,.2,.22]],.06);
  dreh(r,L,[[.4,.2],[.95,.19],[.96,.165],[1.55,.158],[1.6,.215],[2.15,.215],[2.2,.155],[3.05,.142]],0,0,0,28);for(const x of[.98,1.25,1.5,2.45,2.75])dreh(r,STAHL,[[x-.02,.14],[x-.02,.178],[x+.02,.178],[x+.02,.14]],0,0,0,24);
  dreh(r,STAHL,[[3.02,.14],[3.05,.21],[3.18,.225],[3.2,.18],[3.25,.18],[3.27,.225],[3.48,.225],[3.52,.2],[3.52,.115],[2.95,.11]],0,0,0,28);dreh(r,DUNKEL,[[3.0,.112],[3.0,.001]],0,0,0,16); r.userData={x,ende:3.55};return r}

export function mammut(feind=false){saatSetzen(23);const f=feind?1:0,L=LACK[f],TF=TEAM[f],G=new THREE.Group();
 for(const s of[1,-1]){laufwerk(G,L,2.28,2.12,s,true);laufwerk(G,L,-2.3,2.12,s,false)}
 /* ---- Wanne ---- */
 const w=1.56;form(G,L,[[3.95,.95,w],[3.95,.95,-w],[3.2,.5,w],[3.2,.5,-w],[-3.6,.5,w],[-3.6,.5,-w],[-3.95,.95,w],[-3.95,.95,-w],[-3.85,1.92,w],[-3.85,1.92,-w],[2.15,1.98,w],[2.15,1.98,-w]],.07);
 q(G,L,1.3,1.0,4.5,0,1.4,0,0,0,0,.08);form(G,L,[[1.75,1.9,1.6],[1.75,1.9,-1.6],[-2.2,1.9,1.6],[-2.2,1.9,-1.6],[1.35,2.1,1.45],[1.35,2.1,-1.45],[-2.0,2.1,1.45],[-2.0,2.1,-1.45]],.04);/* Mittelstück zwischen den Laufwerken */
 for(const s of[1,-1]){q(G,L,1.5,.5,.32,0,1.42,s*2.36);for(let i=0;i<5;i++)q(G,DUNKEL,.16,.34,.04,-.52+i*.26,1.43,s*2.53,0,0,.25,.008);
  /* Leiter */
  for(const x of[.62,1.02])stab(G,STAHL,[x,.6,s*2.62],[x,1.85,s*2.5],.028);for(let i=0;i<5;i++)stab(G,STAHL,[.62,.7+i*.26,s*(2.61-i*.024)],[1.02,.7+i*.26,s*(2.61-i*.024)],.024)}
 /* Bug: Reaktivpanzerung, Fahrerluke, Haken */
 kacheln(G,L,[3.93,1.02,1.45],[3.93,1.02,-1.45],[2.62,1.76,-1.45],[2.62,1.76,1.45],6,3,.1,.045,.025);q(G,L,.85,.1,1.1,1.95,2.0,0,0,0,.02);for(const z of[-.3,0,.3])q(G,GLAS,.12,.12,.22,2.32,2.04,z);rund(G,L,.32,.36,.07,1.85,2.06,0,24);
 for(const s of[1,-1]){setz(G,new THREE.TorusGeometry(.13,.045,10,18),STAHL,3.98,.82,s*1.05,0,Math.PI/2);lampen(G,L,3.42,1.72,s*2.02);niete(G,[0,1,2,3,4,5].map(i=>[2.62-i*.18,1.89,s*2.62]))}
 /* Motordeck */
 q(G,L,2.2,.14,2.5,-2.6,1.98,0);for(const z of[-.62,.62])for(let i=0;i<11;i++)q(G,DUNKEL,.09,.05,1.02,-3.48+i*.165,2.06,z,0,0,.5,.008);for(const z of[-.62,.62]){q(G,L,1.95,.06,.06,-2.65,2.08,z+.56);q(G,L,1.95,.06,.06,-2.65,2.08,z-.56)}rund(G,L,.34,.38,.1,-1.35,2.04,.95,24);
 /* Heck: Auspuff, Gepäck, Reservefässer */
 for(const s of[1,-1]){dreh(G,ROST,[[-.5,.19],[.35,.19],[.4,.14],[.75,.14]],-3.95,1.55,s*1.15,20,0,Math.PI/2+.25);rund(G,STAHL,.24,.24,.5,-4.0,1.45,s*1.15,20);
  q(G,L,1.5,.42,.62,-2.75,2.08,s*2.02);for(const x of[-3.2,-2.3])q(G,STAHL,.08,.12,.05,x,2.12,s*2.35);q(G,L,.6,.34,.6,-1.5,2.02,s*2.02);niete(G,[[-3.4,2.3,s*2.2],[-2.1,2.3,s*2.2]])
  for(const x of[2.05,1.55])q(G,PLANE,.4,.4,.2,x-.95,2.06,s*2.24)}
 const seil=new THREE.CatmullRomCurve3([[3.0,1.63,1.85],[1.8,1.97,1.75],[.2,1.93,1.72],[-1,1.98,1.66]].map(p=>V(...p)));setz(G,new THREE.TubeGeometry(seil,30,.035,7),STAHL);
 raeumschild(G,L,4.55,1,1);
 /* ---- Turm ---- */
 const T=new THREE.Group();T.position.set(-.45,2.06,0);G.add(T);rund(T,KETTE,1.4,1.46,.24,0,.08,0,44);
 const u=[[2.0,.72],[1.1,1.5],[-1.3,1.62],[-2.35,1.15]],m=[[2.18,.78],[1.15,1.68],[-1.35,1.8],[-2.6,1.3]],o=[[1.15,.72],[.55,1.08],[-1.2,1.2],[-2.2,.95]],P=[];for(const s of[1,-1]){u.forEach(([x,z])=>P.push([x,.14,s*z]));m.forEach(([x,z])=>P.push([x,.5,s*z]));o.forEach(([x,z])=>P.push([x,1.36,s*z]))}form(T,L,P,.06);
 for(const s of[1,-1]){const A=[2.14,.56,s*.86],B=[1.2,.56,s*1.64],C=[.62,1.26,s*1.16],D=[1.2,1.26,s*.8];
  /* Reaktivkacheln auf der Schräge, seitlich dicke Zusatzplatten */
  s>0?kacheln(T,L,B,A,D,C,5,3,.11,.035,.025,.02):kacheln(T,L,A,B,C,D,5,3,.11,.035,.025,.02);
  const a=[1.02,.56,s*1.72],b=[-1.25,.56,s*1.82],c=[-1.12,1.24,s*1.31],d=[.52,1.24,s*1.18];s>0?kacheln(T,L,b,a,d,c,3,1,.1,.05,.035,.02):kacheln(T,L,a,b,c,d,3,1,.1,.05,.035,.02);
  werfer(T,L,s);
  /* Nebelwerfer */
  for(let i=0;i<4;i++)dreh(T,DUNKEL,[[0,.001],[0,.075],[.3,.085],[.3,.06],[.1,.055]],1.02-i*.02,.3+(i%2)*.2,s*(1.74+(i>1?.14:0)),12,-s*.6,.35);
  /* Streifen in Spielerfarbe */
  form(T,TF,[[-1.75,1.0,s*1.52],[-2.2,1.0,s*1.31],[-1.75,1.0,s*1.4],[-2.2,1.0,s*1.2],[-1.68,1.22,s*1.32],[-2.08,1.22,s*1.15],[-1.68,1.22,s*1.2],[-2.08,1.22,s*1.03]],.015)}
 for(const s of[1,-1]){/* Schweißnähte, Haken, Kisten hinter den Werfern */for(const x of[.75,-1.75]){const h=setz(T,new THREE.TorusGeometry(.075,.022,7,12,Math.PI),STAHL,x,1.37,s*(x>0?.92:1.02));h.rotation.y=.4*s}q(T,L,.75,.42,.3,-1.95,.62,s*1.72,0,s*.28,0);q(T,STAHL,.1,.14,.04,-1.9,.68,s*1.89,0,s*.28,0)}
 /* Heckkorb */
 q(T,L,.6,.62,1.9,-2.62,.72,0,0,0,.08,.05);for(const y of[.35,1.12])for(const z of[-1,1])stab(T,STAHL,[-2.3,y,z],[-3.25,y,z*.95],.03);for(const y of[.35,.72,1.12])stab(T,STAHL,[-3.25,y,-.95],[-3.25,y,.95],.03);rund(T,PLANE,.24,.24,1.7,-3.08,.7,0,18,Math.PI/2);rund(T,PLANE,.17,.17,1.3,-3.05,1.08,.1,16,Math.PI/2);for(const z of[-.5,.5])setz(T,new THREE.TorusGeometry(.245,.022,8,20),DUNKEL,-3.08,.7,z);
 /* Dach */
 luke(T,L,-.35,1.36,.52,.38);luke(T,L,-.55,1.36,-.52,.33);q(T,L,.42,.34,.42,.45,1.52,.42);q(T,GLAS,.04,.18,.28,.67,1.55,.42);q(T,L,.3,.24,.3,.5,1.47,-.5);q(T,GLAS,.04,.12,.2,.66,1.49,-.5);
 q(T,L,.7,.05,.5,-1.5,1.39,0);for(let i=0;i<5;i++)q(T,DUNKEL,.06,.04,.42,-1.72+i*.11,1.42,0,0,0,0,.006);niete(T,[[1,.72],[.45,1.0],[-.4,1.08],[-1.1,1.12],[-2,.9]].flatMap(([x,z])=>[[x,1.37,z],[x,1.37,-z]]));
 mg(T,L,.02,1.62,.52);
 /* Fernrohr, Antennen, Wimpel */
 rund(T,STAHL,.05,.07,.6,-1.15,1.62,.1,12);q(T,L,.26,.2,.36,-1.13,1.98,.1);q(T,GLAS,.03,.11,.22,-.99,1.99,.1);
 for(const[x,z,h]of[[-1.85,.72,2.3],[-1.9,-.72,2.6],[-1.05,-.9,1.5]])antenne(T,x,1.36,z,h)
 wimpel(T,TF,-2.0,3.78,-.72);
 /* Zwillingskanone: beide Rohre einzeln beweglich */
 q(T,L,.62,.72,1.75,2.02,.66,0,0,0,0,.09);const R=[1,-1].map(s=>kanone(T,L,2.2,.68,s*.46,1,1));
 fassen(G,[T,...R]);G.userData={turm:T,rohre:R};return G}
export const dreiecke=g=>{let n=0;g.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return n};

/* ================= Stufen 1 bis 4 ================= */
/* Durchgehende Wanne: Trog zwischen den Ketten, darüber der breite Oberbau mit schrägem Bug. b: halbe Breite, xg: wo die Bugschräge endet */
function wanne(G,L,{hl,w,b,y0,ym,yd,xg,schraeg=.18}){const f=(x,y,z)=>[[x,y,z],[x,y,-z]];form(G,L,[...f(hl-.05,.8,w),...f(hl-.5,y0,w),...f(-hl+.35,y0,w),...f(-hl+.02,.8,w),...f(-hl+.05,ym+.1,w),...f(hl-.15,ym+.1,w)],.05);
 form(G,L,[...f(hl+.04,ym,b),...f(hl+.0,ym+.1,b),...f(xg,yd,b-schraeg),...f(-hl+.12,yd,b-schraeg),...f(-hl-.06,ym,b),...f(-hl-.04,ym+.16,b)],.05)}
function schuerzen(G,L,hl,z,n,y0,y1,dick){const l=(hl*2-.35)/n;for(const s of[1,-1])for(let i=0;i<n;i++){const x=-hl+.18+l*(i+.5);form(G,L,[[x-l/2+.02,y1,s*z],[x+l/2-.02,y1,s*z],[x-l/2+.02,y1,s*(z+dick)],[x+l/2-.02,y1,s*(z+dick)],[x-l/2+.05,y0,s*(z+.02)],[x+l/2-.05,y0,s*(z+.02)],[x-l/2+.05,y0,s*(z+dick+.02)],[x+l/2-.05,y0,s*(z+dick+.02)]],Math.min(.03,dick*.35));niete(G,[[x-l*.36,y1-.09,s*(z+dick)],[x+l*.36,y1-.09,s*(z+dick)]],.03)}}
/* Turm aus drei Schnitten (unten, breiteste Stelle, Dach); Punkte nur für eine Seite */
function turmform(T,L,[u,m,o],[a,b,c],f=.05){const P=[];for(const s of[1,-1]){u.forEach(([x,z])=>P.push([x,a,s*z]));m.forEach(([x,z])=>P.push([x,b,s*z]));o.forEach(([x,z])=>P.push([x,c,s*z]))}form(T,L,P,f)}
function gitter(G,L,x,y,l,b){q(G,L,l+.14,.08,b+.14,x,y+.02,0);const n=Math.round(l/.16);for(let i=0;i<n;i++)q(G,DUNKEL,.08,.05,b,x-l/2+(i+.5)*l/n,y+.07,0,0,0,.5,.008)}
function lampe(G,L,x,y,z,r=.1){dreh(G,L,[[-.14,.02],[-.12,r*.8],[0,r*1.15],[.05,r*1.15],[.05,r*.9]],x,y,z,16);rund(G,LICHT,r*.9,r*.9,.03,x+.04,y,z,16,0,0,Math.PI/2);for(const s of[1,-1])stab(G,STAHL,[x-.08,y-.17,z+s*r*1.5],[x+.1,y+r*1.6,z+s*r*1.5],.015,6);stab(G,STAHL,[x+.1,y+r*1.6,z-r*1.5],[x+.1,y+r*1.6,z+r*1.5],.015,6)}
function haken(G,x,y,z){for(const s of[1,-1])setz(G,new THREE.TorusGeometry(.1,.035,8,16),STAHL,x,y,s*z,0,Math.PI/2)}
function nebel(T,L,x,y,z,s,n=4){q(T,L,.12+n*.09,.4,.14,x-n*.035,y+.06,s*(z-.02),0,s*.1,0,.02);for(let i=0;i<n;i++)dreh(T,STAHL,[[0,.001],[0,.06],[.25,.07],[.25,.05],[.08,.045]],x+.02-(i%2)*.03-Math.floor(i/2)*.16,y-.03+(i%2)*.17,s*(z+.02),12,-s*.7,.35)}
function streifen(T,TF,x,y,z,s,k=1,neig=.3){q(T,TF,.5*k,.24*k,.03,x,y,s*z,-s*neig,0,0,.008)}
function korb(T,x,y,b,t=.55,h=.5){for(const a of[0,h/2,h]){stab(T,STAHL,[x-t,y+a,-b],[x-t,y+a,b],.02,8);for(const s of[1,-1])stab(T,STAHL,[x,y+a,s*b],[x-t,y+a,s*b],.02,8)}for(const z of[-b,-b/3,b/3,b])stab(T,STAHL,[x-t,y,z],[x-t,y+h,z],.018,8);rund(T,PLANE,.17,.17,b*1.6,x-t*.5,y+.18,0,16,Math.PI/2);rund(T,PLANE,.12,.12,b*1.1,x-t*.45,y+.43,.05,14,Math.PI/2)}
function werkzeug(G,x,y,z){stab(G,ROST,[x-.55,y,z],[x+.4,y,z],.022,8);q(G,STAHL,.24,.04,.16,x+.5,y,z);stab(G,ROST,[x-.7,y,z+.13],[x+.2,y,z+.13],.02,8);q(G,STAHL,.1,.09,.2,x+.24,y,z+.13)}
function auspuff(G,x,y,z,k=1){dreh(G,ROST,[[-.35,.13*k],[.3,.13*k],[.33,.09*k],[.55,.09*k]],x,y,z,16,0,Math.PI/2+.3);rund(G,STAHL,.17*k,.17*k,.35,x-.02,y-.06,z,16)}
const anfang=f=>{saatSetzen(23);const G=new THREE.Group(),T=new THREE.Group();G.add(T);return{G,T,L:LACK[f?1:0],TF:TEAM[f?1:0]}},ende=(G,T,R)=>{fassen(G,[T,...R]);G.userData={turm:T,rohre:R};return G};

function leicht(feind){const{G,T,L,TF}=anfang(feind),hl=2.25;for(const s of[1,-1]){raupe(G,L,0,1.08,s,hl,.44,.34,5,.8,.27);q(G,L,hl*2+.2,.045,.56,0,1.2,s*1.1);q(G,L,.4,.045,.56,hl+.24,1.1,s*1.1,0,0,-.5);q(G,L,.3,.045,.56,-hl-.2,1.13,s*1.1,0,0,.45);for(let i=0;i<3;i++)rund(G,GUMMI,.09,.09,.24,-1.2+i*1.2,.98,s*1.08,14,Math.PI/2);
  q(G,L,.8,.26,.36,-.55,1.36,s*1.16);q(G,L,.5,.22,.34,.35,1.34,s*1.16);lampe(G,L,1.95,1.5,s*.72)}
 wanne(G,L,{hl,w:.84,b:.98,y0:.4,ym:1.12,yd:1.56,xg:1.12,schraeg:.12});q(G,L,.5,.06,.44,1.0,1.58,.42);q(G,GLAS,.06,.1,.24,1.24,1.62,.42);q(G,L,.5,.06,.44,1.0,1.58,-.42);q(G,GLAS,.06,.1,.24,1.24,1.62,-.42);
 q(G,L,.07,.3,1.5,hl-.32,1.3,0,0,0,.95,.02);niete(G,[-.7,-.42,-.14,.14,.42,.7].map(z=>[hl-.24,1.38,z]),.028);dreh(G,STAHL,[[-.1,.13],[.06,.1],[.1,.045],[.42,.04],[.42,.02]],hl-.55,1.42,-.42,14);haken(G,hl+.0,.82,.55);
 gitter(G,L,-1.5,1.56,.95,1.35);auspuff(G,-hl-.12,1.4,.55,.8);auspuff(G,-hl-.12,1.4,-.55,.8);werkzeug(G,-1.35,1.25,1.2);werkzeug(G,-1.4,1.25,-1.34);
 T.position.set(.08,1.58,0);rund(T,KETTE,.86,.9,.12,0,.02,0,36);turmform(T,L,[[[.82,.42],[.42,.82],[-.55,.82],[-1.05,.45]],[[.95,.48],[.48,.96],[-.62,.96],[-1.22,.55]],[[.55,.36],[.28,.66],[-.5,.68],[-.95,.42]]],[.07,.28,.72],.07);
 q(T,L,.34,.42,.95,.95,.36,0,0,0,0,.07);const R=[kanone(T,L,1.05,.38,0,.56,.5)];luke(T,L,-.3,.72,.32,.25);luke(T,L,-.15,.72,-.34,.21);q(T,L,.2,.16,.24,.32,.79,.1);q(T,GLAS,.03,.08,.16,.43,.8,.1);
 /* Rollen und Kiste am Turmheck, Scheinwerfer an der Seite */
 q(T,L,.42,.36,.9,-1.25,.32,0);for(const y of[.2,.46])rund(T,PLANE,.13,.13,.75,-.35,y,-1.03,14,0,0,Math.PI/2);rund(T,ROST,.12,.12,.6,-.3,.33,1.04,14,0,0,Math.PI/2);lampe(T,L,.5,.62,-.78,.09);
 for(const s of[1,-1])streifen(T,TF,-.75,.52,.86,s,.75,.5);antenne(T,-.8,.68,.36,1.5);antenne(T,-.82,.68,-.36,1.15);wimpel(T,TF,-.9,2.2,.36,.6);niete(T,[[.4,.52],[-.05,.62],[-.6,.58]].flatMap(([x,z])=>[[x,.73,z],[x,.73,-z]]),.024);return ende(G,T,R)}

function mittel(feind){const{G,T,L,TF}=anfang(feind),hl=2.85,b=1.64;for(const s of[1,-1]){raupe(G,L,0,1.33,s,hl,.56,.35,7,.84,.3);q(G,GUMMI,.04,.3,.54,hl+.06,1.05,s*1.33,0,0,.1);q(G,GUMMI,.04,.3,.54,-hl-.08,1.05,s*1.33);lampe(G,L,2.68,1.55,s*1.3,.1);q(G,L,.9,.2,.34,-1.6,1.76,s*1.24);werkzeug(G,-.3,1.72,s*1.36)}
 wanne(G,L,{hl,w:1.02,b,y0:.42,ym:1.26,yd:1.68,xg:1.35,schraeg:.12});schuerzen(G,L,hl,b-.02,5,.72,1.36,.07);haken(G,hl+.02,.9,.72);
 q(G,L,.62,.07,.8,1.2,1.7,0);for(const z of[-.24,0,.24])q(G,GLAS,.09,.1,.18,1.46,1.74,z);kacheln(G,L,[2.72,1.4,1.0],[2.72,1.4,-1.0],[1.62,1.64,-1.0],[1.62,1.64,1.0],2,1,.05,.05,.015);
 gitter(G,L,-2.0,1.68,1.2,1.7);q(G,DUNKEL,.05,.42,1.6,-hl-.05,1.36,0);for(let i=0;i<7;i++)q(G,L,.06,.44,.05,-hl-.08,1.36,-.72+i*.24);auspuff(G,-hl-.12,1.5,1.1,.85);
 T.position.set(-.1,1.7,0);rund(T,KETTE,1.18,1.22,.14,0,.03,0,40);turmform(T,L,[[[1.6,.5],[.7,1.2],[-1.35,1.24],[-1.8,1.02]],[[1.78,.55],[.78,1.34],[-1.45,1.38],[-1.95,1.12]],[[.85,.56],[.4,.98],[-1.3,1.02],[-1.75,.85]]],[.09,.32,.8],.05);
 q(T,L,.42,.46,.95,1.55,.42,0,0,0,0,.07);const R=[kanone(T,L,1.65,.43,0,.9,.74)];rund(T,STAHL,.035,.035,.4,1.95,.52,.34,10,0,0,Math.PI/2);
 for(const s of[1,-1]){nebel(T,L,.72,.42,1.26,s);q(T,L,.85,.36,.24,-.6,.52,s*1.36,-s*.2);q(T,L,.42,.3,.22,-1.35,.5,s*1.34,-s*.2);for(const x of[-.85,-.35])q(T,STAHL,.05,.1,.03,x,.58,s*1.5);
  const A=[1.7,.38,s*.62],B=[.82,.38,s*1.3],C=[.46,.74,s*1.02],D=[.88,.74,s*.6];s>0?kacheln(T,L,B,A,D,C,2,1,.05,.05,.02,.02):kacheln(T,L,A,B,C,D,2,1,.05,.05,.02,.02);streifen(T,TF,-1.62,.6,1.13,s,.75,.55)}
 luke(T,L,-.35,.8,.45,.3);luke(T,L,-.3,.8,-.45,.26);mg(T,L,.0,1.0,.45);q(T,L,.34,.3,.36,.42,.94,-.36);q(T,GLAS,.03,.17,.24,.6,.96,-.36);korb(T,-1.85,.26,.95);antenne(T,-1.45,.78,.75,1.9);antenne(T,-1.45,.78,-.75,1.6);wimpel(T,TF,-1.55,2.68,.75,.72);
 niete(T,[[.6,.62],[.1,.9],[-.6,.94],[-1.2,.94]].flatMap(([x,z])=>[[x,.81,z],[x,.81,-z]]),.026);return ende(G,T,R)}

function schwer(feind){const{G,T,L,TF}=anfang(feind),hl=3.1,b=1.82;for(const s of[1,-1]){raupe(G,L,0,1.47,s,hl,.66,.4,6,.88,.32);q(G,GUMMI,.04,.32,.62,hl+.06,1.08,s*1.47,0,0,.1);q(G,GUMMI,.04,.32,.62,-hl-.08,1.08,s*1.47);lampe(G,L,2.95,1.68,s*1.6,.11);q(G,L,1.0,.26,.42,-1.55,1.88,s*1.36);q(G,L,.7,.22,.4,-.35,1.86,s*1.38);
  const z=s*(b+.0),l=[[-2.85,.74,z],[2.75,.74,z],[2.75,1.42,z],[-2.85,1.42,z]];s>0?kacheln(G,L,...l,9,2,.13,.04,.025):kacheln(G,L,l[1],l[0],l[3],l[2],9,2,.13,.04,.025)}
 wanne(G,L,{hl,w:1.12,b,y0:.44,ym:1.32,yd:1.78,xg:1.62,schraeg:.12});haken(G,hl+.02,.95,.78);kacheln(G,L,[3.02,1.42,1.5],[3.02,1.42,-1.5],[1.78,1.76,-1.5],[1.78,1.76,1.5],8,3,.1,.04,.022);kacheln(G,L,[2.72,.5,1.0],[2.72,.5,-1.0],[3.1,.86,-1.0],[3.1,.86,1.0],5,1,.07,.04,.02);
 q(G,L,.6,.07,.7,1.3,1.8,0);for(const z of[-.2,.2])q(G,GLAS,.09,.1,.24,1.55,1.84,z);gitter(G,L,-2.15,1.78,1.3,1.9);
 /* zwei Reservefässer quer am Heck */
 for(const s of[1,-1]){rund(G,ROST,.3,.3,1.15,-hl-.3,1.86,s*.68,22,Math.PI/2);for(const e of[.2,.5,.8])rund(G,STAHL,.315,.315,.04,-hl-.3,1.86,s*(.18+e*1.0),22,Math.PI/2);stab(G,STAHL,[-hl+.1,1.6,s*.68],[-hl-.3,1.54,s*.68],.05);auspuff(G,-hl-.05,1.5,s*1.45,.9)}
 T.position.set(.05,1.8,0);rund(T,KETTE,1.28,1.32,.16,0,.04,0,40);turmform(T,L,[[[1.35,.62],[.75,1.22],[-.95,1.3],[-1.7,.95]],[[1.5,.68],[.82,1.38],[-1.05,1.46],[-1.88,1.05]],[[.85,.55],[.45,.92],[-.9,1.0],[-1.55,.75]]],[.1,.36,.92],.06);
 /* Reaktivkacheln als vorstehender Keil */
 for(const s of[1,-1]){const a=[1.95,.34,s*.52],e=[.9,.34,s*1.5],c=[.58,.84,s*1.02],d=[1.05,.84,s*.46];s>0?kacheln(T,L,e,a,d,c,5,2,.13,.035,.025,.02):kacheln(T,L,a,e,c,d,5,2,.13,.035,.025,.02);
  const A=[.72,.38,s*1.46],B=[-1.0,.38,s*1.52],C=[-.88,.86,s*1.12],D=[.45,.86,s*1.04];s>0?kacheln(T,L,B,A,D,C,4,1,.1,.04,.025,.02):kacheln(T,L,A,B,C,D,4,1,.1,.04,.025,.02);nebel(T,L,.35,.5,1.52,s,6);q(T,L,.62,.4,.3,-1.5,.5,s*1.26,0,s*.45,0);streifen(T,TF,-1.24,.86,1.02,s,.72,.7)}
 q(T,L,.46,.5,.9,1.45,.48,0,0,0,0,.08);const R=[kanone(T,L,1.6,.5,0,1.0,.88)];rund(T,STAHL,.04,.04,.45,1.95,.62,.36,10,0,0,Math.PI/2);
 luke(T,L,-.3,.92,.45,.33);luke(T,L,-.25,.92,-.48,.28);mg(T,L,.06,1.14,.45);q(T,L,.36,.34,.4,.45,1.08,-.34);q(T,GLAS,.03,.2,.28,.64,1.1,-.34);
 /* Radarschüssel */
 {const S=new THREE.Group();S.position.set(-1.05,.92,-.62);T.add(S);rund(S,STAHL,.06,.1,.6,0,.3,0,12);const g=new THREE.SphereGeometry(.55,22,8,0,6.283,0,.85);g.rotateZ(-Math.PI/2).translate(-.5,0,0);const m=setz(S,g,SCHUESSEL,.12,.85,0);m.rotation.set(0,Math.PI-.35,.3);stab(S,STAHL,[.05,.8,0],[.42,.98,.12],.02,8);setz(S,new THREE.SphereGeometry(.05,8,6),STAHL,.44,1.0,.13)}
 korb(T,-1.75,.3,.85,.5,.48);antenne(T,-1.4,.9,.7,2.1);antenne(T,-.75,.9,.85,1.4);wimpel(T,TF,-1.5,3.0,.7,.8);rund(T,STAHL,.05,.06,.5,-.85,1.2,.05,12);q(T,L,.2,.16,.26,-.85,1.5,.05);
 return ende(G,T,R)}

function sturm(feind){const{G,T,L,TF}=anfang(feind),hl=3.45,b=2.1;for(const s of[1,-1]){raupe(G,L,0,1.68,s,hl,.8,.41,7,.92,.34);q(G,GUMMI,.04,.3,.74,hl+.06,1.14,s*1.68,0,0,.1);q(G,GUMMI,.04,.3,.74,-hl-.08,1.14,s*1.68);lampen(G,L,2.92,1.72,s*1.55);q(G,L,1.4,.34,.5,-2.0,2.04,s*1.55);q(G,L,.8,.26,.46,-.6,2.0,s*1.58);for(const x of[-2.4,-1.6])q(G,STAHL,.07,.1,.04,x,2.06,s*1.82);
  for(const x of[-1.35,-1.0])stab(G,STAHL,[x,.75,s*2.36],[x,1.72,s*2.26],.025);for(let i=0;i<4;i++)stab(G,STAHL,[-1.35,.85+i*.25,s*(2.35-i*.025)],[-1.0,.85+i*.25,s*(2.35-i*.025)],.02)}
 wanne(G,L,{hl,w:1.26,b,y0:.46,ym:1.38,yd:1.9,xg:1.75,schraeg:.2});schuerzen(G,L,hl,b-.02,6,.74,1.52,.14);haken(G,hl+.02,1.0,.85);kacheln(G,L,[3.35,1.5,1.25],[3.35,1.5,-1.25],[1.9,1.88,-1.25],[1.9,1.88,1.25],3,2,.07,.05,.02);
 q(G,L,.7,.08,.8,1.45,1.92,0);for(const z of[-.25,0,.25])q(G,GLAS,.1,.11,.19,1.75,1.96,z);gitter(G,L,-2.4,1.9,1.5,2.0);for(const s of[1,-1])auspuff(G,-hl-.14,1.68,s*.95,1.05);raeumschild(G,L,4.0,.84,.84);
 T.position.set(-.15,1.93,0);rund(T,KETTE,1.42,1.46,.18,0,.05,0,42);turmform(T,L,[[[1.65,.66],[.9,1.32],[-1.1,1.42],[-1.95,1.02]],[[1.82,.72],[.95,1.5],[-1.2,1.58],[-2.15,1.14]],[[1.0,.64],[.5,1.0],[-1.05,1.08],[-1.8,.84]]],[.12,.42,1.1],.06);
 for(const s of[1,-1]){const A=[1.76,.48,s*.8],B=[1.0,.48,s*1.46],C=[.56,1.02,s*1.06],D=[1.04,1.02,s*.68];s>0?kacheln(T,L,B,A,D,C,2,1,.08,.05,.025,.02):kacheln(T,L,A,B,C,D,2,1,.08,.05,.025,.02);
  /* rote Nebeltöpfe */
  q(T,DUNKEL,.5,.46,.08,.42,.68,s*1.4,-s*.55,0,0,.02);for(let i=0;i<6;i++){const m=rund(T,ROT,.065,.065,.16,.26+(i%3)*.16,.58+Math.floor(i/3)*.18,s*(1.5-Math.floor(i/3)*.1),12);m.rotation.set(s*(Math.PI/2-.55),0,0)}
  /* Raketenkasten auf dem Turm */
  const W=new THREE.Group();W.position.set(-.55,1.62,s*1.32);W.rotation.z=.08;T.add(W);q(W,L,1.35,.78,.8,0,0,0,0,0,0,.05);q(W,STAHL,.05,.84,.86,.6,0,0,0,0,0,.02);q(W,STAHL,.05,.84,.86,-.5,0,0,0,0,0,.02);for(const y of[.19,-.19])for(const z of[.19,-.19]){dreh(W,STAHL,[[.55,.165],[.74,.165],[.74,.13],[.5,.13]],0,y,z,18);dreh(W,DUNKEL,[[.62,.13],[.62,.001]],0,y,z,16);dreh(W,ROT,[[.6,.09],[.66,.07],[.72,.03],[.74,.001]],0,y,z,14)}q(W,L,.5,.3,.4,0,-.5,-s*.15);
  streifen(T,TF,-1.5,.96,1.17,s,.85,.6)}
 q(T,L,.52,.6,1.4,1.72,.56,0,0,0,0,.08);const R=[1,-1].map(s=>kanone(T,L,1.88,.58,s*.36,.96,.8));
 luke(T,L,-.2,1.1,.42,.34);luke(T,L,-.5,1.1,-.42,.29);mg(T,L,.16,1.34,.42);q(T,L,.36,.3,.38,.6,1.24,-.32);q(T,GLAS,.03,.17,.26,.79,1.26,-.32);korb(T,-2.02,.38,.9,.6,.56);rund(T,STAHL,.05,.07,.6,-1.2,1.38,.05,12);q(T,L,.22,.18,.3,-1.2,1.72,.05);
 antenne(T,-1.6,1.08,.7,2.2);antenne(T,-1.65,1.08,-.7,1.9);wimpel(T,TF,-1.7,3.3,.7,.9);niete(T,[[.8,.62],[.3,.94],[-1.3,.98]].flatMap(([x,z])=>[[x,1.11,z],[x,1.11,-z]]),.03);return ende(G,T,R)}

export const STUFE=[{name:'Leichter Panzer',bau:leicht},{name:'Mittlerer Panzer',bau:mittel},{name:'Schwerer Panzer',bau:schwer},{name:'Sturmpanzer',bau:sturm},{name:'Mammutpanzer',bau:mammut}];
/* Bauteile für truppe.js */
export {V,LACK,STAHL,KETTE,GUMMI,DUNKEL,ROST,SCHILD,WEISS,ROT,PLANE,GLAS,LICHT,MESSING,TEAM,SCHUESSEL,stoff,block,setz,q,form,dreh,rund,stab,niete,kacheln,fassen,raupe,kanone,mg,antenne,wimpel,wanne,schuerzen,turmform,gitter,lampe,haken,nebel,streifen,korb,werkzeug,auspuff,luke};
