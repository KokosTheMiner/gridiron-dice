/* Der Fluss: Wasser mit Strömung (in der Mitte schnell, am Rand langsam), Wellen, Felsen mit Kräuselwasser, Ufer mit Schilf, Seggen, Stauden und Steinen.
   Nur Aussehen: Lage, Tiefe und Regeln in karte.js und regeln.js bleiben, wie sie sind. Eigener Zufall, damit Bäume und Häuser gleich stehen. */
import * as THREE from 'three';
import {FLUSS,WASSER,BRUECKEN,hoehe,hash,rausch,wegAbst,flussAbst,HX,HZ} from './karte.js';
import {BROCKEN,STEIN,felsTeil} from './acker.js';
let saat=17;const zz=()=>(saat=(saat*16807)%2147483647)/2147483647,klemm=(x,a,b)=>Math.max(a,Math.min(b,x)),weich=(a,b,x)=>{const t=klemm((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const wenig=window.grafik==='leicht';

/* ---------- Flusslinie: l = Weg flussab (das Wasser läuft zum ersten Punkt von FLUSS), q = quer dazu ---------- */
const BR=8.5,PKT=[];let LANG=0;FLUSS.forEach(([x,z],i)=>{if(i)LANG+=Math.hypot(x-FLUSS[i-1][0],z-FLUSS[i-1][1]);const a=FLUSS[Math.max(0,i-1)],b=FLUSS[Math.min(FLUSS.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);PKT.push([x,z,-(b[1]-a[1])/l,(b[0]-a[0])/l,LANG])});
let merk=1;function bei(w){w=klemm(w,0,LANG);while(merk<PKT.length-1&&PKT[merk][4]<w)merk++;while(merk>1&&PKT[merk-1][4]>w)merk--;const a=PKT[merk-1],b=PKT[merk],t=(w-a[4])/(b[4]-a[4]||1);return[0,1,2,3].map(k=>a[k]+(b[k]-a[k])*t)}
const ort=(w,q)=>{const[x,z,nx,nz]=bei(w);return[x+nx*q,z+nz*q]};

/* ---------- Felsen im Wasser: einzelne Blöcke und kleine Gruppen; bei Brücken bleibt der Fluss frei ---------- */
export const WASSERFELS=[];
{const frei=(x,z)=>!BRUECKEN.some(b=>Math.hypot(b[0]-x,b[1]-z)<12)&&wegAbst(x,z)>5&&Math.abs(x)<HX+45&&Math.abs(z)<HZ+45;
 const dazu=(w,q,r,ragt)=>{const[x,z]=ort(w,q);if(!frei(x,z)||WASSERFELS.some(f=>Math.hypot(f.x-x,f.z-z)<(f.r+r)*.9))return;const hoch=.62+zz()*.3;WASSERFELS.push({w,q,x,z,r,hoch,y:WASSER+ragt-r*hoch*.72,dreh:zz()*6.283,art:Math.floor(zz()*BROCKEN.length)})};
 for(let w=6;w<LANG;w+=6+zz()*9){const seite=zz()<.5?-1:1,q=seite*(zz()<.3?zz()*1.6:1.8+zz()*2.9),r=.6+zz()**1.6*.95;dazu(w,q,r,.2+r*.33);const n=1+Math.floor(zz()*5);for(let i=0;i<n;i++)dazu(w+(zz()-.4)*4.5,klemm(q+(zz()-.5)*4,-5.1,5.1),.22+zz()*.36,.07+zz()*.16)}
 /* Blöcke am Ufer, halb im Wasser */for(let w=3;w<LANG;w+=4+zz()*9){const s=zz()<.5?-1:1;dazu(w,s*(5.3+zz()*.9),.3+zz()**2*.75,.16+zz()*.2)}}

/* die zwei Pfeiler der Steinbrücke stauen das Wasser wie Felsen, stehen aber fest */
const PFEILER=[];if(BRUECKEN[0]?.[0]===0&&BRUECKEN[0][1]===0)for(const u of[-3.5,3.5])for(const v of[-4.1,4.1]){const c=Math.cos(BRUECKEN[0][2]),s=Math.sin(BRUECKEN[0][2]),X=u*c+v*s,Z=v*c-u*s;let b=1e9,P=null;for(let w=LANG/2-12;w<LANG/2+12;w+=.1){const[x,z,nx,nz]=bei(w),d=Math.hypot(X-x,Z-z);if(d<b){b=d;P={w,q:(X-x)*nx+(Z-z)*nz,r:.8,dreh:1}}}PFEILER.push(P)}

/* ---------- Strömungskarte: rot Schaum, grün Wassertiefe, blau Tempo flussab, alpha Ablenkung quer ---------- */
const KW=Math.min(4096,Math.round(LANG/(wenig?.3:.18))),KH=wenig?56:96,KARTE=new THREE.DataTexture(new Uint8Array(KW*KH*4),KW,KH);KARTE.minFilter=KARTE.magFilter=THREE.LinearFilter;
const TEMPO=3,TMAX=2.2;let grund=null;
function stroemung(){const D=KARTE.image.data,S=new Float32Array(KW*KH),U=new Float32Array(KW*KH),V=new Float32Array(KW*KH);
 for(let i=0;i<KW;i++){const w=(i+.5)/KW*LANG,[x,z,nx,nz]=bei(w);for(let j=0;j<KH;j++){const q=((j+.5)/KH-.5)*2*BR,k=j*KW+i,t=WASSER-hoehe(x+nx*q,z+nz*q);D[k*4+1]=255*klemm((t+.3)/TMAX,0,1);/* in der Mitte 2 m/s, am Rand kaum noch */U[k]=.22+1.85*weich(5.6,1,Math.abs(q+(rausch(w/14,3)-.5)*2.2))*(.8+.4*rausch(w/9,8))}}
 /* jeder Fels: Wasser weicht aus, staut sich davor, dahinter ruhiges Kehrwasser und zwei Schaumbahnen */
 for(const f of[...WASSERFELS,...PFEILER]){const r=f.r*.86,weit=r*9+2,q0=f.q,i0=Math.max(0,Math.floor((f.w-weit)/LANG*KW)),i1=Math.min(KW-1,Math.ceil((f.w+r*3+1)/LANG*KW)),mitte=weich(5.8,2.5,Math.abs(q0)),kraft=.35+.65*mitte;
  for(let i=i0;i<=i1;i++)for(let j=0;j<KH;j++){const k=j*KW+i,u=f.w-(i+.5)/KW*LANG,v=((j+.5)/KH-.5)*2*BR-q0,d=Math.hypot(u,v),e=Math.max(d,r),a=r*r/e**4,s=Math.abs(v);if(s>r*5+1)continue;
   const g=U[k];U[k]-=g*a*(u*u-v*v)*.9;V[k]-=g*a*2*u*v*.9;const hinten=u>0?Math.exp(-u/(r*4+.4))*weich(r*1.25+u*.05,r*.5,s):0;U[k]*=1-.75*hinten;V[k]+=hinten*Math.sin(u*3.2/r+f.dreh)*.5;
   const kragen=Math.exp(-(((d-r)/(.12+r*.1))**2))*(u<0?.85:.55),arm=u>-r*.4?Math.exp(-(((s-r*.95-Math.max(0,u)*.2)/(.1+.05*Math.max(0,u)+r*.06))**2))*Math.exp(-Math.max(0,u)/(r*3.4+.5))*.95:0,wirbel=hinten*.62;S[k]=Math.max(S[k],(kragen+arm*(1-kragen))*kraft,wirbel*kraft)}}
 for(let k=0;k<KW*KH;k++){D[k*4]=255*klemm(S[k],0,1);D[k*4+2]=255*klemm(U[k]/TEMPO,0,1);D[k*4+3]=255*klemm(V[k]/TEMPO+.5,0,1)}
 grund=D.slice();KARTE.needsUpdate=true}

/* ---------- Wellenbild, nahtlos: rot Höhe, grün/blau Gefälle, alpha Schaumnetz ---------- */
function wellenbild(){const n=256,H=new Float32Array(n*n),d=new Uint8Array(n*n*4),h=(i,j,p,s)=>hash(((i%p)+p)%p+s*17.3,((j%p)+p)%p+s*5.1),ra=(x,y,p,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10);return(h(i,j,p,s)*(1-u)+h(i+1,j,p,s)*u)*(1-v)+(h(i,j+1,p,s)*(1-u)+h(i+1,j+1,p,s)*u)*v};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=0,g=.5;for(let o=0;o<4;o++){const p=7<<o;/* spitze Kämme, runde Täler */const v=ra(x/n*p,y/n*p,p,o+1);a+=g*(1-Math.abs(v*2-1))**1.4;g*=.46}H[y*n+x]=a}
 const Z=13,P=[];for(let j=0;j<Z;j++)for(let i=0;i<Z;i++)P.push([i+hash(i,j+90),j+hash(i+50,j)]);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=y*n+x,H_=(a,b)=>H[((y+b+n)%n)*n+(x+a+n)%n],X=x/n*Z+(ra(x/n*16,y/n*16,16,7)-.5)*.9,Y=y/n*Z+(ra(x/n*16,y/n*16,16,8)-.5)*.9,ci=Math.floor(X),cj=Math.floor(Y);let a=9,b=9;for(let q=-1;q<2;q++)for(let r=-1;r<2;r++){const I=((ci+r)%Z+Z)%Z,J=((cj+q)%Z+Z)%Z,p=P[J*Z+I],e=Math.hypot(p[0]-I+ci+r-X,p[1]-J+cj+q-Y);if(e<a){b=a;a=e}else if(e<b)b=e}
  d[k*4]=255*klemm(H[k],0,1);d[k*4+1]=klemm(127.5+(H_(1,0)-H_(-1,0))*900,0,255);d[k*4+2]=klemm(127.5+(H_(0,1)-H_(0,-1))*900,0,255);d[k*4+3]=255*klemm((1-(b-a)*1.7)*.75+(ra(x/n*30,y/n*30,30,9)-.35)*.5,0,1)}
 const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}

/* ---------- Wasser ---------- */
function wasserStoff(decke,zeit){const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.09,metalness:0,transparent:true,envMapIntensity:1.35}),bild=wellenbild();
 m.onBeforeCompile=s=>{decke(s,false);Object.assign(s.uniforms,{uZeit:zeit,uKarte:{value:KARTE},uWelle:{value:bild}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 lauf,zug;varying vec2 vL,vZ;').replace('#include <project_vertex>','#include <project_vertex>\nvL=lauf;vZ=zug;');
  /* Zwei Bilder wandern mit dem Wasser und blenden abwechselnd ineinander: so darf jede Stelle ihr eigenes Tempo haben, ohne dass sich das Muster verzerrt */
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vL,vZ;uniform float uZeit;uniform sampler2D uKarte,uWelle;`).replace('#include <color_fragment>',`#include <color_fragment>
 vec4 K=texture2D(uKarte,vec2(-vL.x/${LANG.toFixed(2)},vL.y/${(2*BR).toFixed(1)}+.5));
 float tief=K.g*${TMAX.toFixed(1)}-.3;vec2 fl=vec2(K.b,K.a-.5)*${TEMPO.toFixed(1)};float eil=clamp(K.b*1.5,0.,1.);
 float ph=uZeit/2.4+texture2D(uWelle,vL*.006).r*.7,p0=fract(ph),p1=fract(ph+.5),bl=abs(p0*2.-1.);
 vec2 l0=vL-fl*2.4*(p0-.5),l1=vL-fl*2.4*(p1-.5)+vec2(3.7,5.3);
 vec4 g=mix(texture2D(uWelle,l0*vec2(.075,.13)),texture2D(uWelle,l1*vec2(.075,.13)),bl);
 vec4 f=mix(texture2D(uWelle,l0*vec2(.24,.33)+.3),texture2D(uWelle,l1*vec2(.24,.33)+.3),bl);
 /* Schaumfäden, lang gezogen, wo das Wasser schnell ist */float faden=mix(texture2D(uWelle,l0*vec2(.034,.21)+.6).r,texture2D(uWelle,l1*vec2(.034,.21)+.6).r,bl);
 float schnell=texture2D(uWelle,vL*vec2(.0047,.004)+.21).r;
 float saum=(1.-smoothstep(.02,.13+.07*g.r,abs(tief-.05-.05*sin(uZeit*1.1+vL.x*.7))))*.42*smoothstep(.3,.7,g.r+.15);
 float menge=max(K.r,saum);menge=max(menge,smoothstep(.56,.8,faden)*eil*.52);
 menge=max(menge,smoothstep(.45,.8,schnell)*eil*(.27+.3*faden));
 float schaum=smoothstep(1.02-menge,1.42-menge,f.a*.62+g.a*.2+f.r*.36)*smoothstep(.02,.2,menge);
 float tiefe=smoothstep(0.,1.45,tief+(g.r-.5)*.25);
 vec3 wf=mix(vec3(.082,.084,.046),vec3(.031,.056,.038),smoothstep(0.,.55,tiefe));wf=mix(wf,vec3(.013,.032,.027),smoothstep(.5,1.,tiefe));
 /* Wellenkämme lassen Licht durch */wf+=vec3(.018,.032,.021)*smoothstep(.45,.85,g.r*.6+f.r*.5)*(.3+eil);
 diffuseColor.rgb=mix(wf,vec3(.66,.72,.7),schaum*.88);diffuseColor.a=max(mix(.3,.93,smoothstep(.0,.62,tiefe)),schaum*.92)*smoothstep(-.12,.02,tief);`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.75,schaum);')
  .replace('#include <normal_fragment_maps>',`{vec2 gl=(g.gb-.5)*vec2(.55,.95)*(.12+.5*eil+.5*K.r)+(f.gb-.5)*vec2(.75,1.)*(.1+.3*eil+.45*K.r);vec2 wn=vZ*gl.x+vec2(vZ.y,-vZ.x)*gl.y;
 normal=normalize(normal-(viewMatrix*vec4(wn.x,0.,wn.y,0.)).xyz*mix(1.,.55,smoothstep(60.,150.,length(vViewPosition))));}`)};
 m.customProgramCacheKey=()=>'fluss';return m}
function wasserNetz(){const p=[],lf=[],zu=[],ix=[],n=Math.ceil(LANG/1.5);for(let i=0;i<=n;i++){const w=i/n*LANG,[x,z,nx,nz]=bei(w);for(const q of[BR,0,-BR]){p.push(x+nx*q,WASSER,z+nz*q);lf.push(-w,q);zu.push(-nz,nx)}if(i)for(const o of[0,1]){const a=i*3+o-3,b=a+3;ix.push(a,b,a+1,b,b+1,a+1)}}
 const g=new THREE.BufferGeometry();for(const[a,v,k]of[['position',p,3],['lauf',lf,2],['zug',zu,2],['normal',p.map((_,i)=>i%3===1?1:0),3]])g.setAttribute(a,new THREE.Float32BufferAttribute(v,k));g.setIndex(ix);return g}

/* ---------- Uferpflanzen, gemalt: unten liegt Zeile 0 ---------- */
const farbe=(a,b,t=zz())=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),rgb=(f,k=1,al=1)=>`rgba(${f.map(v=>Math.round(klemm(v*k,0,255)))},${al})`;
function blatt(n,mittel,mal){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});mal(g,n);const d=g.getImageData(0,0,n,n).data;for(let i=0;i<d.length;i+=4)if(d[i+3]<110)[d[i],d[i+1],d[i+2]]=mittel;const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),n,n);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}
function halm(g,x,h,neig,b,A,B){const f=farbe(A,B),v=g.createLinearGradient(0,0,0,h);v.addColorStop(0,rgb(f,.45));v.addColorStop(.45,rgb(f,.86));v.addColorStop(1,rgb(f,1.16));g.fillStyle=v;g.beginPath();g.moveTo(x-b,0);g.quadraticCurveTo(x-b*.6+neig*.2,h*.62,x+neig,h);g.quadraticCurveTo(x+b*.9+neig*.2,h*.56,x+b,0);g.fill()}
/* überhängendes Blatt: steigt auf und knickt nach außen */
function bogen(g,x,h,weit,b,A,B){const f=farbe(A,B),v=g.createLinearGradient(0,0,0,h);v.addColorStop(0,rgb(f,.5));v.addColorStop(1,rgb(f,1.12));g.strokeStyle=v;g.lineCap='round';for(let i=0;i<14;i++){const t=i/14,u=(i+1)/14,P=k=>[x+weit*k*k,h*(1.9*k-1.05*k*k)];g.lineWidth=b*(1-t*.8);g.beginPath();g.moveTo(...P(t));g.lineTo(...P(u));g.stroke()}}
function pflanzen(stoff){
 const SCHILF=blatt(256,[92,108,56],(g,n)=>{saat=61;for(let i=0;i<46;i++){const x=n*(.12+zz()*.76);halm(g,x,n*(.5+zz()*.46),(x/n-.5)*70+(zz()-.5)*46,3.2+zz()*2,zz()<.16?[136,122,74]:[66,92,42],zz()<.16?[168,152,100]:[122,142,70])}
  for(let i=0;i<3;i++){const x=n*(.16+zz()*.68),h=n*(.72+zz()*.22),k=(zz()-.5)*30;halm(g,x,h,k,2,[104,112,62],[136,136,84]);g.save();g.translate(x+k*.86,h*.94);g.rotate(-k*.004);const v=g.createLinearGradient(-6,0,6,0);v.addColorStop(0,'#33231a');v.addColorStop(.45,'#6b5038');v.addColorStop(1,'#3a2a20');g.fillStyle=v;g.beginPath();g.roundRect(-5.5,-22,11,40,5.5);g.fill();g.restore()}});
 const SEGGE=blatt(256,[74,92,44],(g,n)=>{saat=67;for(let i=0;i<110;i++){const s=zz()<.5?-1:1;bogen(g,n*.5+(zz()-.5)*n*.2,n*(.45+zz()*.5),s*n*zz()**.8*.44,4.4,zz()<.14?[138,124,76]:[52,76,34],zz()<.14?[158,142,92]:[112,132,62])}});
 const STAUDE=blatt(256,[86,100,54],(g,n)=>{saat=71;for(let i=0;i<30;i++)halm(g,n*(.15+zz()*.7),n*(.25+zz()*.4),(zz()-.5)*50,3.4,[62,86,38],[108,128,62]);for(let i=0;i<9;i++){const x=n*(.12+zz()*.76),h=n*(.68+zz()*.27),k=(zz()-.5)*26;halm(g,x,h,k,2.2,[84,92,48],[116,122,70]);for(let j=0;j<46;j++){const t=.52+.48*j/46,r=7.5*(1.12-t)*2.1+2,X=x+k*t*t+(zz()-.5)*r*2,Y=h*t;g.fillStyle=rgb(farbe([140,62,118],[196,112,166]),.8+zz()*.35);g.beginPath();g.arc(X,Y,1.7+zz()*1.6,0,7);g.fill()}for(let j=0;j<7;j++){const y=h*(.12+j*.06);for(const s of[-1,1]){g.fillStyle=rgb(farbe([62,86,38],[104,124,58]));g.beginPath();g.ellipse(x+s*11,y+4,12,3.4,s*.45,0,7);g.fill()}}}});
 const karten=(b,h,n,kipp)=>{const p=[],no=[],u=[],f=[];for(let i=0;i<n;i++){const a=(i+.17)/n*Math.PI,c=Math.cos(a),s=Math.sin(a),k=(i%2?1:-1)*h*kipp,ab=(i-(n-1)/2)*b*.14,e=[[-1,0],[1,0],[1,1],[-1,1]].map(([q,o])=>[c*q*b/2-s*(ab+k*o),o?h:-.06,s*q*b/2+c*(ab+k*o)]);for(const j of[0,1,2,0,2,3]){p.push(...e[j]);no.push(0,1,0);u.push(j===1||j===2?1:0,j>1?1:0);const v=j>1?1.06:.6;f.push(v,v,v)}}const g=new THREE.BufferGeometry();for(const[a,w,z]of[['position',p,3],['normal',no,3],['uv',u,2],['color',f,3]])g.setAttribute(a,new THREE.Float32BufferAttribute(w,z));return g};
 return{schilf:{krone:karten(1.05,1.55,3,.1),mat:stoff(SCHILF,.05)},segge:{krone:karten(1.15,.68,3,.18),mat:stoff(SEGGE,.05),flach:true},staude:{krone:karten(.8,1.05,3,.12),mat:stoff(STAUDE,.05),flach:true}}}
/* Fels wie im Gebirge, an der Wasserlinie dunkel und nass, darunter algig */
function felsStoff(decke){const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.95,metalness:0});m.onBeforeCompile=s=>{decke(s,false);felsTeil(s);const t=`#include <roughnessmap_fragment>\n{float na=1.-smoothstep(${(WASSER+.1).toFixed(2)},${(WASSER+.34).toFixed(2)},vFW.y+(wrA(vFW.xz*3.)-.5)*.12);diffuseColor.rgb*=mix(vec3(1.12),vec3(.42,.44,.36),na);roughnessFactor=mix(roughnessFactor,.32,na);}`;s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',t)};m.customProgramCacheKey=()=>'flussfels';return m}

/* ---------- Boden am Ufer (wird in den Bodenstoff eingesetzt): Kies am Wasser, nasser Rand, grünlicher Grund ---------- */
export const UFER_TEIL=`{float uf=smoothstep(-.3,-.62,vW.y+(el-1.)*.22+(kl-1.)*.12);vec3 gr=texture2D(uKies,P/2.9).rgb;gr=mix(gr,kies,.3)*vec3(1.42,1.4,1.32);c=mix(c,mix(erde*vec3(.8,.76,.62),gr,.86),uf*FLUSSNAH);
 c*=1.-.5*smoothstep(-.92,-1.12,vW.y)*FLUSSNAH;c=mix(c,c*vec3(.72,.86,.6),smoothstep(-1.2,-2.,vW.y)*FLUSSNAH);}`;

/* ---------- Aufbau ----------
   setze(art,x,z,s,knick,hoch,farbe,dreh,nass,y) aus gelaende.js pflanzt; nass: darf im Wasser stehen, y: feste Höhe */
export async function baueFluss({sz,setze,decke,stoff,zeit,luft,GROSSBLATT,BUSCH,STEINE,WIESE}){
 stroemung();await luft();const m=new THREE.Mesh(wasserNetz(),wasserStoff(decke,zeit));m.name='fluss';m.frustumCulled=false;m.receiveShadow=true;sz.add(m);await luft();
 const fels=felsStoff(decke),F=BROCKEN.map(g=>({krone:g,mat:fels})),KIESEL={krone:STEIN,mat:fels,flach:true},A=pflanzen(stoff),ton=()=>[.84+zz()*.3,.88+zz()*.24,.78+zz()*.28],grau=()=>{const h=.9+zz()*.28;return[h*1.02,h,h*(.9+zz()*.08)]};saat=977;
 for(const f of WASSERFELS)setze(F[f.art],f.x,f.z,f.r,0,f.hoch,grau(),f.dreh,true,f.y);
 /* je Ufer in kleinen Schritten: Gruppen von Schilf, dazwischen Kiesstellen, Seggen und blühende Stauden */
 const je=wenig?.45:1;for(const s of[-1,1])for(let w=0,k=0;w<LANG;w+=.24/je,k++){if(k%150===0)await luft();const[mx,mz]=ort(w,s*7);if(Math.abs(mx)>HX+30||Math.abs(mz)>HZ+32||wegAbst(mx,mz)<4.6)continue;
  const ro=rausch(w/6.5+s*40,2.2),ki=rausch(w/9+s*70,9.1),st=rausch(w/5+s*20,5.3);
  const hin=(art,q,gr,hoch=1,knick=1,nass=false)=>{const[x,z]=ort(w+(zz()-.5)*.6,s*q);if(WASSERFELS.some(f=>Math.abs(f.x-x)<f.r&&Math.abs(f.z-z)<f.r))return;setze(art,x,z,gr,knick,hoch,ton(),zz()*6.283,nass)};
  if(ro>.55&&zz()<.85)hin(A.schilf,5.25+zz()**1.3*1.35,.75+zz()*.5,.85+zz()*.5,1,true);
  if(ki<.62&&zz()<.5)hin(A.segge,6+zz()*1.9,.6+zz()*.6,.8+zz()*.5,1,true);
  if(st>.6&&zz()<.3)hin(A.staude,6.7+zz()*1.8,.75+zz()*.45,.85+zz()*.4);
  if(st<.38&&zz()<.3)hin(GROSSBLATT,6.4+zz()*1.6,1.3+zz()*1.1,1+zz()*.5);
  if(zz()<.8)hin(zz()<.6?WIESE.gras:zz()<.5?WIESE.kraut:WIESE.weiss,7+zz()*2.6,.9+zz()*.7,.9+zz()*.5,0);
  if(zz()<.022&&ro<.6)hin(BUSCH,8.6+zz()*1.6,.8+zz()*.8,1,1);
  /* Ufersteine: viele an den Kiesstellen */if(zz()<(ki>.5?.98:.55)){for(let v=ki>.5?3:1;v--;){const q=5.1+zz()*2.1,[x,z]=ort(w+zz()*.3,s*q),g=.16+zz()**3*.75;setze(KIESEL,x,z,g,0,.7+zz()*.5,grau(),zz()*6.283,true,Math.max(hoehe(x,z),WASSER-.35)+g*.06)}}}
 const D=KARTE.image.data;let weg=[],offen=false;const loesche=(x,z,a,b)=>{for(const f of WASSERFELS){if(f.weg||Math.abs(f.x-x)>a||Math.abs(f.z-z)>b)continue;f.weg=true;weg.push(f)}};
 /* Schaum und Ablenkung um weggeräumte Felsen verschwinden mit ihnen */
 const neu=()=>{const alle=[...WASSERFELS];WASSERFELS.length=0;WASSERFELS.push(...alle.filter(f=>!f.weg));stroemung();WASSERFELS.length=0;WASSERFELS.push(...alle)};
 return{netz:m,raeume(x,z,a,b,sammeln){const n=weg.length;loesche(x,z,a,b);if(weg.length>n)offen=true;if(offen&&!sammeln){offen=false;neu()}},frisch(){if(!weg.length)return;for(const f of weg)f.weg=false;weg=[];neu()}}}
