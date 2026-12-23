/* Durchgehende Landschaft: Gelände mit Boden-Shader (Felder, Wald, angedeutete Sechsecke), Bäume, Getreide, Gras, Stadt */
import * as THREE from 'three';
import {zz,leinwand,fleck,netz,M,rohr,verschmelze} from './einheiten.js';
export const HR=4.7,DX=HR*Math.sqrt(3),DZ=HR*1.5;
/* Kartengröße: ZEILEN muss ungerade und MR gerade sein, ungerade Zeilen haben ein Feld weniger */
export const ZEILEN=13,BREIT=21,MQ=(BREIT-1)/2,MR=(ZEILEN-1)/2,RX=BREIT/2*DX,RZ=MR*DZ+HR;
const mitte=(q,r)=>[(q+(r&1)/2-MQ)*DX,(r-MR)*DZ];
const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
const rausch=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
const wolkig=(x,y)=>rausch(x,y)*.55+rausch(x*2.1+7,y*2.1)*.3+rausch(x*4.3,y*4.3+3)*.15;
export function hoehe(x,z){const e=Math.max(Math.abs(x)-RX-6,Math.abs(z)-RZ-5,0),t=Math.min(1,e/110);return(wolkig(x/34+5,z/34+9)-.5)*1.1+t*t*(3-2*t)*(wolkig(x/75+2,z/75)*30-4)}
export const ort=(q,r)=>{const[x,z]=mitte(q,r);return new THREE.Vector3(x,hoehe(x,z),z)};
const naechstes=(x,z)=>{let b=null,bd=1e9;const r0=Math.round(z/DZ)+MR;for(let r=r0-1;r<=r0+1;r++){const q=Math.round(x/DX+MQ-(r&1)/2),[a,c]=mitte(q,r),d=(a-x)**2+(c-z)**2;if(d<bd){bd=d;b=[q,r]}}return b};

/* ---- Bodentexturen ---- */
const korn=(grund,toene,n,lang)=>leinwand(1024,(g,w)=>{g.fillStyle=grund;g.fillRect(0,0,w,w);for(let i=0;i<60;i++)fleck(g,w,zz()*w,zz()*w,30+zz()*90,toene[i%toene.length]+'22');for(let i=0;i<n;i++){g.fillStyle=toene[Math.floor(zz()*toene.length)]+'88';g.fillRect(zz()*w,zz()*w,1+zz()*1.6,1+zz()*lang)}});
const GRAS=korn('#5b6238',['#6f7343','#4a5430','#7d7a4c','#3f4a2a','#686b3c'],60000,7);
const ERDE=korn('#5c4d38',['#6b5a42','#473a2a','#7a6a50','#3b3225','#665b41'],50000,2.5);
const PFLASTER=leinwand(1024,(g,w)=>{g.fillStyle='#4f4a42';g.fillRect(0,0,w,w);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const h=88+zz()*46;g.fillStyle=`rgb(${h},${h*.96},${h*.88})`;g.fillRect(x*16+(y%2)*8+1+zz(),y*16+1+zz(),13+zz()*2,13+zz()*2)}for(let i=0;i<40;i++)fleck(g,w,zz()*w,zz()*w,30+zz()*70,'#3f3a2e30')});
const SB=360,SH=250,SW=1280,SHP=889;
const splat=new THREE.DataTexture(new Uint8Array(SW*SHP*4),SW,SHP);splat.minFilter=splat.magFilter=THREE.LinearFilter;
const feldart=new THREE.DataTexture(new Uint8Array(SW*SHP*4),SW,SHP);feldart.minFilter=feldart.magFilter=THREE.NearestFilter;
const lage=new THREE.DataTexture(new Uint8Array(32*32*4),32,32);lage.minFilter=lage.magFilter=THREE.NearestFilter;lage.needsUpdate=true;
const zeit={value:0};
const BODEN=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
BODEN.onBeforeCompile=s=>{Object.assign(s.uniforms,{uSplat:{value:splat},uFeld:{value:feldart},uLage:{value:lage},uGras:{value:GRAS},uErde:{value:ERDE},uPfl:{value:PFLASTER},uZeit:zeit});
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;uniform sampler2D uSplat,uFeld,uLage,uGras,uErde,uPfl;uniform float uZeit;vec3 leucht;
const float DX=${DX.toFixed(5)},DZ=${DZ.toFixed(5)};`).replace('#include <map_fragment>',`
 vec2 P=vW.xz;vec2 uvS=P/vec2(${SB}.,${SH}.)+.5;
 vec4 s=texture2D(uSplat,uvS),f=texture2D(uFeld,uvS);if(uvS.x<.004||uvS.x>.996||uvS.y<.004||uvS.y>.996){s=vec4(0.,.5,0.,.5);}
 vec3 gras=texture2D(uGras,P/6.7).rgb*.55+texture2D(uGras,P.yx/23.+.37).rgb*.45;
 gras*=mix(vec3(.82,.92,.8),vec3(1.32,1.17,.88),s.a);
 vec3 erde=texture2D(uErde,P/5.1).rgb*.6+texture2D(uErde,P.yx/17.).rgb*.4;
 float el=dot(erde,vec3(.33))*11.;
 float w=f.r*3.14159;float u=dot(P,vec2(cos(w),sin(w)));float fu=sin(u*6.2832/1.05)*(1.-smoothstep(.18,.5,fwidth(u)));
 vec3 korn=f.g<.4?vec3(.27,.22,.115):f.g<.75?vec3(.115,.15,.055):vec3(.115,.088,.055);korn*=(.55+.45*el)*(1.+.2*fu)*(.8+.4*s.a);
 vec3 c=mix(gras,erde*vec3(.72,.8,.55),smoothstep(.15,.75,s.g)*.85);c=mix(c,korn,smoothstep(.35,.62,s.r));
 c=mix(c,mix(erde,texture2D(uPfl,P/4.6).rgb,.7),smoothstep(.3,.7,s.b));
 float bd=1e9;vec2 bc=vec2(0.);vec2 bq=vec2(-9.);float r0=floor(P.y/DZ+${MR}.5);
 for(int i=-1;i<=1;i++){float r=r0+float(i),o=mod(r,2.)*.5,q=floor(P.x/DX+${MQ}.-o+.5);vec2 m=vec2((q+o-${MQ}.)*DX,(r-${MR}.)*DZ);float d=dot(P-m,P-m);if(d<bd){bd=d;bc=m;bq=vec2(q,r);}}
 vec2 l=abs(P-bc);float rand=DX*.5-max(l.x,l.x*.5+l.y*.8660254);leucht=vec3(0.);
 bool drin=bq.y>=0.&&bq.y<${ZEILEN}.&&bq.x>=0.&&bq.x<(mod(bq.y,2.)>.5?${BREIT-1}.:${BREIT}.);
 if(drin){float fw=fwidth(P.x)+fwidth(P.y);float linie=(1.-smoothstep(.03,.1+fw*.7,rand));c*=1.-.17*linie;
  vec4 g=texture2D(uLage,(bq+.5)/32.);float saum=1.-smoothstep(.0,.85,rand);
  if(g.r>.8){vec3 z=vec3(.62,.2,.05);float a=.2+.34*saum;c=mix(c,z,a);leucht+=z*a*.35;}
  else if(g.r>.3){vec3 z=vec3(.72,.66,.36);float a=.12+.09*saum;c=mix(c,z,a);leucht+=z*a*.2;}
  if(g.g>.5){float a=(1.-smoothstep(.08,.2,rand))*(.6+.15*sin(uZeit*4.));c=mix(c,vec3(.95),a);leucht+=vec3(.25)*a;}
  if(g.b>.5){float a=1.-smoothstep(.08,.22,rand);c=mix(c,vec3(.9),a*.5);leucht+=vec3(.2)*a;}}
 diffuseColor.rgb=c;`).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=leucht;')};

/* ---- Pflanzen ---- */
function blattwerk(n,mal,mittel){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');mal(g,n);const d=g.getImageData(0,0,n,n).data;for(let i=0;i<d.length;i+=4)if(d[i+3]<128){[d[i],d[i+1],d[i+2]]=mittel}const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),n,n);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;t.flipY=false;t.needsUpdate=true;return t}
const ton=(a,b)=>{const t=zz();return`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t))})`};
const LAUB=blattwerk(256,(g,n)=>{for(let i=0;i<330;i++){const a=zz()*6.283,d=Math.sqrt(zz())*n*.43;g.save();g.translate(n/2+Math.cos(a)*d,n/2+Math.sin(a)*d);g.rotate(zz()*6.283);g.fillStyle=ton([58,72,34],[116,124,62]);g.beginPath();g.ellipse(0,0,8+zz()*6,3.5+zz()*3,0,0,7);g.fill();g.restore()}},[78,90,44]);
const NADEL=blattwerk(256,(g,n)=>{g.lineCap='round';for(let k=0;k<26;k++){const y=n*(.04+k/27*.92),w=n*.47*Math.sqrt(1-k/27*.8);for(const q of[1,-1])for(let i=0;i<13;i++){const x=n/2+q*w*i/13;g.strokeStyle=ton([34,48,30],[78,92,52]);g.lineWidth=2.6;g.beginPath();g.moveTo(x,y);g.lineTo(x+q*(9+zz()*9),y+9+zz()*12);g.stroke()}}},[50,64,38]);
const HALM=(a,b,aehre)=>blattwerk(128,(g,n)=>{for(let i=0;i<34;i++){const x=n*(.08+zz()*.84),h=n*(.5+zz()*.45),b2=(zz()-.5)*22;g.strokeStyle=ton(a,b);g.lineWidth=2.2;g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x,h*.6,x+b2,h);g.stroke();if(aehre){g.lineWidth=5;g.beginPath();g.moveTo(x+b2*.75,h*.84);g.lineTo(x+b2,h);g.stroke()}}},a.map((v,i)=>Math.round((v+b[i])/2)));
const KORN=HALM([118,102,62],[176,156,104],true),HALME=HALM([72,82,42],[128,128,72],false),RUEBE=HALM([52,72,32],[98,112,52],false);
const starr=THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0');
function pflanze(map,wind){const m=new THREE.MeshStandardMaterial({map,alphaTest:.38,side:THREE.DoubleSide,roughness:1,vertexColors:true});m.onBeforeCompile=s=>{s.uniforms.uZeit=zeit;s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',starr);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uZeit;').replace('#include <begin_vertex>',`#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;transformed.x+=sin(uZeit*1.6+ph+position.z)*${wind.toFixed(3)}*position.y;\n#endif`)};m.customProgramCacheKey=()=>'pflanze'+wind;return m}
const MLAUB=pflanze(LAUB,.014),MNADEL=pflanze(NADEL,.008),MKORN=pflanze(KORN,.09),MGRAS=pflanze(HALME,.09),MRUEBE=pflanze(RUEBE,.05),RINDE=M('#4a3e30',1,0),FELS=M('#77736a',1,0);
/* Karten: [vier Ecken], uv v=0 unten; Normale und Helligkeit je Karte */
function karten(l){const p=[],n=[],u=[],f=[];for(const k of l){const uv=[[0,0],[1,0],[1,1],[0,1]];for(const i of[0,1,2,0,2,3]){p.push(...k.e[i]);n.push(...k.n);u.push(...uv[i]);f.push(k.h,k.h,k.h)}}const g=new THREE.BufferGeometry();for(const[a,b,s]of[['position',p,3],['normal',n,3],['uv',u,2],['color',f,3]])g.setAttribute(a,new THREE.Float32BufferAttribute(b,s));return g}
function laubkrone(hoch,breit){const l=[],my=hoch*.62;for(let i=0;i<46;i++){const a=zz()*6.283,t=Math.acos(2*zz()-1),d=.45+.55*Math.sqrt(zz()),dir=new THREE.Vector3(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a));const beule=.8+.35*rausch(dir.x*2+i%3,dir.z*2+5);const c=new THREE.Vector3(dir.x*breit*d*beule,my+dir.y*hoch*.36*d*beule,dir.z*breit*d*beule),g=breit*(.42+zz()*.2);
  const x=new THREE.Vector3(zz()-.5,zz()-.5,zz()-.5).normalize(),y=new THREE.Vector3(zz()-.5,zz()-.5,zz()-.5).cross(x).normalize();const nn=dir.clone().add(new THREE.Vector3(0,.55,0)).normalize().toArray();
  l.push({e:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>c.clone().addScaledVector(x,s*g).addScaledVector(y,t*g).toArray()),n:nn,h:.45+.55*d*(.62+.38*(dir.y*.5+.5))*1.05})}return karten(l)}
function nadelkrone(hoch,breit){const l=[];const st=11;for(let s=0;s<st;s++){const t=s/(st-1),r=breit*(1-t*.9)*(.9+zz()*.2),y=hoch*(.16+.76*t),n=t>.8?4:6;for(let i=0;i<n;i++){const a=i/n*6.283+s*1.1+zz()*.4,cx=Math.cos(a),cz=Math.sin(a),b=r*.62;l.push({e:[[-1,.02],[1,.02],[1,1],[-1,1]].map(([q,d])=>[cx*r*d-cz*b*q,y+hoch*.1-d*d*r*.42+(q*q)*-.05,cz*r*d+cx*b*q]),n:new THREE.Vector3(cx*.7,.8,cz*.7).normalize().toArray(),h:.55+.4*t})}}
 for(let i=0;i<3;i++){const a=i*1.05;l.push({e:[[-.16,.78],[.16,.78],[.1,1.04],[-.1,1.04]].map(([q,y])=>[Math.cos(a)*q*breit,hoch*y,Math.sin(a)*q*breit]),n:[0,1,0],h:.95})}return karten(l)}
const buschel=(b,h,n)=>karten(Array.from({length:n},(_,i)=>{const a=i/n*Math.PI,x=Math.cos(a)*b/2,z=Math.sin(a)*b/2;return{e:[[-x,-.04,-z],[x,-.04,z],[x,h,z],[-x,h,-z]],n:[0,1,0],h:1}}));
const ARTEN=[];for(let i=0;i<3;i++)ARTEN.push({krone:laubkrone(3+i*.25,1.15+i*.12),stamm:new THREE.CylinderGeometry(.07,.13,2,6).translate(0,1,0),mat:MLAUB});for(let i=0;i<2;i++)ARTEN.push({krone:nadelkrone(3.6+i*.5,1.0+i*.1),stamm:new THREE.CylinderGeometry(.04,.11,2.8,6).translate(0,1.4,0),mat:MNADEL});
const BUSCH={krone:laubkrone(1.1,.62),mat:MLAUB};
const WEIZEN={krone:buschel(.85,.6,2),mat:MKORN},GRUEN={krone:buschel(.7,.36,2),mat:MRUEBE},GRASB={krone:buschel(.6,.34,2),mat:MGRAS};
const STEINE={krone:(()=>{const g=new THREE.IcosahedronGeometry(.3,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const s=.8+.4*rausch(p.getX(i)*6+9,p.getY(i)*6+p.getZ(i)*5+9);p.setXYZ(i,p.getX(i)*s*1.3,p.getY(i)*s*.7,p.getZ(i)*s)}g.computeVertexNormals();return g})(),mat:FELS};

/* ---- Häuser ---- */
const putz=(f)=>new THREE.MeshStandardMaterial({roughness:1,map:leinwand(256,(g,n)=>{g.fillStyle=f;g.fillRect(0,0,n,n);for(let i=0;i<24;i++)fleck(g,n,zz()*n,zz()*n,15+zz()*35,i%2?'#5a503f20':'#ffffff12');for(let i=0;i<50;i++){g.fillStyle='#3a332814';g.fillRect(zz()*n,0,2+zz()*5,zz()*n)}for(const x of[34,98,162,226]){g.fillStyle='#6d6252';g.fillRect(x-17,76,34,62);g.fillStyle='#23282a';g.fillRect(x-12,81,24,52);g.fillStyle='#8d8674';g.fillRect(x-1.5,81,3,52);g.fillRect(x-12,102,24,3)}g.fillStyle='#4a443830';g.fillRect(0,215,n,41)})});
const WAND=['#b3a789','#a59478','#a9a294','#9c8a6e'].map(putz);
const DACH=['#6b4436','#5c4034','#57504a'].map(f=>new THREE.MeshStandardMaterial({roughness:.95,map:leinwand(256,(g,n)=>{g.fillStyle=f;g.fillRect(0,0,n,n);for(let y=0;y<32;y++){for(let x=0;x<32;x++){g.fillStyle=zz()>.5?'rgba(255,220,190,'+zz()*.13+')':'rgba(15,10,8,'+zz()*.25+')';g.fillRect(x*8+(y%2)*4,y*8,7,7)}g.fillStyle='rgba(10,8,6,.35)';g.fillRect(0,y*8+7,n,1.5)}for(let i=0;i<14;i++)fleck(g,n,zz()*n,zz()*n,12+zz()*30,'#4f553a30')})}));
const uvs=(g,f)=>{g=g.index?g.toNonIndexed():g;const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,...f(p.getX(i),p.getY(i),p.getZ(i),Math.abs(n.getX(i))>.6));return g};
function haus(e,x,z,dreh,b,t,h){const H=new THREE.Group();H.position.set(x,hoehe(x,z)-.15,z);H.rotation.y=dreh;e.add(H);const i=Math.floor(zz()*4),st=Math.max(1,Math.round(h/.95));
 netz(H,uvs(new THREE.BoxGeometry(b,h,t),(x,y,z,s)=>[(s?z:x)/2.6+.5,(y/h+.5)*st]),WAND[i],0,h/2,0);const gh=t*.62;
 const gi=new THREE.Shape([[-t/2,0],[t/2,0],[0,gh]].map(p=>new THREE.Vector2(...p)));netz(H,uvs(new THREE.ExtrudeGeometry(gi,{depth:b-.02,bevelEnabled:false}).translate(0,0,-(b-.02)/2),(x,y)=>[x/2.6+.06,y/8+.02]),WAND[i],0,h,0,0,Math.PI/2);
 const la=Math.hypot(t/2+.14,gh+.17),wi=Math.atan2(gh,t/2),d=DACH[Math.floor(zz()*3)];for(const q of[1,-1])netz(H,uvs(new THREE.BoxGeometry(b+.22,.05,la),(x,y,z)=>[x/1.7,z/1.7]),d,0,h+gh/2-.04,q*(t/4+.04),q*wi);
 netz(H,new THREE.BoxGeometry(.18,.5,.18),FELS,b*.25,h+gh+.02,t*.12)}

/* ---- Zusammenbau ---- */
export function neueLandschaft(sz){let gruppe=null,laeden=[],verzeichnis=new Map(),zuletzt='';
 const netzG=new THREE.PlaneGeometry(760,640,230,194).rotateX(-Math.PI/2);{const p=netzG.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,hoehe(p.getX(i),p.getZ(i)));netzG.computeVertexNormals()}
 const flaeche=new THREE.Mesh(netzG,BODEN);flaeche.receiveShadow=true;sz.add(flaeche);
 function baue(karte,nr,FAHNE){if(gruppe){sz.remove(gruppe);gruppe.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh)o.geometry.dispose()})}gruppe=new THREE.Group();sz.add(gruppe);
  const aussen=(q,r)=>{const[x,z]=mitte(q,r),w=wolkig(x/38+nr*3.1,z/38+nr);return w>.55?'wald':hash(q+nr*7,r*3+nr)<.36?'acker':'wiese'};
  const typ=(q,r)=>karte.get(q+','+r)||aussen(q,r),winkel=(q,r)=>{const[a,b]=grob(q,r);return Math.floor(hash(a*3+nr,b+5)*8)/8},rain=(x,z,q,r,g)=>{const[mx,mz]=mitte(q,r),ax=Math.abs(x-mx),az=Math.abs(z-mz);if(DX/2-Math.max(ax,ax*.5+az*.866)>=g)return false;const n=naechstes(mx+(x-mx)*1.35,mz+(z-mz)*1.35);return typ(...n)!=="acker"||sorte(...n)!==sorte(q,r)},grob=(q,r)=>[Math.floor((q+(r>>1)+40)/3),Math.floor((r+20)/2)],sorte=(q,r)=>{const[a,b]=grob(q,r),h=hash(a*3+11,b*5+nr);return h<.55?0:h<.8?.6:1};
  /* Bodenkarte mit unregelmäßigen Rändern */
  const D=splat.image.data,F=feldart.image.data,roh=new Float32Array(SW*SHP*3);
  for(let j=0;j<SHP;j++)for(let i=0;i<SW;i++){const x=((i+.5)/SW-.5)*SB,z=((j+.5)/SHP-.5)*SH;let wx=x+(rausch(x*.55,z*.55)-.5)*2.4+(rausch(x*1.7,z*1.7)-.5)*.9,wz=z+(rausch(x*.55+40,z*.55)-.5)*2.4+(rausch(x*1.7,z*1.7+40)-.5)*.9;
   let[q0,r0]=naechstes(wx,wz),t=typ(q0,r0);const k=j*SW+i,g0=naechstes(x,z),tg=typ(...g0);if(tg==='acker'&&t!=='wald'||t==='acker'){[q0,r0]=g0;t=tg}let ac=0;if(t==='acker'){ac=rain(x*.7+wx*.3,z*.7+wz*.3,q0,r0,.3)?0:1}
   roh[k*3]=ac;roh[k*3+1]=t==='wald'?1:0;roh[k*3+2]=t==='stadt'?1:0;F[k*4]=winkel(q0,r0)*255;F[k*4+1]=sorte(q0,r0)*255;F[k*4+3]=255;D[k*4+3]=Math.min(255,Math.max(0,(wolkig(x/19,z/19)-.2)*1.6*255))}
  const R=2;for(let j=0;j<SHP;j++)for(let i=0;i<SW;i++)for(let c=0;c<3;c++){let s=0,n=0;const rr=c===0?1:R;for(let b=-rr;b<=rr;b++)for(let a=-rr;a<=rr;a++){const y=j+b,x=i+a;if(x<0||y<0||x>=SW||y>=SHP)continue;s+=roh[(y*SW+x)*3+c];n++}D[(j*SW+i)*4+c]=s/n*255}
  splat.needsUpdate=feldart.needsUpdate=true;
  /* Pflanzen sammeln */
  const lager=new Map();const setze=(art,x,z,s,feld,d,hoch=1,farbe=null,dreh=zz()*6.283)=>{const innen=Math.abs(x)<RX+5&&Math.abs(z)<RZ+5;/* 0 außen, sonst Abschnitt 4 x 2 */const k=innen?1+Math.min(3,Math.max(0,Math.floor((x/RX+1)*2)))+(z>0?4:0):0;if(!lager.has(art))lager.set(art,Array.from({length:9},()=>[]));lager.get(art)[k].push({x,z,s,hoch,dreh,feld,d,vorn:0,f:farbe||[.82+zz()*.34,.86+zz()*.26,.78+zz()*.3]})};
  for(let r=MR-17;r<=MR+17;r++)for(let q=MQ-21;q<=MQ+21;q++){const[mx,mz]=mitte(q,r);if(Math.abs(mx)>174||Math.abs(mz)>121)continue;const t=typ(q,r),brett=karte.has(q+','+r),feld=q+','+r,nah=Math.abs(mx)<RX+9&&Math.abs(mz)<RZ+9;
   if(t==='wald'){const n=nah?17:9,nadelig=wolkig(mx/30+20+nr,mz/30)>.5;for(let i=0;i<n;i++){const a=i*2.4+zz()*.9,d=Math.sqrt((i+.4)/n)*4.5,x=mx+Math.cos(a)*d,z=mz+Math.sin(a)*d;setze(ARTEN[zz()<(nadelig?.75:.12)?3+Math.floor(zz()*2):Math.floor(zz()*3)],x,z,(nah?.72:1.05)+zz()*.42,feld,d)}if(nah)for(let i=0;i<7;i++){const a=zz()*6.283,d=2.9+zz()*1.8;setze(BUSCH,mx+Math.cos(a)*d,mz+Math.sin(a)*d,.6+zz()*.6,feld,d)}}
   else if(t==='acker'&&nah){const w=winkel(q,r)*Math.PI,so=sorte(q,r);if(so<1){const art=so?GRUEN:WEIZEN,ab=so?.5:.46;for(let a=-4.8;a<4.8;a+=so?.95:.5)for(let b=-4.8;b<4.8;b+=ab){const u=a+(zz()-.5)*.18,v=b+(zz()-.5)*.4,x=mx+Math.cos(w)*u-Math.sin(w)*v,z=mz+Math.sin(w)*u+Math.cos(w)*v;if(naechstes(x,z).join()!==feld||rain(x,z,q,r,.6))continue;const h=.8+wolkig(x/9,z/9)*.45;setze(art,x,z,.9+zz()*.25,feld,Math.hypot(x-mx,z-mz),h,[h*.92,h*.9,h*.86])}}
    if(hash(q*5,r+nr)<.4){const k=Math.floor(zz()*6)*Math.PI/3+Math.PI/6;for(let i=-3;i<=3;i++)if(zz()<.8)setze(BUSCH,mx+Math.cos(k)*4.0-Math.sin(k)*i*.72,mz+Math.sin(k)*4.0+Math.cos(k)*i*.72,.5+zz()*.6,feld,4)}}
   else if(t==='wiese'&&nah){for(let i=0;i<(brett?75:40);i++){const x=mx+(zz()-.5)*DX,z=mz+(zz()-.5)*DZ*1.2;if(rausch(x*.4,z*.4)>.38)setze(GRASB,x,z,.7+zz()*.7,null,9)}for(let i=0;i<4;i++)if(zz()<.32){const a=zz()*6.283,d=3.3+zz()*1.2;setze(BUSCH,mx+Math.cos(a)*d,mz+Math.sin(a)*d,.45+zz()*.7,feld,d)}if(zz()<.28)setze(ARTEN[Math.floor(zz()*3)],mx+(zz()<.5?-1:1)*(3.3+zz()*.5),mz-1.5-zz()*1.5,.75+zz()*.35,feld,4);if(zz()<.35){const a=zz()*6.283;setze(STEINE,mx+Math.cos(a)*3.7,mz+Math.sin(a)*3.7,.5+zz()*.8,null,9)}}
   else if(t==='stadt'){for(let i=0;i<5;i++){const a=i*1.257+.5;setze(ARTEN[i%3],mx+Math.cos(a)*1.5,mz+Math.sin(a)*1.5,.42+zz()*.15,feld,1)}for(let i=0;i<6;i++){const a=zz()*6.283;setze(BUSCH,mx+Math.cos(a)*4.4,mz+Math.sin(a)*4.4,.5+zz()*.5,feld,4.4)}}
   else if(t!=='stadt'&&t!=='acker'&&zz()<.5)setze(ARTEN[Math.floor(zz()*3)],mx+(zz()-.5)*6,mz+(zz()-.5)*6,1+zz()*.3,feld,4)}
  laeden=[];verzeichnis=new Map();for(const[art,zwei]of lager)zwei.forEach((l,k)=>{if(!l.length)return;const ms=[new THREE.InstancedMesh(art.krone,art.mat,l.length)];if(art.stamm)ms.push(new THREE.InstancedMesh(art.stamm,RINDE,l.length));const c=new THREE.Color();ms.forEach((m,i)=>{m.castShadow=k>0&&art!==GRASB&&art!==GRUEN;m.receiveShadow=k>0;if(!i)l.forEach((p,j)=>m.setColorAt(j,c.setRGB(...p.f)));gruppe.add(m)});const lad={l,ms};laeden.push(lad);l.forEach((p,j)=>{stelle(lad,j,false);if(p.feld){if(!verzeichnis.has(p.feld))verzeichnis.set(p.feld,[]);verzeichnis.get(p.feld).push([lad,j])}});ms.forEach(m=>m.computeBoundingSphere())});
  zuletzt='';
  /* Stadt */
  const fahnen=new Map();for(const[ks,ka]of karte){if(ka!=='stadt')continue;const[sx,sz2]=mitte(...ks.split(',').map(Number)),dorf=new THREE.Group();for(let i=0;i<13;i++){const a=(i+.5)/14*6.283+1.85,d=3.3+zz()*.35;haus(dorf,sx+Math.cos(a)*d,sz2+Math.sin(a)*d,-a+Math.PI/2+(zz()-.5)*.3,1.05+zz()*.55,.85+zz()*.25,.95+zz()*(Math.sin(a)>.2?.25:1))}
  const tx=sx-3.0,tz=sz2-1.9,ty=hoehe(tx,tz);netz(dorf,uvs(new THREE.BoxGeometry(.85,2.7,.85),(x,y,z,s)=>[(s?z:x)/2.6+.13,y/2.7*2]),WAND[2],tx,ty+1.3,tz);netz(dorf,new THREE.ConeGeometry(.68,1.5,4),DACH[2],tx,ty+3.4,tz,0,Math.PI/4);
  gruppe.add(verschmelze(dorf));const fy=hoehe(sx+2.6,sz2+1.6);netz(gruppe,rohr(.03,.05,3.6,8),M('#5d564a',1,0),sx+2.6,fy+1.8,sz2+1.6);fahnen.set(ks,netz(gruppe,new THREE.PlaneGeometry(1.7,.95,10,1),FAHNE.null,sx+3.46,fy+3.05,sz2+1.6))}return fahnen}
 const mm=new THREE.Matrix4(),qq=new THREE.Quaternion(),hoch=new THREE.Vector3(0,1,0),vp=new THREE.Vector3(),vs=new THREE.Vector3();
 function stelle(lad,j,besetzt){const p=lad.l[j];let f=1;if(besetzt){const[q,r]=p.feld.split(',').map(Number),dz=p.z-mitte(q,r)[1];f=p.d<2.75?0:dz>.6?.55:.9}qq.setFromAxisAngle(hoch,p.dreh);mm.compose(vp.set(p.x,hoehe(p.x,p.z)-.03,p.z),qq,vs.set(p.s*(f||1e-4),p.s*p.hoch*(f||1e-4),p.s*(f||1e-4)));lad.ms.forEach(m=>{m.setMatrixAt(j,mm);m.instanceMatrix.needsUpdate=true})}
 return{baue,bild(t,einheiten){zeit.value=t;const b=new Set(einheiten.filter(u=>u.bild).map(u=>naechstes(u.bild.position.x,u.bild.position.z).join())),k=[...b].sort().join(';');if(k===zuletzt)return;const alt=new Set(zuletzt.split(';'));zuletzt=k;for(const f of new Set([...alt,...b]))if(alt.has(f)!==b.has(f))verzeichnis.get(f)?.forEach(([lad,j])=>stelle(lad,j,b.has(f)))},
  markiere(q,r,kanal,wert){lage.image.data[(r*32+q)*4+kanal]=wert;lage.needsUpdate=true},leere(...kanaele){const d=lage.image.data;for(let i=0;i<d.length;i+=4)for(const k of kanaele)d[i+k]=0;lage.needsUpdate=true}}}
/* Himmel als Hintergrund und Umgebungslicht */
export function himmel(ren,sz){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d'),v=g.createLinearGradient(0,0,0,512);v.addColorStop(0,'#6f8fae');v.addColorStop(.3,'#9db2c0');v.addColorStop(.49,'#c9cfca');v.addColorStop(.51,'#8f927c');v.addColorStop(1,'#4c4a38');g.fillStyle=v;g.fillRect(0,0,1024,512);
 for(let i=0;i<70;i++){const x=zz()*1024,y=60+zz()*170,r=30+zz()*90,w=g.createRadialGradient(0,0,1,0,0,r);w.addColorStop(0,'rgba(245,243,236,.22)');w.addColorStop(1,'rgba(245,243,236,0)');g.save();g.translate(x,y);g.scale(1.8,.4);g.fillStyle=w;g.fillRect(-r,-r,2*r,2*r);g.restore()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;sz.background=t;const p=new THREE.PMREMGenerator(ren);sz.environment=p.fromEquirectangular(t).texture;p.dispose()}
