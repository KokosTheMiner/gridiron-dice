/* Künstliches Licht: Fenster, Schein um die Häuser und Scheinwerfer. Nur fürs Auge, die Regeln kennen es nicht.
   Die Landschaft (decke in gelaende.js) rechnet das Licht selbst aus. Bei uLicht = 0 kostet es nichts, und es ist egal, wie viele feste Lichter es gibt. */
import * as THREE from 'three';
import {HX,HZ} from './karte.js';
const B=2*HX,T=2*HZ,ANZAHL=12;
const schein=new THREE.DataTexture(new Uint8Array(B*T),B,T,THREE.RedFormat);schein.minFilter=schein.magFilter=THREE.LinearFilter;schein.unpackAlignment=1;schein.needsUpdate=true;
/* uLampe: Ort x, z und Richtung cos, sin; uLampen: wie viele gerade gelten */
export const LICHT={uLicht:{value:0},uSchein:{value:schein},uLampe:{value:Array.from({length:ANZAHL},()=>new THREE.Vector4())},uLampeY:{value:new Float32Array(ANZAHL)},uLampen:{value:0}};
/* Stärke je Wetter; r, s, n sind die weichen Übergänge aus wetterBild: Regen .2, Starkregen .5, Nebel .4 */
export const lichtStaerke=(r,s,n)=>Math.max(.2*r+.3*s,.4*n);
/* festes Licht (Haus, später Laterne) in die Lichtkarte malen */
export function festesLicht(x,z,r,k){const d=schein.image.data;for(let j=Math.max(0,Math.floor(z+HZ-r));j<Math.min(T,z+HZ+r+1);j++)for(let i=Math.max(0,Math.floor(x+HX-r));i<Math.min(B,x+HX+r+1);i++){const q=1-Math.hypot(i+.5-HX-x,j+.5-HZ-z)/r;if(q>0)d[j*B+i]=Math.min(255,d[j*B+i]+255*k*q*Math.sqrt(q))}schein.needsUpdate=true}
export const LICHT_KOPF=`uniform float uLicht;uniform sampler2D uSchein;uniform vec4 uLampe[${ANZAHL}];uniform float uLampeY[${ANZAHL}];uniform int uLampen;`;
export const LICHT_TEIL=`#include <lights_fragment_end>
 if(uLicht>.004){vec3 lw=cameraPosition+transpose(mat3(viewMatrix))*vMV,ln=transpose(mat3(viewMatrix))*normal;vec2 lu=(lw.xz+vec2(${HX}.,${HZ}.))/vec2(${B}.,${T}.);
  float ls=lu.x>0.&&lu.y>0.&&lu.x<1.&&lu.y<1.?texture2D(uSchein,lu).r*exp(-max(0.,lw.y-1.2)*.6):0.;vec3 lh=vec3(1.,.62,.27)*ls*3.6;
  for(int i=0;i<${ANZAHL};i++){if(i>=uLampen)break;vec2 lp=lw.xz-uLampe[i].xy;float lf=dot(lp,uLampe[i].zw);if(lf<.05||lf>24.)continue;float lq=dot(lp,vec2(-uLampe[i].w,uLampe[i].z)),ly=lw.y-uLampeY[i];
   /* zwei Kegel nebeneinander, leicht nach außen */
   float la=(abs(lq)-.62)/(lf+.6),lk=exp(-pow((la-.1)/.12,2.));float lt=lk*smoothstep(.2,2.2,lf)*(1.-smoothstep(12.,24.,lf))/(1.+lf*.09)*(1.-smoothstep(.4,2.6,ly))*smoothstep(-3.5,-1.6,ly);
   vec3 lr=normalize(vec3(-uLampe[i].z,.35,-uLampe[i].w));lh+=vec3(1.,.9,.7)*lt*5.5*(.45+.55*max(0.,dot(ln,lr)));}
  reflectedLight.directDiffuse+=lh*uLicht*diffuseColor.rgb;}`;

/* ---- Fenster ---- */
/* Gemalte Fenster: Rechtecke im Bild des Hauses (Tausendstel: links, oben, rechts, unten) */
const FENSTER={
 alpenhaus_1stoeckig:[[88,94,133,152],[343,94,388,148],[562,97,608,150],[806,97,848,152],[82,269,129,330],[378,273,427,332]],
 alpenhaus_2stoeckig:[[96,68,142,122],[343,69,388,120],[97,223,140,276],[332,222,379,274],[536,50,581,102],[838,45,885,95],[538,197,584,247],[836,195,876,245],[541,380,586,432],[697,383,736,432],[846,383,886,434],[548,526,594,578],[837,526,881,578]],
 alpenhaus_klein_mit_zaun:[[517,94,564,150],[773,94,819,148],[520,327,565,380],[763,325,808,378],[82,499,129,560],[378,503,427,562]],
 kleine_kapelle:[[396,78,447,170],[662,248,684,314]],
 wassermuehle:[[166,48,204,86],[304,50,341,88],[442,47,480,84],[166,316,204,354],[304,318,341,356],[442,315,480,352],[638,27,672,66],[844,29,882,67],[632,152,670,192],[841,152,878,192],[614,288,652,328],[828,284,864,322],[640,412,670,448],[838,410,874,446]]};
const N=512,leer=new THREE.DataTexture(new Uint8Array(1),1,1,THREE.RedFormat);leer.needsUpdate=true;
function maske(art){const d=new Uint8Array(N*N);FENSTER[art].forEach(([a,b,c,e],i)=>{const f=v=>Math.round(v/1000*N);for(let y=f(b);y<f(e);y++)for(let x=f(a);x<f(c);x++)d[y*N+x]=20+i*15});const t=new THREE.DataTexture(d,N,N,THREE.RedFormat);t.unpackAlignment=1;t.needsUpdate=true;return t}
/* Eigene Scheiben: Dreiecke, die nahe beisammen liegen, sind ein Fenster und bekommen dieselbe Nummer */
function scheiben(g){if(g.attributes.fen)return;const p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count,f=new Float32Array(p.count),mitten=[],k=i=>ix?ix.getX(i):i;
 for(let i=0;i<n;i+=3){const e=[k(i),k(i+1),k(i+2)],m=[0,1,2].map(a=>e.reduce((s,q)=>s+p.getComponent(q,a),0)/3);let c=mitten.findIndex(o=>Math.hypot(o[0]-m[0],o[1]-m[1],o[2]-m[2])<1.05);if(c<0)c=mitten.push(m)-1;for(const q of e)f[q]=(c*.618%1)*.9+.08}
 g.setAttribute('fen',new THREE.BufferAttribute(f,1))}
/* Haus leuchtet: anteil = wie viele Fenster hell sind. m kommt aus mitDecke. */
const ANTEIL={kleine_kirche:.95,kleine_kapelle:.95,gaststube_schenke:.8,dorfschule:.35,wassermuehle:.6};
export function fenster(m,art,glas,geo){if(!glas&&!FENSTER[art])return m;if(glas)scheiben(geo);const vor=m.onBeforeCompile,bild=glas?leer:maske(art);
 m.onBeforeCompile=s=>{vor(s);s.uniforms.uFen={value:bild};s.uniforms.uAnteil={value:ANTEIL[art]??.55};
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${glas?'attribute float fen;':''}varying vec2 vF;varying float vH;`).replace('#include <begin_vertex>',`#include <begin_vertex>
 vF=${glas?'vec2(fen)':'uv'};vH=${glas?'0.':'step(0.,position.x)*.37+step(0.,position.z)*.21'};
 #ifdef USE_INSTANCING
 vH+=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*437.58);
 #endif`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vF;varying float vH;uniform sampler2D uFen;uniform float uAnteil;').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 if(uLicht>.004){float nr=${glas?'vF.x':'texture2D(uFen,vF).r'};if(nr>.03){float an=step(fract(nr*17.31+vH*5.7),uAnteil);
  ${glas?'float hell=.9;':'/* Holzrahmen sind braun und heller als die Scheibe */float hm=dot(diffuseColor.rgb,vec3(.33));float hell=1.-smoothstep(.03,.15,hm);'}
  totalEmissiveRadiance+=vec3(1.,.47,.13)*an*(.1+.9*hell)*(.2+1.7*uLicht)*min(1.,uLicht*12.);}}`)};
 m.customProgramCacheKey=()=>'fenster'+(glas?1:0);return m}

/* ---- Scheinwerfer ---- */
const STRAHL=new THREE.ShaderMaterial({uniforms:{uLicht:LICHT.uLicht,uDunst:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
 vertexShader:'varying float vL;varying vec3 vN,vP;void main(){vL=position.x;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}',
 fragmentShader:'varying float vL;varying vec3 vN,vP;uniform float uLicht,uDunst;void main(){float k=abs(dot(normalize(vN),normalize(vP)));float a=pow(1.-vL,1.7)*smoothstep(.0,.6,k)*uDunst*.34;gl_FragColor=vec4(vec3(1.,.93,.76)*a,1.);}'});
export const dunst=v=>{STRAHL.uniforms.uDunst.value=v};
/* Kegel entlang +x, Länge 1, vorne offen */
const kegel=(()=>{const g=new THREE.CylinderGeometry(1,.06,1,20,6,true).rotateZ(-Math.PI/2).translate(.5,0,0);return g})();
const punktBild=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),v=g.createRadialGradient(32,32,0,32,32,32);v.addColorStop(0,'rgba(255,250,232,1)');v.addColorStop(.16,'rgba(255,240,205,.85)');v.addColorStop(.4,'rgba(255,215,150,.22)');v.addColorStop(1,'rgba(255,200,120,0)');g.fillStyle=v;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const PUNKT=new THREE.SpriteMaterial({map:punktBild,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
/* ---- Laternen ---- */
export function laternenGlas(m){const vor=m.onBeforeCompile;m.onBeforeCompile=s=>{vor(s);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.6,.24)*(.35+.65*diffuseColor.rgb)*(.5+3.*uLicht)*min(1.,uLicht*12.);')};m.customProgramCacheKey=()=>'laternenglas';return m}
/* Lichthof um jede Flamme, alle in einem Aufruf: x, y, z, Größe */
const HOF=new THREE.ShaderMaterial({uniforms:{uLicht:LICHT.uLicht,uBild:{value:punktBild},uHoch:{value:850}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:'attribute float gross;uniform float uHoch;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz*=1.-.35/max(1.,-p.z);gl_PointSize=min(220.,2.3*gross*uHoch*projectionMatrix[1][1]*.5/-p.z);gl_Position=projectionMatrix*p;}',
 fragmentShader:'uniform sampler2D uBild;uniform float uLicht;void main(){if(uLicht<.004)discard;gl_FragColor=vec4(vec3(1.,.72,.4)*texture2D(uBild,gl_PointCoord).a*min(.85,.2+uLicht),1.);}'});
export function leuchtPunkte(l){const g=new THREE.BufferGeometry(),n=l.length/4,p=new Float32Array(n*3),k=new Float32Array(n);for(let i=0;i<n;i++){p.set(l.slice(i*4,i*4+3),i*3);k[i]=l[i*4+3]}g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('gross',new THREE.BufferAttribute(k,1));const m=new THREE.Points(g,HOF);m.renderOrder=6;m.onBeforeRender=r=>{HOF.uniforms.uHoch.value=r.domElement.height};return m}
/* Wo sitzen die Lampen? Vorderster Punkt des Rumpfs neben der Mitte (das Rohr liegt in der Mitte und zählt nicht); je Bauart einmal gemessen */
const lampenPlatz=v=>{if(v.lampen!==undefined)return v.lampen;const p=new THREE.Vector3(),M=new THREE.Matrix4(),um=new THREE.Matrix4();v.g.updateMatrixWorld(true);um.copy(v.g.matrixWorld).invert();let b=0;const turm=[];if(v.turm>=0){let i=0;v.g.traverse(o=>{if(i++===v.turm)o.traverse(q=>turm.push(q))})}
 v.g.traverse(o=>{if(!o.isMesh||turm.includes(o)||!o.geometry.attributes.position)return;M.multiplyMatrices(um,o.matrixWorld);const a=o.geometry.attributes.position,s=Math.max(1,Math.floor(a.count/6000));for(let i=0;i<a.count;i+=s){p.fromBufferAttribute(a,i).applyMatrix4(M);if(p.y>.75&&p.y<1.45&&Math.abs(p.z)>.45&&Math.abs(p.z)<1.05&&p.x>b)b=p.x}});
 return v.lampen=b>.6?[b+.03,1.08,.72]:null};
const hatLicht=u=>!['infanterie','bunker','jaeger','bomber','hubschrauber'].includes(u.art)&&!(['panzerjaeger','artillerie','flak'].includes(u.art)&&!u.stufen[2]);
/* nach dem Bau eines Modells (umbau in spiel.js) */
export function lampenAn(u,b,luft){b.lampen=null;if(luft||!hatLicht(u))return;const o=lampenPlatz(b.v);if(!o)return;const G=new THREE.Group(),L=9/b.gr;for(const s of[1,-1]){const k=new THREE.Mesh(kegel,STRAHL);k.position.set(o[0],o[1],o[2]*s);k.scale.set(L,L*.17,L*.17);k.rotation.set(0,-s*.07,-.085);k.renderOrder=6;const p=new THREE.Sprite(PUNKT);p.position.set(o[0]+.06,o[1],o[2]*s);p.scale.setScalar(1.15/b.gr);G.add(k,p)}G.visible=false;b.g.add(G);b.lampen=G;b.lampenX=o[0]*b.gr;b.lampenY=o[1]*b.gr}
/* jedes Bild: Stärke setzen und die Fahrzeuge nahe der Bildmitte an die Landschaft melden */
export function lichtBild(staerke,luftDunst,bilder,ziel){LICHT.uLicht.value=staerke;const an=staerke>.004;PUNKT.opacity=Math.min(1,.25+staerke*1.4)*(an?1:0);dunst(an?luftDunst:0);const l=[];
 for(const[u,b]of bilder){if(!b.lampen)continue;const z=an&&b.gruppe.visible&&!u.graben;b.lampen.visible=z;if(z)l.push([Math.hypot(b.gruppe.position.x-ziel.x,b.gruppe.position.z-ziel.z),u,b])}
 if(!an){LICHT.uLampen.value=0;return}l.sort((a,b)=>a[0]-b[0]);const n=Math.min(ANZAHL,l.length);for(let i=0;i<n;i++){const[,u,b]=l[i],c=Math.cos(u.w),s=-Math.sin(u.w),p=b.gruppe.position;LICHT.uLampe.value[i].set(p.x+c*b.lampenX,p.z+s*b.lampenX,c,s);LICHT.uLampeY.value[i]=p.y+b.lampenY}LICHT.uLampen.value=n}
