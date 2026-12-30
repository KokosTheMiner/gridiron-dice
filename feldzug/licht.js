/* Künstliches Licht: Fenster, Schein um die Häuser und Scheinwerfer. Nur fürs Auge, die Regeln kennen es nicht.
   Die Landschaft (decke in gelaende.js) rechnet das Licht selbst aus. Bei uLicht = 0 kostet es nichts, und es ist egal, wie viele feste Lichter es gibt. */
import * as THREE from 'three';
import {HX,HZ} from './karte.js';
const B=2*HX,T=2*HZ,ANZAHL=12;
/* Lichtkarte: r = Helligkeit, g und b = wo die Lampe von hier aus steht (gemittelt, -18 bis 18 m) */
const schein=new THREE.DataTexture(new Uint8Array(B*T*4),B,T),summe=new Float32Array(B*T*3);schein.minFilter=schein.magFilter=THREE.LinearFilter;schein.needsUpdate=true;
/* Freie Strecke der Scheinwerfer: je Lampe eine Zeile, je Richtung eine Spalte */
const SPALTEN=48,WEIT=25,BREIT=.7,frei=new THREE.DataTexture(new Uint8Array(SPALTEN*ANZAHL*2),SPALTEN,ANZAHL*2,THREE.RedFormat);frei.minFilter=frei.magFilter=THREE.LinearFilter;frei.unpackAlignment=1;frei.needsUpdate=true;
/* ---- Wände: Grundriss aller Häuser in Lampenhöhe, halbe Meter ---- */
const FEIN=2,WB=B*FEIN,WT=T*FEIN,wand=new Uint8Array(WB*WT);
const istWand=(x,z)=>{const i=Math.floor((x+HX)*FEIN),j=Math.floor((z+HZ)*FEIN);return i>=0&&j>=0&&i<WB&&j<WT&&wand[j*WB+i]===1};
/* geo: Netz eines Hauses, plaetze: [x, z, Drehung, Größe, Größe quer]; schneidet das Netz in Höhe HOCH durch */
const HOCH=1.35;
export function waende(geo,plaetze){const p=geo.attributes.position,ix=geo.index,n=ix?ix.count:p.count,q=i=>ix?ix.getX(i):i,schnitt=new Map();
 for(const[x,z,w,k,kz=1]of plaetze){const y=HOCH/k,key=y.toFixed(3);let l=schnitt.get(key);if(!l){l=[];for(let i=0;i<n;i+=3){const e=[q(i),q(i+1),q(i+2)],s=[];for(let a=0;a<3;a++){const u=e[a],v=e[(a+1)%3],yu=p.getY(u)-y,yv=p.getY(v)-y;if(yu<0===yv<0)continue;const t=yu/(yu-yv);s.push(p.getX(u)+(p.getX(v)-p.getX(u))*t,p.getZ(u)+(p.getZ(v)-p.getZ(u))*t)}if(s.length===4)l.push(s)}schnitt.set(key,l)}
  const c=Math.cos(w),s=Math.sin(w);for(const[x1,z1,x2,z2]of l){const lang=Math.hypot(x2-x1,(z2-z1)*kz)*k,m=Math.ceil(lang/.2)||1;for(let i=0;i<=m;i++){const X=(x1+(x2-x1)*i/m)*k,Z=(z1+(z2-z1)*i/m)*k*kz,a=x+X*c+Z*s,b=z-X*s+Z*c;for(const[d,e]of[[0,0],[.2,0],[0,.2]]){const g=Math.floor((a+d+HX)*FEIN),h=Math.floor((b+e+HZ)*FEIN);if(g>=0&&h>=0&&g<WB&&h<WT)wand[h*WB+g]=1}}}}}
/* wie weit kommt ein Strahl bis zur ersten Wand? Hängt die Lampe selbst an einer Wand, zählt diese nicht */
function strecke(x,z,dx,dz,bis){let start=true;for(let d=.15;d<bis;d+=.22)if(istWand(x+dx*d,z+dz*d)){if(!start||d>1.2)return d}else start=false;return bis}
/* uLampe: Ort x, z und Richtung cos, sin; uLampen: wie viele gerade gelten */
export const LICHT={uLicht:{value:0},uSchein:{value:schein},uLampe:{value:Array.from({length:ANZAHL},()=>new THREE.Vector4())},uLampeY:{value:new Float32Array(ANZAHL)},uLampen:{value:0},uFrei:{value:frei}};
/* Stärke je Wetter; r, s, n sind die weichen Übergänge aus wetterBild: Regen .2, Starkregen .5, Nebel .4 */
export const lichtStaerke=(r,s,n)=>Math.max(.2*r+.3*s,.4*n);
/* festes Licht (Haus, Laterne) in die Lichtkarte malen. stopp: Hauswände halten es auf (Laternen) */
export function festesLicht(x,z,r,k,stopp){const d=schein.image.data;for(let j=Math.max(0,Math.floor(z+HZ-r));j<Math.min(T,z+HZ+r+1);j++)for(let i=Math.max(0,Math.floor(x+HX-r));i<Math.min(B,x+HX+r+1);i++){const q=1-Math.hypot(i+.5-HX-x,j+.5-HZ-z)/r;if(q<=0)continue;const X=i+.5-HX-x,Z=j+.5-HZ-z,l=Math.hypot(X,Z)||.01;let h=k*q*Math.sqrt(q);if(stopp)h*=1-klemm((l-strecke(x,z,X/l,Z/l,l)-.5)/1.2);if(h<=0)continue;const o=j*B+i,a=o*3;summe[a]+=h;summe[a+1]-=X*h;summe[a+2]-=Z*h;d[o*4]=Math.min(255,summe[a]*255);d[o*4+1]=klemm(summe[a+1]/summe[a]/36+.5)*255;d[o*4+2]=klemm(summe[a+2]/summe[a]/36+.5)*255}schein.needsUpdate=true}
const klemm=v=>Math.min(1,Math.max(0,v));
export const LICHT_KOPF=`uniform sampler2D uFrei;uniform float uLicht;uniform sampler2D uSchein;uniform vec4 uLampe[${ANZAHL}];uniform float uLampeY[${ANZAHL}];uniform int uLampen;`;
/* Scheinwerfer i am Punkt lw: Stärke; hinter der ersten Wand ist es dunkel (tiefe: so weit reicht es noch ins getroffene Ding hinein) */
const KEGEL=tiefe=>`vec2 lp=lw.xz-uLampe[i].xy;float lf=dot(lp,uLampe[i].zw);if(lf<.05||lf>24.)continue;float lq=dot(lp,vec2(-uLampe[i].w,uLampe[i].z)),ly=lw.y-uLampeY[i];
   /* zwei Kegel nebeneinander, leicht nach außen */
   float la=(abs(lq)-.62)/(lf+.6),lk=exp(-pow((la-.1)/.12,2.));float lt=lk*smoothstep(.2,2.2,lf)*(1.-smoothstep(12.,24.,lf))/(1.+lf*.09)*(1.-smoothstep(.4,2.6,ly))*smoothstep(-3.5,-1.6,ly);
   if(lt<.002)continue;float lz=(lq<0.?-1.:1.),lw2=(lq-lz*.72)/lf;lt*=1.-smoothstep(${tiefe},lf-texture2D(uFrei,vec2(clamp(lw2/${2*BREIT}+.5,.01,.99),(float(i)*2.+(lq<0.?.5:1.5))/${ANZAHL*2}.)).r*${WEIT}.);
   vec3 lr=normalize(vec3(-uLampe[i].z,.35,-uLampe[i].w));`;
export const LICHT_TEIL=`#include <lights_fragment_end>
 if(uLicht>.004){vec3 lw=cameraPosition+transpose(mat3(viewMatrix))*vMV,ln=transpose(mat3(viewMatrix))*normal;vec2 lu=(lw.xz+vec2(${HX}.,${HZ}.))/vec2(${B}.,${T}.);
  float ls=lu.x>0.&&lu.y>0.&&lu.x<1.&&lu.y<1.?texture2D(uSchein,lu).r*exp(-max(0.,lw.y-1.2)*.6):0.;vec3 lh=vec3(1.,.62,.27)*ls*3.6;
  for(int i=0;i<${ANZAHL};i++){if(i>=uLampen)break;${KEGEL('.5,1.3')}lh+=vec3(1.,.9,.7)*lt*5.5*(.45+.55*max(0.,dot(ln,lr)));}
  /* wo mehrere Lichter zusammenkommen, nicht überstrahlen */lh/=1.+dot(lh,vec3(.33))*.11;
  reflectedLight.directDiffuse+=lh*uLicht*diffuseColor.rgb;}`;

/* ---- Fahrzeuge und Soldaten: dasselbe Licht, aber mit Richtung, damit die Seite zur Lampe hell wird und die andere dunkel bleibt ---- */
const FAHRZEUG=`#include <lights_fragment_end>
 if(uLicht>.004){mat3 lm=transpose(mat3(viewMatrix));vec3 lw=cameraPosition+lm*vLicht,ln=lm*normal,lv=normalize(cameraPosition-lw);vec2 lu=(lw.xz+vec2(${HX}.,${HZ}.))/vec2(${B}.,${T}.);vec3 lh=vec3(0.),lg=vec3(0.);
  if(lu.x>0.&&lu.y>0.&&lu.x<1.&&lu.y<1.){vec4 lk4=texture2D(uSchein,lu);vec3 ld=normalize(vec3((lk4.g-.5)*36.,max(.6,3.4-lw.y),(lk4.b-.5)*36.));float s=lk4.r*exp(-max(0.,lw.y-2.6)*.5),nl=max(0.,dot(ln,ld)*.85+.15);
   lh+=vec3(1.,.68,.36)*s*nl*6.2;lg+=vec3(1.,.72,.42)*s*pow(max(0.,dot(ln,normalize(ld+lv))),26.)*.5;}
  for(int i=0;i<${ANZAHL};i++){if(i>=uLampen)break;${KEGEL('4.,6.5')}lh+=vec3(1.,.9,.7)*lt*9.*max(0.,dot(ln,lr)*.92+.08);lg+=vec3(1.,.92,.75)*lt*pow(max(0.,dot(ln,normalize(lr+lv))),26.)*.8;}
  lh/=1.+dot(lh,vec3(.33))*.09;
  reflectedLight.directDiffuse+=lh*uLicht*diffuseColor.rgb;reflectedLight.directSpecular+=lg*uLicht;}`;
export function angestrahlt(m){if(!m.isMeshStandardMaterial||m.userData.angestrahlt)return;m.userData.angestrahlt=true;const vor=m.onBeforeCompile,name=m.customProgramCacheKey();
 m.onBeforeCompile=(s,r)=>{vor.call(m,s,r);Object.assign(s.uniforms,LICHT);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLicht;').replace('#include <project_vertex>','#include <project_vertex>\nvLicht=mvPosition.xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vLicht;'+LICHT_KOPF).replace('#include <lights_fragment_end>',FAHRZEUG)};m.customProgramCacheKey=()=>name+'|angestrahlt';m.needsUpdate=true}
/* Freie Strecke für alle Lampen: Hauswände (nur neu, wenn das Fahrzeug sich bewegt) und andere Fahrzeuge */
const wandStrecke=new WeakMap();
function freieSicht(n,l,alle){const d=frei.image.data;for(let i=0;i<n;i++){const[,u,b]=l[i],L=LICHT.uLampe.value[i],{x,y:z,z:c,w:s}=L,key=x.toFixed(2)+z.toFixed(2)+c.toFixed(3)+s.toFixed(3);let w=wandStrecke.get(b);
  if(w?.key!==key){w={key,f:new Float32Array(SPALTEN*2)};for(let q=0;q<2;q++)for(let k=0;k<SPALTEN;k++){const t=((k+.5)/SPALTEN-.5)*2*BREIT,g=Math.hypot(1,t),v=q?.72:-.72;/* längs gemessen, wie im Schattierer */w.f[q*SPALTEN+k]=strecke(x-s*v,z+c*v,(c-s*t)/g,(s+c*t)/g,WEIT*g)/g}wandStrecke.set(b,w)}
  const nah=alle.filter(o=>o.b!==b&&(o.x-x)*c+(o.z-z)*s>0&&Math.hypot(o.x-x,o.z-z)<WEIT+4);
  for(let q=0;q<2;q++)for(let k=0;k<SPALTEN;k++){let f=w.f[q*SPALTEN+k];if(nah.length){const t=((k+.5)/SPALTEN-.5)*2*BREIT,v=q?.72:-.72,rx=c-s*t,rz=s+c*t;for(const o of nah){const X=x-s*v-o.x,Z=z+c*v-o.z,ax=X*o.c+Z*o.s,az=-X*o.s+Z*o.c,bx=rx*o.c+rz*o.s,bz=-rx*o.s+rz*o.c,t1=(-Math.sign(bx||1)*o.lang-ax)/(bx||1e-6),t2=(Math.sign(bx||1)*o.lang-ax)/(bx||1e-6),t3=(-Math.sign(bz||1)*o.breit-az)/(bz||1e-6),t4=(Math.sign(bz||1)*o.breit-az)/(bz||1e-6),an=Math.max(t1,t3);if(an<Math.min(t2,t4)&&an>0&&an<f)f=an}}d[(i*2+q)*SPALTEN+k]=Math.min(255,f/WEIT*255)}
  /* der sichtbare Lichtkegel endet auch an der Wand */
  for(let q=0;q<2;q++){let f=WEIT;for(let k=SPALTEN/2-4;k<SPALTEN/2+4;k++)f=Math.min(f,d[(i*2+q)*SPALTEN+k]/255*WEIT);const K=b.lampen.children[q?0:2],m=Math.min(1,Math.max(.12,(f+.3)/9)),G=9/b.gr*m;K.scale.set(G,G*.17,G*.17)}}
 frei.needsUpdate=true}

/* ---- Fenster ---- */
/* Gemalte Fenster: Rechtecke im Bild des Hauses (Tausendstel: links, oben, rechts, unten) */
const gitter=(sp,ze)=>ze.flatMap(([a,b])=>sp.map(([c,d])=>[c,a,d,b]));
const FENSTER={
 stadthaus_2stoeckig_schmal:[[155,80,213,177],[438,80,461,130],[572,70,614,162],[73,318,104,366],[252,318,280,366],[417,318,446,368],[580,314,606,364],[803,318,828,360],[724,448,772,500],[322,532,350,618],[98,712,138,792],[326,712,366,792]],
 stadthaus_3stoeckig:[...gitter([[50,90],[230,268],[374,412],[546,586]],[[30,84],[144,198]]),[140,28,176,112],[138,144,178,198],[52,260,88,304],[228,260,266,306],[378,260,414,304],[548,260,588,304],...gitter([[702,742],[880,918]],[[88,142],[204,258]]),[702,318,738,364],[68,568,92,612],[156,566,182,614],[238,568,262,612],[752,466,790,510]],
 stadthaus_4stoeckig:[...gitter([[55,88],[148,180],[238,270],[400,428],[490,520],[580,612],[904,928]],[[28,84],[148,204],[268,322]]),[148,204,180,232],...gitter([[58,92],[238,274],[396,428],[578,608],[726,762],[892,928]],[[390,436]]),...gitter([[106,128],[156,180],[206,226]],[[628,668]]),[772,528,820,580]],
 stadthaus_4stoeckig_breite1:[[96,40,138,112],[94,198,140,314],[96,364,138,438],[358,50,396,122],[358,214,396,286],[358,376,396,448],[756,32,772,98],[756,176,774,238],[756,314,774,376],[292,556,316,592],[422,556,446,592],[566,454,604,508],[744,454,780,508],[576,694,602,736],[570,630,606,660],[852,248,898,298]],
 stadthaus_4stoeckig_breite2:[[74,36,114,108],[192,36,236,108],[74,194,114,262],[192,194,236,300],[74,352,114,424],[192,352,236,424],[414,34,450,94],[402,166,440,228],[402,304,440,364],...gitter([[518,552]],[[34,94],[166,228],[304,364]]),[74,512,120,578],[404,442,444,498],[514,442,552,498],[876,30,898,90],[878,152,898,214],[876,282,898,342],[688,416,720,464],[864,412,898,464],[708,642,732,682],[754,642,778,682],[882,558,924,606]],
 stadthaus_4stoeckig_stuck:[...gitter([[78,114],[190,226],[302,338],[480,516],[682,718]],[[34,100],[180,244],[326,390]]),[76,474,114,532],[294,474,332,532],[480,472,520,534],[686,472,726,534],...gitter([[108,128],[156,180],[206,228]],[[736,776]]),[772,638,814,690]],
 palais:[...gitter([[58,98],[175,214],[300,340],[428,470],[562,604],[698,738],[815,856]],[[132,184],[254,330]]),...gitter([[58,98],[175,214],[300,340],[562,604],[698,738],[815,856]],[[404,468]]),[420,406,472,508],[286,554,326,604],[280,672,328,752]],
 flugfeldtower:[[58,34,108,94],[56,224,104,282],[346,34,398,94],[462,34,510,94],[462,224,510,282],[650,34,700,94],[764,34,816,94],[172,570,216,630],[8,706,168,806],[296,692,460,794],[462,692,620,794],[636,740,796,842],[806,740,960,842]],
 alpenhaus_1stoeckig:[[88,94,133,152],[343,94,388,148],[562,97,608,150],[806,97,848,152],[82,269,129,330],[378,273,427,332]],
 alpenhaus_2stoeckig:[[96,68,142,122],[343,69,388,120],[97,223,140,276],[332,222,379,274],[536,50,581,102],[838,45,885,95],[538,197,584,247],[836,195,876,245],[541,380,586,432],[697,383,736,432],[846,383,886,434],[548,526,594,578],[837,526,881,578]],
 alpenhaus_klein_mit_zaun:[[517,94,564,150],[773,94,819,148],[520,327,565,380],[763,325,808,378],[82,499,129,560],[378,503,427,562]],
 kleine_kapelle:[[396,78,447,170],[662,248,684,314]],
 wassermuehle:[[166,48,204,86],[304,50,341,88],[442,47,480,84],[166,316,204,354],[304,318,341,356],[442,315,480,352],[638,27,672,66],[844,29,882,67],[632,152,670,192],[841,152,878,192],[614,288,652,328],[828,284,864,322],[640,412,670,448],[838,410,874,446]]};
const N=512,leer=new THREE.DataTexture(new Uint8Array(1),1,1,THREE.RedFormat);leer.needsUpdate=true;
function maske(art){const d=new Uint8Array(N*N);FENSTER[art].forEach(([a,b,c,e],i)=>{const f=v=>Math.round(v/1000*N);for(let y=f(b);y<f(e);y++)for(let x=f(a);x<f(c);x++)d[y*N+x]=20+i*37%230});const t=new THREE.DataTexture(d,N,N,THREE.RedFormat);t.unpackAlignment=1;t.needsUpdate=true;return t}
/* Eigene Scheiben: Dreiecke, die nahe beisammen liegen, sind ein Fenster und bekommen dieselbe Nummer */
function scheiben(g){if(g.attributes.fen)return;const p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count,f=new Float32Array(p.count),mitten=[],k=i=>ix?ix.getX(i):i;
 for(let i=0;i<n;i+=3){const e=[k(i),k(i+1),k(i+2)],m=[0,1,2].map(a=>e.reduce((s,q)=>s+p.getComponent(q,a),0)/3);let c=mitten.findIndex(o=>Math.hypot(o[0]-m[0],o[1]-m[1],o[2]-m[2])<1.05);if(c<0)c=mitten.push(m)-1;for(const q of e)f[q]=(c*.618%1)*.9+.08}
 g.setAttribute('fen',new THREE.BufferAttribute(f,1))}
/* tafel: die Scheibe ist ein Foto mit Sprossen, nur die dunklen Stellen leuchten */
/* Haus leuchtet: anteil = wie viele Fenster hell sind. m kommt aus mitDecke. */
const ANTEIL={kleine_kirche:.95,kleine_kapelle:.95,gaststube_schenke:.8,dorfschule:.35,wassermuehle:.6,palais:.75,flugfeldtower:1,flugfeld_hangar:.8,flugfeld_grosser_hangar:.8};
export function fenster(m,art,glas,geo,tafel){if(!glas&&!FENSTER[art])return m;if(glas)scheiben(geo);const vor=m.onBeforeCompile,bild=glas?leer:maske(art);
 m.onBeforeCompile=s=>{vor(s);s.uniforms.uFen={value:bild};s.uniforms.uAnteil={value:ANTEIL[art]??.55};
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${glas?'attribute float fen;':''}varying vec2 vF;varying float vH;`).replace('#include <begin_vertex>',`#include <begin_vertex>
 vF=${glas?'vec2(fen)':'uv'};vH=${glas?'0.':'step(0.,position.x)*.37+step(0.,position.z)*.21'};
 #ifdef USE_INSTANCING
 vH+=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*437.58);
 #endif`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vF;varying float vH;uniform sampler2D uFen;uniform float uAnteil;').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 if(uLicht>.004){float nr=${glas?'vF.x':'texture2D(uFen,vF).r'};if(nr>.03){float an=step(fract(nr*17.31+vH*5.7),uAnteil);
  ${glas&&!tafel?'float hell=.9;':'/* Holzrahmen sind braun und heller als die Scheibe */float hm=dot(diffuseColor.rgb,vec3(.33));float hell=1.-smoothstep(.03,.15,hm);'}
  totalEmissiveRadiance+=vec3(1.,.47,.13)*an*(.1+.9*hell)*(.2+1.7*uLicht)*min(1.,uLicht*12.);}}`)};
 m.customProgramCacheKey=()=>'fenster'+(glas?tafel?2:1:0);return m}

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
export function lichtBild(staerke,luftDunst,bilder,ziel){const an=staerke>.004;PUNKT.opacity=Math.min(1,.25+staerke*1.4)*(an?1:0);dunst(an?luftDunst:0);const l=[];
 for(const[u,b]of bilder){if(!b.lampen)continue;const z=an&&b.gruppe.visible&&!u.graben;b.lampen.visible=z;if(z)l.push([Math.hypot(b.gruppe.position.x-ziel.x,b.gruppe.position.z-ziel.z),u,b])}
 if(!an){LICHT.uLampen.value=0;return}l.sort((a,b)=>a[0]-b[0]);const n=Math.min(ANZAHL,l.length);for(let i=0;i<n;i++){const[,u,b]=l[i],c=Math.cos(u.w),s=-Math.sin(u.w),p=b.gruppe.position;LICHT.uLampe.value[i].set(p.x+c*b.lampenX,p.z+s*b.lampenX,c,s);LICHT.uLampeY.value[i]=p.y+b.lampenY}LICHT.uLampen.value=n;
 const alle=[];for(const[u,b]of bilder)if(b.gruppe.visible&&u.art!=='infanterie'&&!(b.hoch>1)){const r=Math.max(1.4,(b.ring.scale.x-1)*.85),p=b.gruppe.position;alle.push({b,x:p.x,z:p.z,c:Math.cos(u.w),s:-Math.sin(u.w),lang:r,breit:r*.46})}freieSicht(n,l,alle)}
/* Das Licht gilt nur auf der Karte: im Depot und im Büro stehen dieselben Lacke ohne Laternen */
export function nurHier(sz){let k=0;sz.onBeforeRender=()=>{LICHT.uLicht.value=k};sz.onAfterRender=()=>{LICHT.uLicht.value=0};return v=>{k=v}}
