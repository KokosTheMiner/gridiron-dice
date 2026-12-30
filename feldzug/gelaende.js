/* Aussehen der Landschaft: Boden, Wasser, Pflanzen, Häuser, Himmel. Abgeleitet von echtzeit/gelaende.js, dazu Fluss, Brücken, Straßen, Nebel des Krieges und Bewegungsbereich. */
import * as THREE from 'three';
import {JETS} from './jets.js';
import {zz,saatSetzen,saatStand,leinwand,fleck,netz,M,rohr,verschmelze} from '../hexpanzer/einheiten.js';
import {LICHT,LICHT_KOPF,LICHT_TEIL} from './licht.js';
import {holeHaeuser,stelleHaeuser,stelleBruecken} from './haeuser.js';
import {pause} from './laden.js';
import {DEKO} from './dorf.js';
import {brunnenUhr} from './brunnen.js';
import {holeBaeume,baumArten,nahTausch} from './baeume.js';
import {RASEN,KIES,SOCKEL,WIESE,neueWiese,wuchs,baueSockel} from './bewuchs.js';
import {HX,HZ,hoehe,wolkig,rausch,hash,imWald,feldBei,FELDER,wegAbst,strasseAbst,seeAbst,flussAbst,HAEUSER,WASSER,FLUSS,BRUECKEN,STRASSEN,WEGE,aufBruecke,ORTE,platzAbst,HUETTEN,BAUTEN,HALLE,BANK,FELSEN,LAGER,STADT,inStadt} from './karte.js';
const korn=(grund,toene,n,lang)=>leinwand(1024,(g,w)=>{g.fillStyle=grund;g.fillRect(0,0,w,w);for(let i=0;i<60;i++)fleck(g,w,zz()*w,zz()*w,30+zz()*90,toene[i%toene.length]+'22');for(let i=0;i<n;i++){g.fillStyle=toene[Math.floor(zz()*toene.length)]+'88';g.fillRect(zz()*w,zz()*w,1+zz()*1.6,1+zz()*lang)}});
const GRAS=korn('#5b6238',['#6f7343','#4a5430','#7d7a4c','#3f4a2a','#686b3c'],60000,7);
const ERDE=korn('#5c4d38',['#6b5a42','#473a2a','#7a6a50','#3b3225','#665b41'],50000,2.5);
const SB=330,SH=230,SW=1100,SHP=767;
const splat=new THREE.DataTexture(new Uint8Array(SW*SHP*4),SW,SHP);splat.minFilter=splat.magFilter=THREE.LinearFilter;
const feldart=new THREE.DataTexture(new Uint8Array(SW*SHP*4),SW,SHP);feldart.minFilter=feldart.magFilter=THREE.NearestFilter;
const zeit={value:0};
/* ---- Nebel des Krieges und Bewegungsbereich: liegt als letzte Schicht auf allem, was zur Landschaft gehört ---- */
export const RX=2*HX,RZ=2*HZ;const lage=()=>{const t=new THREE.DataTexture(new Uint8Array(RX*RZ),RX,RZ,THREE.RedFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t};
export const DECKE={uNebel:{value:lage()},uBereich:{value:lage()},uDeck:{value:lage()},uStreu:{value:new THREE.Vector4(0,0,0,0)},uAn:{value:0},uFlug:{value:0},uRing:{value:new THREE.Vector4(0,0,0,0)},uOrte:{value:ORTE.map(o=>new THREE.Vector3(o.x,o.z,0))}};
DECKE.uBereich.value.image.data.fill(255);DECKE.uNebel.value.image.data.fill(255);
function decke(s,boden){Object.assign(s.uniforms,DECKE,LICHT);s.vertexShader=s.vertexShader.replace('#include <fog_pars_vertex>','#include <fog_pars_vertex>\nvarying vec3 vMV;').replace('#include <fog_vertex>','#include <fog_vertex>\nvMV=mvPosition.xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\nvarying vec3 vMV;uniform sampler2D uNebel,uBereich,uDeck;uniform vec4 uStreu;uniform float uAn,uFlug;uniform vec4 uRing;uniform vec3 uOrte[3];'+LICHT_KOPF).replace('#include <lights_fragment_end>',LICHT_TEIL).replace('#include <fog_fragment>',`
 {vec2 w=(cameraPosition+transpose(mat3(viewMatrix))*vMV).xz,uv=(w+vec2(${HX}.,${HZ}.))/vec2(${RX}.,${RZ}.);vec3 o=gl_FragColor.rgb;
 float n=texture2D(uNebel,uv).r;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)n=1.;o=mix(o,vec3(dot(o,vec3(.3,.55,.15)))*vec3(.5,.55,.6)+vec3(.012,.02,.03),n*.8);
 if(uAn>0.){float d=texture2D(uBereich,uv).r*1.25;float drin=step(d,1.);o=mix(o,vec3(1.,.87,.5),drin*uAn*${boden?'(.34-.16*d)':'.24'});float fl=texture2D(uDeck,uv).r;/* Flugzeuge: rot kein Rückweg, orange nächste Runde umkehren */if(uFlug>.5){o=mix(o,vec3(1.,.5,.08),drin*step(fl,.737)*step(.502,fl)*.42);o=mix(o,vec3(.95,.1,.06),drin*step(fl,.502)*.5);}else o=mix(o,vec3(.2,.78,.42),drin*uAn*fl*${boden?'.34':'.26'});
 ${boden?`float k=abs(d-1.)/max(fwidth(d),.0005);o=mix(o,vec3(1.,.72,.2),uAn*(1.-smoothstep(1.,2.1,k))*step(d,1.2));if(uFlug>.5){float g=abs(fl-.502)/max(fwidth(fl),.0005);o=mix(o,vec3(1.,.12,.06),drin*(1.-smoothstep(1.2,2.4,g)));}`:''}}
 ${boden?`if(uStreu.z>0.){float l=length(w-uStreu.xy),b=max(fwidth(l),.05)*1.2;o=mix(o,vec3(1.,.45,.12),(1.-step(uStreu.z,l))*.26+(1.-smoothstep(b*.6,b*1.5,abs(l-uStreu.z)))*.7);}
 for(int i=0;i<3;i++){vec2 q=w-uOrte[i].xy;float l=length(q),b=max(fwidth(l),.05)*1.1;float a=1.-smoothstep(b*.6,b*1.4,abs(l-13.));vec3 c=uOrte[i].z>.5?vec3(.92,.34,.22):uOrte[i].z<-.5?vec3(.35,.6,1.):vec3(.93,.93,.88);o=mix(o,c,a*.75);}
 for(int i=0;i<2;i++){float R=i==0?uRing.w:uRing.z;if(R>0.){vec2 q=w-uRing.xy;float l=length(q),b=max(fwidth(l),.05)*1.2,str=step(.38,fract(atan(q.y,q.x)*R/3.2/2.));o=mix(o,vec3(1.,.3,.2),(1.-smoothstep(b*.6,b*1.5,abs(l-R)))*str*.95);}}`:''}
 gl_FragColor.rgb=o;}\n#include <fog_fragment>`)}
export const mitDecke=m=>{m.onBeforeCompile=s=>decke(s,false);m.customProgramCacheKey=()=>'decke';return m};

const BODEN=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
BODEN.onBeforeCompile=s=>{decke(s,true);Object.assign(s.uniforms,{uSplat:{value:splat},uFeld:{value:feldart},uGras:{value:RASEN},uErde:{value:ERDE},uKies:{value:KIES},uSockel:{value:SOCKEL}});
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D uSplat,uFeld,uGras,uErde,uKies,uSockel;').replace('#include <map_fragment>',`
 vec2 P=vW.xz;vec2 uvS=P/vec2(${SB}.,${SH}.)+.5;
 vec4 s=texture2D(uSplat,uvS),f=texture2D(uFeld,uvS);bool rand=uvS.x<.004||uvS.x>.996||uvS.y<.004||uvS.y>.996;if(rand)s=vec4(0.,.5,0.,.5);
 vec3 g1=texture2D(uGras,P/6.1).rgb,g2=texture2D(uGras,mat2(.82,.57,-.57,.82)*P/15.7+.37).rgb;vec3 gras=g1*(.6+dot(g2,vec3(.33))*6.5);gras=mix(vec3(dot(gras,vec3(.3,.55,.15))),gras,.8)*vec3(1.06,1.02,1.12);
 vec3 kies=texture2D(uKies,P/4.3).rgb;kies=mix(kies,texture2D(uKies,mat2(.6,.8,-.8,.6)*P/9.1+.2).rgb,.35);float kl=dot(kies,vec3(.33))*7.;
 gras*=mix(vec3(.86,.95,.9),vec3(1.3,1.17,.98),s.a);
 vec3 erde=texture2D(uErde,P/5.1).rgb*.6+texture2D(uErde,P.yx/17.).rgb*.4;
 float el=dot(erde,vec3(.33))*11.;
 float w=f.r*3.14159;float u=dot(P,vec2(cos(w),sin(w)));float fu=sin(u*6.2832/1.25)*(1.-smoothstep(.18,.5,fwidth(u)));
 vec3 korn=f.g<.4?vec3(.27,.22,.115):f.g<.75?vec3(.115,.15,.055):vec3(.115,.088,.055);korn*=(.55+.45*el)*(1.+.2*fu)*(.8+.4*s.a);
 vec3 c=mix(gras,erde*vec3(.72,.8,.55),smoothstep(.15,.75,s.g)*.85);c=mix(c,korn,smoothstep(.35,.62,s.r));
 vec3 str=mix(mix(erde*vec3(1.25,1.2,1.1),kies,.8),mix(kies,vec3(dot(kies,vec3(.33))),.35)*vec3(1.02,1.,.96),smoothstep(.3,.7,f.b));c=mix(c,str,smoothstep(.25,.8,s.b+((kl-1.)*.3+(el-1.)*.3)*smoothstep(.02,.2,s.b))*.92);
 /* Haussockel: Kies und Erde, am Mauerfuß dunkel und feucht, nach außen fleckig in die Wiese */
 {vec4 k=texture2D(uSockel,uvS);float fl=texture2D(uErde,P/9.7).r*4.6+texture2D(uKies,P.yx/3.1).g*1.6;float m=max(smoothstep(.42,.72,k.r+(fl-1.05)*.34),smoothstep(.15,.6,k.g+(fl-1.05)*.25));c=mix(c,mix(kies,erde*vec3(1.05,.95,.8),.3),m*.92);c*=1.-.5*smoothstep(.8,1.,k.r);}
 c=mix(c,erde*vec3(.75,.7,.58),smoothstep(-.6,-1.,vW.y)*step(abs(P.x),${BANK}.));
 diffuseColor.rgb=c;`)};
/* ---- Pflanzen ---- */
function blattwerk(n,mal,mittel){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});mal(g,n);const d=g.getImageData(0,0,n,n).data;for(let i=0;i<d.length;i+=4)if(d[i+3]<128){[d[i],d[i+1],d[i+2]]=mittel}const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),n,n);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.flipY=false;t.needsUpdate=true;return t}
const ton=(a,b)=>{const t=zz();return`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t))})`};
const LAUB=blattwerk(256,(g,n)=>{for(let i=0;i<330;i++){const a=zz()*6.283,d=Math.sqrt(zz())*n*.43;g.save();g.translate(n/2+Math.cos(a)*d,n/2+Math.sin(a)*d);g.rotate(zz()*6.283);g.fillStyle=ton([58,72,34],[116,124,62]);g.beginPath();g.ellipse(0,0,8+zz()*6,3.5+zz()*3,0,0,7);g.fill();g.restore()}},[78,90,44]);
const NADEL=blattwerk(256,(g,n)=>{g.lineCap='round';for(let k=0;k<26;k++){const y=n*(.04+k/27*.92),w=n*.47*Math.sqrt(1-k/27*.8);for(const q of[1,-1])for(let i=0;i<13;i++){const x=n/2+q*w*i/13;g.strokeStyle=ton([34,48,30],[78,92,52]);g.lineWidth=2.6;g.beginPath();g.moveTo(x,y);g.lineTo(x+q*(9+zz()*9),y+9+zz()*12);g.stroke()}}},[50,64,38]);
const HALM=(a,b,aehre)=>blattwerk(128,(g,n)=>{for(let i=0;i<34;i++){const x=n*(.08+zz()*.84),h=n*(.5+zz()*.45),b2=(zz()-.5)*22;g.strokeStyle=ton(a,b);g.lineWidth=2.2;g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x,h*.6,x+b2,h);g.stroke();if(aehre){g.lineWidth=5;g.beginPath();g.moveTo(x+b2*.75,h*.84);g.lineTo(x+b2,h);g.stroke()}}},a.map((v,i)=>Math.round((v+b[i])/2)));
const KORN=HALM([118,102,62],[176,156,104],true),HALME=HALM([72,82,42],[128,128,72],false),RUEBE=HALM([52,72,32],[98,112,52],false);
const starr=THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0');
function pflanze(map,wind){const m=new THREE.MeshStandardMaterial({map,alphaTest:.38,side:THREE.DoubleSide,roughness:1,vertexColors:true});m.onBeforeCompile=s=>{decke(s,false);s.uniforms.uZeit=zeit;s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',starr);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uZeit;').replace('#include <begin_vertex>',`#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;transformed.x+=sin(uZeit*1.6+ph+position.z)*${wind.toFixed(3)}*position.y;\n#endif`)};m.customProgramCacheKey=()=>'pflanze'+wind;return m}
const MLAUB=pflanze(LAUB,.014),MNADEL=pflanze(NADEL,.008),MKORN=pflanze(KORN,.09),MGRAS=pflanze(HALME,.09),MRUEBE=pflanze(RUEBE,.05),RINDE=mitDecke(M('#4a3e30',1,0).clone()),FELS=mitDecke(M('#77736a',1,0).clone()),HOLZ=mitDecke(M('#6d5a42',1,0).clone()),STEIN=mitDecke(M('#8b877c',1,0).clone());
/* Karten: [vier Ecken], uv v=0 unten; Normale und Helligkeit je Karte */
function karten(l){const p=[],n=[],u=[],f=[];for(const k of l){const uv=[[0,0],[1,0],[1,1],[0,1]];for(const i of[0,1,2,0,2,3]){p.push(...k.e[i]);n.push(...k.n);u.push(...uv[i]);f.push(k.h,k.h,k.h)}}const g=new THREE.BufferGeometry();for(const[a,b,s]of[['position',p,3],['normal',n,3],['uv',u,2],['color',f,3]])g.setAttribute(a,new THREE.Float32BufferAttribute(b,s));return g}
function laubkrone(hoch,breit){const l=[],my=hoch*.62;for(let i=0;i<46;i++){const a=zz()*6.283,t=Math.acos(2*zz()-1),d=.45+.55*Math.sqrt(zz()),dir=new THREE.Vector3(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a));const beule=.8+.35*rausch(dir.x*2+i%3,dir.z*2+5);const c=new THREE.Vector3(dir.x*breit*d*beule,my+dir.y*hoch*.36*d*beule,dir.z*breit*d*beule),g=breit*(.42+zz()*.2);
  const x=new THREE.Vector3(zz()-.5,zz()-.5,zz()-.5).normalize(),y=new THREE.Vector3(zz()-.5,zz()-.5,zz()-.5).cross(x).normalize();const nn=dir.clone().add(new THREE.Vector3(0,.55,0)).normalize().toArray();
  l.push({e:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>c.clone().addScaledVector(x,s*g).addScaledVector(y,t*g).toArray()),n:nn,h:.45+.55*d*(.62+.38*(dir.y*.5+.5))*1.05})}return karten(l)}
function nadelkrone(hoch,breit){const l=[];const st=11;for(let s=0;s<st;s++){const t=s/(st-1),r=breit*(1-t*.9)*(.9+zz()*.2),y=hoch*(.16+.76*t),n=t>.8?4:6;for(let i=0;i<n;i++){const a=i/n*6.283+s*1.1+zz()*.4,cx=Math.cos(a),cz=Math.sin(a),b=r*.62;l.push({e:[[-1,.02],[1,.02],[1,1],[-1,1]].map(([q,d])=>[cx*r*d-cz*b*q,y+hoch*.1-d*d*r*.42+(q*q)*-.05,cz*r*d+cx*b*q]),n:new THREE.Vector3(cx*.7,.8,cz*.7).normalize().toArray(),h:.55+.4*t})}}
 for(let i=0;i<3;i++){const a=i*1.05;l.push({e:[[-.16,.78],[.16,.78],[.1,1.04],[-.1,1.04]].map(([q,y])=>[Math.cos(a)*q*breit,hoch*y,Math.sin(a)*q*breit]),n:[0,1,0],h:.95})}return karten(l)}
const buschel=(b,h,n)=>karten(Array.from({length:n},(_,i)=>{const a=i/n*Math.PI,x=Math.cos(a)*b/2,z=Math.sin(a)*b/2;return{e:[[-x,-.04,-z],[x,-.04,z],[x,h,z],[-x,h,-z]],n:[0,1,0],h:1}}));
const ARTEN=[];for(let i=0;i<3;i++)ARTEN.push({krone:laubkrone(3+i*.25,1.15+i*.12),stamm:new THREE.CylinderGeometry(.07,.13,2,6).translate(0,1,0),mat:MLAUB});for(let i=0;i<2;i++)ARTEN.push({krone:nadelkrone(3.6+i*.5,1.0+i*.1),stamm:new THREE.CylinderGeometry(.04,.11,2.8,6).translate(0,1.4,0),mat:MNADEL});
const BUSCH={krone:laubkrone(1.1,.62),mat:MLAUB};/* Höhe der gemalten Bäume, daran richten sich die eigenen */[...ARTEN,BUSCH].forEach(a=>{a.krone.computeBoundingBox();a.gross=a.krone.boundingBox.max.y});
const WEIZEN={krone:buschel(.85,.6,2),mat:MKORN},GRUEN={krone:buschel(.7,.36,2),mat:MRUEBE},GRASB={krone:buschel(.6,.34,2),mat:MGRAS};neueWiese(pflanze);
const STEINE={krone:(()=>{const g=new THREE.IcosahedronGeometry(.3,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const s=.8+.4*rausch(p.getX(i)*6+9,p.getY(i)*6+p.getZ(i)*5+9);p.setXYZ(i,p.getX(i)*s*1.3,p.getY(i)*s*.7,p.getZ(i)*s)}g.computeVertexNormals();return g})(),mat:FELS};

/* ---- Häuser ---- */
const putz=(f)=>mitDecke(new THREE.MeshStandardMaterial({roughness:1,flatShading:true,map:leinwand(256,(g,n)=>{g.fillStyle=f;g.fillRect(0,0,n,n);for(let i=0;i<24;i++)fleck(g,n,zz()*n,zz()*n,15+zz()*35,i%2?'#5a503f20':'#ffffff12');for(let i=0;i<50;i++){g.fillStyle='#3a332814';g.fillRect(zz()*n,0,2+zz()*5,zz()*n)}for(const x of[34,98,162,226]){g.fillStyle='#6d6252';g.fillRect(x-17,76,34,62);g.fillStyle='#23282a';g.fillRect(x-12,81,24,52);g.fillStyle='#8d8674';g.fillRect(x-1.5,81,3,52);g.fillRect(x-12,102,24,3)}g.fillStyle='#4a443830';g.fillRect(0,215,n,41)})}));
const WAND=['#b3a789','#a59478','#a9a294','#9c8a6e'].map(putz);
const DACH=['#6b4436','#5c4034','#57504a'].map(f=>mitDecke(new THREE.MeshStandardMaterial({roughness:.95,map:leinwand(256,(g,n)=>{g.fillStyle=f;g.fillRect(0,0,n,n);for(let y=0;y<32;y++){for(let x=0;x<32;x++){g.fillStyle=zz()>.5?'rgba(255,220,190,'+zz()*.13+')':'rgba(15,10,8,'+zz()*.25+')';g.fillRect(x*8+(y%2)*4,y*8,7,7)}g.fillStyle='rgba(10,8,6,.35)';g.fillRect(0,y*8+7,n,1.5)}for(let i=0;i<14;i++)fleck(g,n,zz()*n,zz()*n,12+zz()*30,'#4f553a30')})})));
const uvs=(g,f)=>{g=g.index?g.toNonIndexed():g;const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,...f(p.getX(i),p.getY(i),p.getZ(i),Math.abs(n.getX(i))>.6));return g};
/* Brücke mit Steinpfeilern, Bohlen und Geländer; die Fahrbahn ist in der Mitte etwas höher */
function bruecke(e,x,z,w,l,b){const B=new THREE.Group();B.position.set(x,0,z);B.rotation.y=w;e.add(B);const y=u=>.28+.75*(1-(u/l)**2),n=28;for(let i=0;i<n;i++){const u=(i+.5)/n*2*l-l;netz(B,new THREE.BoxGeometry(2*l/n-.05,.2,2*b),HOLZ,u,y(u),0,0,0,Math.atan2(-1.5*u/l/l,1))}
 for(const q of[1,-1]){for(let i=0;i<n;i+=2){const u=(i+1)/n*2*l-l;netz(B,new THREE.BoxGeometry(4*l/n+.02,.42,.3),STEIN,u,y(u)-.22,q*b,0,0,Math.atan2(-1.5*u/l/l,1));netz(B,new THREE.BoxGeometry(.16,.95,.16),HOLZ,u,y(u)+.5,q*(b-.12));netz(B,new THREE.BoxGeometry(4*l/n+.02,.12,.12),HOLZ,u,y(u)+.95,q*(b-.12),0,0,Math.atan2(-1.5*u/l/l,1))}
  netz(B,new THREE.BoxGeometry(1.2,1.5,.7),STEIN,q*(l-.3),.3,b+.15);netz(B,new THREE.BoxGeometry(1.2,1.5,.7),STEIN,q*(l-.3),.3,-b-.15);netz(B,new THREE.BoxGeometry(1.3,3.6,2*b-.5),STEIN,q*3.1,-1,0)}}

/* Felsblöcke: mehrere verformte Brocken, unten in der Erde */
const GRAU=["#8a8373","#7a7465","#968d79"].map(f=>mitDecke(new THREE.MeshStandardMaterial({roughness:1,map:leinwand(256,(g,n)=>{g.fillStyle=f;g.fillRect(0,0,n,n);for(let i=0;i<60;i++)fleck(g,n,zz()*n,zz()*n,8+zz()*34,i%3?'#2f2c2628':i%2?'#c9c2ad22':'#5d673c44');for(let i=0;i<70;i++){g.strokeStyle='#201d1840';g.lineWidth=1+zz()*2;g.beginPath();const x=zz()*n,y=zz()*n;g.moveTo(x,y);g.lineTo(x+(zz()-.5)*50,y+zz()*40);g.stroke()}})})));
const BROCKEN=Array.from({length:4},(_,k)=>{const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),kante=Math.round((rausch(x*1.7+k*7+9,y*1.7+z*1.7+9))*5)/5,s=.68+.42*kante+.1*rausch(x*6+20,y*6+z*5+20);p.setXYZ(i,x*s,y*s*1.05,z*s);g.attributes.uv.setXY(i,(x+z*.6)*.8,(y+z*.5)*.8)}g.computeVertexNormals();return g});
function felsblock(e,[x,z,r],i){for(let k=0;k<3;k++){const w=zz()*6.283,d=k?r*.55:0,X=x+Math.cos(w)*d,Z=z+Math.sin(w)*d,s=k?r*(.4+zz()*.25):r*(.8+zz()*.25),m=netz(e,BROCKEN[(i+k)%4],GRAU[(i*2+k)%3],X,hoehe(X,Z)+s*(k?.05:.22),Z,(zz()-.5)*.5,zz()*6.283,(zz()-.5)*.5);m.scale.set(s,s*(k?.8:1.05+zz()*.35),s)}}
const STANGE=mitDecke(M('#9a9c98',.5,.5).clone());
/* Hauptquartier: Fahnen, Antenne und Sandsäcke vor dem Palais */
function hqSchmuck(e){const{x,z}=STADT.amt,H=new THREE.Group();H.position.set(x,hoehe(x,z+8),z+6);e.add(H);const BLAU=mitDecke(new THREE.MeshStandardMaterial({color:'#2f5fae',roughness:.9,side:THREE.DoubleSide}));
 for(const q of[1,-1]){netz(H,rohr(.07,.09,8.4,8),STANGE,q*3.6,4.2,1.5);netz(H,new THREE.BoxGeometry(1.5,.07,.07),STANGE,q*3.6+q*.7,8,1.5);netz(H,new THREE.BoxGeometry(1.3,4.4,.06),BLAU,q*4.35,5.75,1.5)}
 for(let i=0;i<14;i++)for(let k=0;k<2;k++){if(Math.abs(i-6.5)<2)continue;netz(H,new THREE.CapsuleGeometry(.24,.6,3,7),HOLZ,(i-6.5)*.95+(k%2)*.4,.22+k*.4,3.4,0,0,Math.PI/2)}}
/* Zaun ums Gefangenenlager mit offenem Tor nach Süden und Westen; Baracken und Wachtürme stehen in dorf.js */
function lagerzaun(e){const L=LAGER;
 const seite=(x0,z0,x1,z1,offen)=>{const l=Math.hypot(x1-x0,z1-z0),n=Math.round(l/3),w=Math.atan2(-(z1-z0),x1-x0);for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;if(offen(x,z))continue;const y=hoehe(x,z);netz(e,new THREE.BoxGeometry(.16,2.3,.16),HOLZ,x,y+1.1,z);const X=x+(x1-x0)/n,Z=z+(z1-z0)/n;if(i<n&&!offen(X,Z)){const y2=hoehe(X,Z);for(const h of[.5,1,1.5,2])netz(e,new THREE.BoxGeometry(l/n,.035,.035),STANGE,(x+X)/2,(y+y2)/2+h,(z+Z)/2,0,w,Math.atan2(y2-y,l/n))}}},tor=(x,z)=>wegAbst(x,z)<5;
 const{x,z,a,b}=L;seite(x-a,z-b,x+a,z-b,tor);seite(x+a,z-b,x+a,z+b,tor);seite(x+a,z+b,x-a,z+b,tor);seite(x-a,z+b,x-a,z-b,tor)}
/* der eingesperrte Luftkampfjet in der großen Halle */
function hallenjet(e){const J=JETS.jaeger([1,0,0],false,4);J.traverse(o=>{if(o.isMesh)o.material=mitDecke(o.material.clone())});J.rotation.y=-Math.PI/2;J.scale.setScalar(1.05);J.position.set(HALLE.x,.25,HALLE.z);e.add(J)}

/* ---- Wasser ---- */
const NASS=new THREE.MeshStandardMaterial({color:'#26342f',roughness:.1,metalness:0,transparent:true,opacity:.9,envMapIntensity:1.5});
NASS.onBeforeCompile=s=>{decke(s,false);s.uniforms.uZeit=zeit;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;attribute vec3 lauf;attribute vec2 zug;varying vec3 vL;varying vec2 vZ;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vL=lauf;vZ=zug;');
 /* Strömung: lauf = Weg flussab, Abstand von der Mitte, Schaum; zug = Richtung. Zwei Schichten laufen verschieden schnell flussab. */
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;varying vec3 vL;varying vec2 vZ;uniform float uZeit;
float zf(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float wr(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(zf(i),zf(i+vec2(1,0)),f.x),mix(zf(i+vec2(0,1)),zf(i+vec2(1,1)),f.x),f.y);}
float well(vec2 l){return wr(vec2(l.x*.55-uZeit*1.05,l.y*1.5))+.6*wr(vec2(l.x*1.3-uZeit*2.1+7.,l.y*2.9+3.));}`).replace('#include <color_fragment>',`#include <color_fragment>
 float rand=abs(vL.y),kr=wr(vec2(vL.x*.16-uZeit*.24,vL.y*.5))*3.;
 float str=wr(vec2(vL.x*.42-uZeit*.8,vL.y*4.2+kr))*.6+wr(vec2(vL.x*1.1-uZeit*2.+20.,vL.y*8.-kr))*.4;
 float faden=smoothstep(.62,.95,str),ufer=smoothstep(3.6,6.2,rand)*(1.-step(8.6,rand));
 float gischt=smoothstep(.45,.8,wr(vec2(vL.x*1.7-uZeit*2.6,vL.y*3.2)));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.24,.2),ufer*.4);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.7,.68),clamp(faden*(.14+.16*ufer)*mix(.4,1.,1.-smoothstep(45.,110.,length(vViewPosition)))+vL.z*(.35+.65*gischt),0.,1.));`).replace('#include <normal_fragment_maps>',`
 vec2 q=vW.xz;vec2 n2=vec2(sin(q.x*1.7+q.y*.6+uZeit*1.1)+sin(q.x*.8-q.y*2.1-uZeit*.9)+.6*sin(q.x*4.1+q.y*3.3+uZeit*1.9),sin(q.y*1.9-q.x*.5+uZeit)+sin(q.y*.7+q.x*1.6-uZeit*1.2)+.6*sin(q.y*4.6-q.x*2.9-uZeit*2.1))*.022;
 float h0=well(vL.xy);vec2 hg=vec2(well(vL.xy+vec2(.12,0.))-h0,well(vL.xy+vec2(0.,.12))-h0)/.12*.085;n2=n2*.6-vZ*hg.x-vec2(-vZ.y,vZ.x)*hg.y;
 normal=normalize(normal+(viewMatrix*vec4(n2.x,0.,n2.y,0.)).xyz);`)};

/* ---- Straßen und Feldwege: Bänder mit Bildern vom Spielbesitzer (Pflaster in Bögen, Fahrspuren), folgen dem Verlauf aus karte.js. Nur Aussehen, die Regeln rechnen weiter mit den Abständen. ---- */
function bandStoff(datei,weg){const t=new THREE.TextureLoader().load(datei);t.colorSpace=THREE.SRGBColorSpace;t.wrapT=THREE.RepeatWrapping;t.anisotropy=16;
 const m=new THREE.MeshStandardMaterial({map:t,color:weg?new THREE.Color(.95,.9,.82):new THREE.Color(1.22,1.24,1.26),roughness:weg?1:.86,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 m.onBeforeCompile=s=>{decke(s,true);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float quer;varying float vQ;varying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvQ=quer;vW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vQ;varying vec3 vW;uniform sampler2D uErde;').replace('#include <map_fragment>',`#include <map_fragment>
 float grob=dot(texture2D(uErde,vW.xz/17.).rgb,vec3(.33))*11.;float q=abs(vQ);diffuseColor.rgb*=.82+.18*grob;
 ${weg?`float gruen=smoothstep(.0,.045,diffuseColor.g-diffuseColor.r*.97);/* Gras im Bild: dort schaut die Wiese des Spiels durch */diffuseColor.a*=(1.-gruen*mix(.7,1.,smoothstep(.45,.7,q)))*(1.-smoothstep(.72,1.,q+(grob-1.)*.25));`:`diffuseColor.rgb*=mix(.82,1.,smoothstep(0.,.25,abs(q-.42)));diffuseColor.a*=1.-smoothstep(.985,1.,q);`}`);s.uniforms.uErde={value:ERDE}};
 m.customProgramCacheKey=()=>'band'+weg;return m}
function strassen(sz){const G=new THREE.Group();G.name='strassen';const laenge=l=>l.reduce((s,p,i)=>i?s+Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]):0,0),QT=[-1,-.6,-.2,.2,.6,1];
 [[WEGE,2,8.6,'bilder/feldweg.jpg',true],[STRASSEN,2.4,7.55,'bilder/pflaster.jpg',false]].forEach(([liste,halb,kachel,datei,weg],nr)=>{const pp=[],uv=[],qu=[],ix=[];
  for(const l of[...liste].sort((a,b)=>laenge(a)-laenge(b))){/* gleichmäßige Schritte von etwa 1 m */const q=[];l.forEach((p,i)=>{if(!i){q.push(p);return}const a=l[i-1],n=Math.max(1,Math.round(Math.hypot(p[0]-a[0],p[1]-a[1])));for(let k=1;k<=n;k++)q.push([a[0]+(p[0]-a[0])*k/n,a[1]+(p[1]-a[1])*k/n])});
   const andere=liste.filter(o=>o!==l),nah=(x,z)=>{let b=9;for(const o of andere)for(let i=1;i<o.length;i++){const[a,c]=o[i-1],[d,e]=o[i],u=d-a,v=e-c,t=Math.min(1,Math.max(0,((x-a)*u+(z-c)*v)/(u*u+v*v||1)));b=Math.min(b,Math.hypot(x-a-u*t,z-c-v*t))}return b};
   let weit=0,vor=false;q.forEach(([x,z],i)=>{const a=q[Math.max(0,i-3)],b=q[Math.min(q.length-1,i+3)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;if(i)weit+=Math.hypot(x-q[i-1][0],z-q[i-1][1]);
    if(aufBruecke(x,z)!==null||platzAbst(x,z)<.3){vor=false;return}/* an Kreuzungen läuft der Randstein aus */const rand=weg?1:.88+.12*Math.min(1,Math.max(0,(nah(x,z)-2.2)/2.5)),k=pp.length/3;
    for(const s of QT){const X=x+nx*halb*s,Z=z+nz*halb*s;pp.push(X,hoehe(X,Z)+.035,Z);uv.push(.5+.5*s*rand,weit/kachel);qu.push(s)}
    if(vor)for(let j=0;j<5;j++){const o=k-6+j,n=k+j;ix.push(o,o+1,n,o+1,n+1,n)}vor=true})}
  if(!ix.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('quer',new THREE.Float32BufferAttribute(qu,1));g.setIndex(ix);g.computeVertexNormals();
  const n=g.attributes.normal;if(n.getY(8)<0){for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];g.setIndex(ix);g.computeVertexNormals()}
  const m=new THREE.Mesh(g,bandStoff(datei,weg));m.receiveShadow=true;m.renderOrder=-10+nr;G.add(m)});sz.add(G)}

/* ---- Zusammenbau ---- */
/* rechnet in kleinen Stücken, damit Menü und Depot daneben flüssig bleiben. Der Zufall (zz) gehört dabei nur der Landschaft: Bäume stehen immer gleich. fortschritt(0 bis 1) */
export async function baueLandschaft(sz,fortschritt=()=>{}){holeHaeuser();holeBaeume();let saat=99;const luft=async f=>{const p=pause();if(!p)return;saat=saatStand();fortschritt(f);await p;saatSetzen(saat)};await pause(0);saatSetzen(99);
 /* Gitter innen fein, außen grob */
 const g=new THREE.PlaneGeometry(2,2,330,250).rotateX(-Math.PI/2),p=g.attributes.position,dehne=(s,i,a)=>{const b=Math.abs(s);return Math.sign(s)*(b<.72?b/.72*i:i+((b-.72)/.28)**2*(a-i))};
 for(let i=0;i<p.count;i++){if(i%800===0)await luft(.12*i/p.count);const x=dehne(p.getX(i),HX+12,390),z=dehne(p.getZ(i),HZ+12,330);p.setXYZ(i,x,hoehe(x,z),z)}g.computeVertexNormals();await luft(.13);
 const boden=new THREE.Mesh(g,BODEN);boden.receiveShadow=true;boden.frustumCulled=false;sz.add(boden);strassen(sz);await luft(.16);
 {const pp=[],ix=[],lf=[],zu=[];let weit=0;FLUSS.forEach(([x,z],i)=>{if(i)weit+=Math.hypot(x-FLUSS[i-1][0],z-FLUSS[i-1][1]);const a=FLUSS[Math.max(0,i-1)],b=FLUSS[Math.min(FLUSS.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l*8.5,nz=(b[0]-a[0])/l*8.5;pp.push(x+nx,WASSER,z+nz,x-nx,WASSER,z-nz);lf.push(-weit,8.5,0,-weit,-8.5,0);zu.push(-nz/8.5,nx/8.5,-nz/8.5,nx/8.5);if(i){const k=i*2;ix.push(k-2,k,k-1,k,k+1,k-1)}});const w=new THREE.BufferGeometry();w.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));w.setAttribute('normal',new THREE.Float32BufferAttribute(pp.map((_,i)=>i%3===1?1:0),3));w.setAttribute('lauf',new THREE.Float32BufferAttribute(lf,3));w.setAttribute('zug',new THREE.Float32BufferAttribute(zu,2));w.setIndex(ix);const m=new THREE.Mesh(w,NASS);m.frustumCulled=false;m.receiveShadow=true;sz.add(m)}
 const aussenWald=(x,z)=>wolkig(x/38+3.1,z/38+1)>.52&&wegAbst(x,z)>6&&flussAbst(x,z)>12,innen=(x,z)=>Math.abs(x)<HX&&Math.abs(z)<HZ,wald=(x,z)=>innen(x,z)?imWald(x,z):aussenWald(x,z);
 /* Bodenkarte */
 const D=splat.image.data,F=feldart.image.data,roh=new Float32Array(SW*SHP*3);
 for(let j=0;j<SHP;j++){await luft(.16+.3*j/SHP);for(let i=0;i<SW;i++){const x=((i+.5)/SW-.5)*SB,z=((j+.5)/SHP-.5)*SH,k=j*SW+i,wx=x+(rausch(x*.55,z*.55)-.5)*1.8,wz=z+(rausch(x*.55+40,z*.55)-.5)*1.8,f=feldBei(x*.75+wx*.25,z*.75+wz*.25),w=wegAbst(wx,wz);
  roh[k*3]=f&&w>3.4&&!wald(x,z)?1:0;roh[k*3+1]=wald(wx,wz)?1:0;roh[k*3+2]=w<(strasseAbst(wx,wz)<=w+.01?2.3:1.7)?1:ORTE.some(o=>Math.hypot(x-o.x,z-o.z)<19)&&rausch(x*.4,z*.4)>.52?.55:inStadt(x,z)&&w<13?(w<3.1+rausch(x*.5,z*.5)?.62:rausch(x*.3,z*.3)>.66?.5:.12):0;F[k*4+2]=strasseAbst(x,z)<4?255:0;
  if(f){F[k*4]=((FELDER[f[0]][4]/Math.PI+1)%1)*255;F[k*4+1]=FELDER[f[0]][5]*255}F[k*4+3]=255;D[k*4+3]=Math.min(255,Math.max(0,(wolkig(x/19,z/19)-.2)*1.6*255))}}
 for(let j=0;j<SHP;j++){await luft(.46+.14*j/SHP);for(let i=0;i<SW;i++)for(let c=0;c<3;c++){let s=0,n=0;const r=c?2:1;for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){const y=j+b,x=i+a;if(x<0||y<0||x>=SW||y>=SHP)continue;s+=roh[(y*SW+x)*3+c];n++}D[(j*SW+i)*4+c]=s/n*255}}
 splat.needsUpdate=feldart.needsUpdate=true;
 /* Pflanzen */
 const lager=new Map();const setze=(art,x,z,s,knick=0,hoch=1,farbe=null,dreh=zz()*6.283)=>{if(DEKO.some(d=>Math.hypot(x-d[1],z-d[2])<d[4])||innen(x,z)&&(seeAbst(x,z)<1.08||platzAbst(x,z)<.6||HUETTEN.some(h=>Math.hypot(x-h[0],z-h[1])<3)||HAEUSER.some(h=>Math.hypot(x-h[0],z-h[1])<3.4)))return;const k=Math.abs(x)<HX+6&&Math.abs(z)<HZ+6?1+Math.min(3,Math.max(0,Math.floor((x/HX+1)*2)))+4*Math.min(2,Math.max(0,Math.floor((z/HZ+1)*1.5))):0;if(!lager.has(art))lager.set(art,Array.from({length:13},()=>[]));lager.get(art)[k].push({x,z,s,hoch,dreh,knick,lage:0,f:farbe||[.82+zz()*.34,.86+zz()*.26,.78+zz()*.3]})};
 const laub=()=>ARTEN[Math.floor(zz()*3)],nadel=()=>ARTEN[3+Math.floor(zz()*2)];
 for(let a=-HX-2;a<HX+2;a+=3)for(let b=-HZ-2;b<HZ+2;b+=3){if(b===-HZ-2)await luft(.62);const x=a+(zz()-.5)*2.4,z=b+(zz()-.5)*2.4;if(imWald(x,z)){setze(zz()<(wolkig(x/30+20,z/30)>.5?.75:.12)?nadel():laub(),x,z,1.45+zz()*.75,2);if(!imWald(x+3,z)||!imWald(x-3,z)||!imWald(x,z+3)||!imWald(x,z-3))for(let i=0;i<2;i++)setze(BUSCH,x+(zz()-.5)*3,z+(zz()-.5)*3,1+zz()*1.1)}
  else{const f=feldBei(x,z),w=wegAbst(x,z);if(!f&&w>4&&zz()<.018)setze(laub(),x,z,1.5+zz()*.6,2);if(!f&&w>3&&zz()<.045)setze(BUSCH,x,z,.8+zz()*1.1,1);if(f&&f[1]<1.1&&w>4&&zz()<.35)setze(BUSCH,x,z,.8+zz()*.9,1);if(!f&&zz()<.03)setze(STEINE,x,z,.6+zz()*1.1)}}
 for(let a=-196;a<196;a+=7)for(let b=-150;b<150;b+=7){if(b===-150)await luft(.66);const x=a+zz()*6,z=b+zz()*6;if(innen(x,z)||Math.abs(x)<HX+3&&Math.abs(z)<HZ+3)continue;if(aussenWald(x,z)?zz()<.92:zz()<.06&&wegAbst(x,z)>5&&flussAbst(x,z)>12)setze(wolkig(x/30+20,z/30)>.5?nadel():laub(),x,z,1.9+zz()*.8)}
 for(const[mx,mz,w,h,d,so]of FELDER){if(so===1)continue;await luft(.7);const art=so?GRUEN:WEIZEN,c=Math.cos(d),s=Math.sin(d);for(let u=-w/2+.5;u<w/2-.4;u+=so?1.25:.72)for(let v=-h/2+.5;v<h/2-.4;v+=so?.72:.66){const a=u+(zz()-.5)*.2,b=v+(zz()-.5)*.5,x=mx+c*a-s*b,z=mz+s*a+c*b;if(wegAbst(x,z)<3.6||imWald(x,z))continue;const k=.8+wolkig(x/9,z/9)*.45;setze(art,x,z,1.3+zz()*.3,1,k,[k*.92,k*.9,k*.86])}}
 for(let i=0;i<17000;i++){if(i%200===0)await luft(.72+.06*i/17000);const x=(zz()*2-1)*(HX+5),z=(zz()*2-1)*(HZ+5);if(!(inStadt(x,z)&&wegAbst(x,z)<11)&&rausch(x*.3,z*.3)>.42&&!feldBei(x,z)&&wegAbst(x,z)>2.4&&!imWald(x,z))setze(wuchs(x,z),x,z,.8+zz()*.65)}
 /* zusätzliches Gras mit eigenem Zufall, damit alles andere an seinem Platz bleibt */
 {let sa=4711;const z2=()=>(sa=(sa*16807)%2147483647)/2147483647;/* leichte Grafik: weniger davon */const wenig=window.grafik==='leicht',n1=wenig?30000:80000,n2=wenig?10000:26000;for(let i=0;i<n1;i++){if(i%200===0)await luft(.78+.1*i/n1);const x=(z2()*2-1)*(HX+5),z=(z2()*2-1)*(HZ+5),k=z2(),r=z2(),f=[.8+z2()*.34,.86+z2()*.26,.74+z2()*.3];if(!(inStadt(x,z)&&wegAbst(x,z)<2.9+rausch(x*.25+9,z*.25)*2.6)&&rausch(x*.3,z*.3)>.28&&!feldBei(x,z)&&wegAbst(x,z)>2.2&&flussAbst(x,z)>6.2&&!imWald(x,z))setze(wuchs(x,z),x,z,.7+k*.65,0,.7+r*.5,f,r*6.283)}
  /* in der Stadt wächst es zwischen den Häusern dichter */if(STADT)for(let i=0;i<n2;i++){if(i%200===0)await luft(.88);const x=-52+z2()*150,z=(z2()*2-1)*49,k=z2(),r=z2(),f=[.8+z2()*.34,.86+z2()*.26,.74+z2()*.3];if(rausch(x*.3+5,z*.3)>.3&&wegAbst(x,z)>2.8+rausch(x*.25+9,z*.25)*2.6&&!feldBei(x,z)&&!imWald(x,z))setze(wuchs(x,z),x,z,.6+k*.6,0,.7+r*.45,f,r*6.283)}}
 /* Schilf und Büsche am Ufer */
 for(let i=0;i<5200*BANK/75;i++){if(i%300===0)await luft(.88);const x=(zz()*2-1)*BANK*.64,z=(zz()*2-1)*(HZ+40),f=flussAbst(x,z);if(f<6||f>9.6||wegAbst(x,z)<5||rausch(x*.18+4,z*.18)<.42)continue;if(zz()<.035)setze(BUSCH,x,z,1+zz(),1);else setze(GRASB,x,z,1.5+zz()*1.1,1,1.7+zz()*.9,[.9,.95,.62])}
 /* eigene Bäume: auf der Karte alle Nadelbäume als Tannen, im Wald Eichen und Pappeln (am Fluss mehr Pappeln), frei stehend Kirschbäume und Kastanien bei den Häusern, Säulenpappeln an den Wegen, sonst breite Eichen und Kastanien. Büsche: Hasel an Wald und Fluss, sonst Holunder, manche in Blüte. Platz bleibt, die Höhe richtet sich nach dem gemalten Baum */
 let sockelBusch=BUSCH;
 {const B=await baumArten(pflanze),HOCH={tanne:1.05,kirsche:.95,eiche_wald:1.12,pappel_wald:1.28,eiche_frei:1.1,pappel_saeule:1.55,kastanie:1.05,hasel:1.3,holunder:1.15,holunder_bluete:1.15};if(B.holunder){const g=BUSCH.gross;sockelBusch={krone:B.holunder.krone.clone().scale(g,g,g),mat:B.holunder.mat}}
  const busch=p=>{const h=hash(p.x*2.3+5,p.z*3.1),wald=[0,4,-4].some(a=>[0,4,-4].some(b=>imWald(p.x+a,p.z+b)));return h<(wald||flussAbst(p.x,p.z)<14?.75:.15)?'hasel':h>(wald?.95:.78)?'holunder_bluete':'holunder'},wahl=p=>{const h=hash(p.x*2.3+5,p.z*3.1),haus=inStadt(p.x,p.z)||HAEUSER.some(q=>Math.hypot(p.x-q[0],p.z-q[1])<24);if(imWald(p.x,p.z))return h<(flussAbst(p.x,p.z)<26?.65:wolkig(p.x/17+7,p.z/17)>.55?.5:.2)?'pappel_wald':'eiche_wald';return haus?(h<.42?'kirsche':h<.74?'kastanie':'eiche_frei'):wegAbst(p.x,p.z)<10&&h<.6?'pappel_saeule':h>.8?'kastanie':'eiche_frei'};
  [...ARTEN,BUSCH].forEach((a,i)=>{const alt=lager.get(a);if(!alt)return;for(let k=1;k<13;k++)alt[k]=alt[k].filter(p=>{const n=a===BUSCH?busch(p):i>2?'tanne':wahl(p),z=B[n];if(!z)return true;if(!lager.has(z))lager.set(z,Array.from({length:13},()=>[]));p.s*=a.gross*HOCH[n];lager.get(z)[k].push(p);/* Büsche: verschieden breit und flach, daneben oft kleinere, damit keine Kugeln entstehen */if(a===BUSCH){const h=q=>hash(p.x*5.3+q*11,p.z*4.7+q),s=p.s;p.s=s*(.95+h(1)*.35);p.hoch=.55+h(2)*.4;for(let q=3;q<5;q++)if(h(q)<.62){const w=h(q+4)*6.283,d=s*(.38+h(q+6)*.3);lager.get(z)[k].push({...p,x:p.x+Math.cos(w)*d,z:p.z+Math.sin(w)*d,s:s*(.45+h(q+8)*.4),hoch:.6+h(q+10)*.5,dreh:h(q+12)*6.283,f:p.f.map(v=>v*(.9+h(q+14)*.2))})}}return false})});await luft(.9)}
 const mm=new THREE.Matrix4(),qq=new THREE.Quaternion(),q2=new THREE.Quaternion(),hoch=new THREE.Vector3(0,1,0),vp=new THREE.Vector3(),vs=new THREE.Vector3(),achse=new THREE.Vector3(),RG=4,kacheln=new Map(),laeden=[];const merke=(lad,j)=>{const p=lad.l[j],s=Math.floor(p.x/RG)+','+Math.floor(p.z/RG);if(!kacheln.has(s))kacheln.set(s,[]);kacheln.get(s).push([lad,j])};
 const stelle=(lad,j)=>{const p=lad.l[j];if(p.weg){mm.makeScale(0,0,0).setPosition(p.x,-9,p.z);if(p.nah>=0){lad.fein.setMatrixAt(p.nah,mm);lad.fein.instanceMatrix.needsUpdate=true}for(const m of lad.ms){m.setMatrixAt(j,mm);m.instanceMatrix.addUpdateRange(j*16,16);m.instanceMatrix.needsUpdate=true}return}qq.setFromAxisAngle(hoch,p.dreh);let sy=p.s*p.hoch;if(p.lage){if(p.knick===2)qq.premultiply(q2.setFromAxisAngle(achse.set(Math.sin(p.lage),0,-Math.cos(p.lage)).negate(),1.42));else sy*=.2}mm.compose(vp.set(p.x,hoehe(p.x,p.z)-.05+(p.lage&&p.knick===2?.25:0),p.z),qq,vs.set(p.s,sy,p.s));/* gerade als feiner Baum gezeichnet: der leichte verschwindet */if(p.nah>=0){lad.fein.setMatrixAt(p.nah,mm);lad.fein.instanceMatrix.needsUpdate=true;mm.makeScale(0,0,0).setPosition(p.x,-9,p.z)}for(const m of lad.ms){m.setMatrixAt(j,mm);if(lad.fertig)m.instanceMatrix.addUpdateRange(j*16,16);m.instanceMatrix.needsUpdate=true}};
 for(const[art,teile]of lager)for(let k=0;k<teile.length;k++){const l=teile[k];if(!l.length)continue;await luft(.92);const ms=[new THREE.InstancedMesh(art.krone,art.mat,l.length)];if(art.stamm)ms.push(new THREE.InstancedMesh(art.stamm,RINDE,l.length));const c=new THREE.Color();l.forEach((p,j)=>ms[0].setColorAt(j,c.setRGB(...p.f)));ms.forEach(m=>{m.castShadow=k>0&&art!==GRASB&&!art.flach&&art!==GRUEN&&art!==STEINE;m.receiveShadow=k>0;sz.add(m)});const lad={l,ms,baum:art.name&&art};l.forEach((p,j)=>{stelle(lad,j);merke(lad,j)});laeden.push(lad);ms.forEach(m=>m.computeBoundingSphere());lad.fertig=true}
 const tausch=nahTausch(sz,laeden,stelle);
 const dorf=new THREE.Group();/* Zufallsfolge wie früher, damit Bäume und Felsen gleich bleiben */for(const h of HAEUSER){zz();zz()}if(HALLE)hallenjet(dorf);if(LAGER)lagerzaun(dorf);if(STADT?.hq)hqSchmuck(dorf);/* wo Burgruine und Aussichtsturm stehen, liegen keine Blöcke */FELSEN.forEach((f,i)=>{if(!BAUTEN.some(([,x,z,,,a,b])=>Math.hypot(x-f[0],z-f[1])<Math.max(a,b)+1.8))felsblock(dorf,f,i)});sz.add(verschmelze(dorf));fortschritt(1);
 /* eigene Brücken: Stein in Brückstadt, sonst Holz; fehlt die Datei, stehen die einfachen da */
 {const feste=[...BRUECKEN];if(feste.length)await stelleBruecken(sz,feste,mitDecke).catch(f=>{console.warn('Brücken',f);const alt=new THREE.Group();for(const b of feste)bruecke(alt,...b);sz.add(verschmelze(alt))})}
 /* eigene Gebäude */
 let muehlrad=null;await stelleHaeuser(sz,HAEUSER,mitDecke,NASS).then(G=>{muehlrad=G.userData.rad||null}).catch(f=>console.warn('Häuser',f));
 /* Übergang vom Haus zum Boden */await baueSockel(sz,{busch:sockelBusch,stein:STEINE}).catch(f=>console.warn('Sockel',f));
 return{baeume:tausch,uhr(t){zeit.value=brunnenUhr.value=t;if(muehlrad)muehlrad.rotation.z=-(t*.75%6.2832)},
  /* Neue Schlacht: alles steht wieder */
  frisch(){kacheln.clear();for(const lad of laeden)lad.l.forEach((p,j)=>{if(p.weg||p.lage){p.weg=false;p.lage=0;stelle(lad,j)}merke(lad,j)})},
  /* Baugrund freimachen */
  raeume(x,z,a,b){for(let i=Math.floor((x-a)/RG);i<=Math.floor((x+a)/RG);i++)for(let k=Math.floor((z-b)/RG);k<=Math.floor((z+b)/RG);k++){const s=i+','+k,l=kacheln.get(s);if(l)kacheln.set(s,l.filter(([lad,j])=>{const p=lad.l[j];if(Math.abs(p.x-x)>a||Math.abs(p.z-z)>b)return true;p.weg=true;stelle(lad,j);return false}))}},
  /* Fahrzeuge drücken Getreide und Büsche nieder und werfen einzelne Bäume um */
  walze(x,z,r,w){for(let a=Math.floor((x-r)/RG);a<=Math.floor((x+r)/RG);a++)for(let b=Math.floor((z-r)/RG);b<=Math.floor((z+r)/RG);b++){const l=kacheln.get(a+','+b);if(!l)continue;for(let i=l.length-1;i>=0;i--){const[lad,j]=l[i],p=lad.l[j];if(!p.knick||(p.x-x)**2+(p.z-z)**2>r*r)continue;p.lage=w||.001;stelle(lad,j);l.splice(i,1)}}}}}
/* Himmel als Hintergrund und Umgebungslicht */
export function himmel(ren,sz){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d'),v=g.createLinearGradient(0,0,0,512);v.addColorStop(0,'#6f8fae');v.addColorStop(.3,'#9db2c0');v.addColorStop(.49,'#c9cfca');v.addColorStop(.51,'#8f927c');v.addColorStop(1,'#4c4a38');g.fillStyle=v;g.fillRect(0,0,1024,512);
 for(let i=0;i<70;i++){const x=zz()*1024,y=60+zz()*170,r=30+zz()*90,w=g.createRadialGradient(0,0,1,0,0,r);w.addColorStop(0,'rgba(245,243,236,.22)');w.addColorStop(1,'rgba(245,243,236,0)');g.save();g.translate(x,y);g.scale(1.8,.4);g.fillStyle=w;g.fillRect(-r,-r,2*r,2*r);g.restore()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;sz.background=t;const p=new THREE.PMREMGenerator(ren);sz.environment=p.fromEquirectangular(t).texture;p.dispose()}
