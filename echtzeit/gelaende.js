/* Aussehen der Landschaft: Boden, Wasser, Pflanzen, Häuser, Himmel. Pflanzen und Häuser stammen aus hexpanzer/landschaft.js. */
import * as THREE from 'three';
import {zz,leinwand,fleck,netz,M,rohr,verschmelze} from './einheiten.js';
import {HX,HZ,hoehe,wolkig,rausch,hash,imWald,feldBei,FELDER,wegAbst,seeAbst,HAEUSER,WASSER} from './karte.js';
const korn=(grund,toene,n,lang)=>leinwand(1024,(g,w)=>{g.fillStyle=grund;g.fillRect(0,0,w,w);for(let i=0;i<60;i++)fleck(g,w,zz()*w,zz()*w,30+zz()*90,toene[i%toene.length]+'22');for(let i=0;i<n;i++){g.fillStyle=toene[Math.floor(zz()*toene.length)]+'88';g.fillRect(zz()*w,zz()*w,1+zz()*1.6,1+zz()*lang)}});
const GRAS=korn('#5b6238',['#6f7343','#4a5430','#7d7a4c','#3f4a2a','#686b3c'],60000,7);
const ERDE=korn('#5c4d38',['#6b5a42','#473a2a','#7a6a50','#3b3225','#665b41'],50000,2.5);
const SB=330,SH=230,SW=1100,SHP=767;
const splat=new THREE.DataTexture(new Uint8Array(SW*SHP*4),SW,SHP);splat.minFilter=splat.magFilter=THREE.LinearFilter;
const feldart=new THREE.DataTexture(new Uint8Array(SW*SHP*4),SW,SHP);feldart.minFilter=feldart.magFilter=THREE.NearestFilter;
const zeit={value:0};
const BODEN=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
BODEN.onBeforeCompile=s=>{Object.assign(s.uniforms,{uSplat:{value:splat},uFeld:{value:feldart},uGras:{value:GRAS},uErde:{value:ERDE}});
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D uSplat,uFeld,uGras,uErde;').replace('#include <map_fragment>',`
 vec2 P=vW.xz;vec2 uvS=P/vec2(${SB}.,${SH}.)+.5;
 vec4 s=texture2D(uSplat,uvS),f=texture2D(uFeld,uvS);bool rand=uvS.x<.004||uvS.x>.996||uvS.y<.004||uvS.y>.996;if(rand)s=vec4(0.,.5,0.,.5);
 vec3 gras=texture2D(uGras,P/6.7).rgb*.55+texture2D(uGras,P.yx/23.+.37).rgb*.45;
 gras*=mix(vec3(.82,.92,.8),vec3(1.32,1.17,.88),s.a);
 vec3 erde=texture2D(uErde,P/5.1).rgb*.6+texture2D(uErde,P.yx/17.).rgb*.4;
 float el=dot(erde,vec3(.33))*11.;
 float w=f.r*3.14159;float u=dot(P,vec2(cos(w),sin(w)));float fu=sin(u*6.2832/1.25)*(1.-smoothstep(.18,.5,fwidth(u)));
 vec3 korn=f.g<.4?vec3(.27,.22,.115):f.g<.75?vec3(.115,.15,.055):vec3(.115,.088,.055);korn*=(.55+.45*el)*(1.+.2*fu)*(.8+.4*s.a);
 vec3 c=mix(gras,erde*vec3(.72,.8,.55),smoothstep(.15,.75,s.g)*.85);c=mix(c,korn,smoothstep(.35,.62,s.r));
 c=mix(c,erde*vec3(1.25,1.2,1.1),smoothstep(.25,.8,s.b)*.9);
 if(!rand&&abs(P.x)<110.)c=mix(c,erde*vec3(.75,.7,.58),smoothstep(-.42,-.85,vW.y));
 diffuseColor.rgb=c;`)};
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
function haus(e,x,z,dreh,b,t,h){const H=new THREE.Group();H.position.set(x,hoehe(x,z)-.5,z);H.rotation.y=dreh;H.scale.setScalar(3.3);e.add(H);const i=Math.floor(zz()*4),st=Math.max(1,Math.round(h/.95));
 netz(H,uvs(new THREE.BoxGeometry(b,h,t),(x,y,z,s)=>[(s?z:x)/2.6+.5,(y/h+.5)*st]),WAND[i],0,h/2,0);const gh=t*.62;
 const gi=new THREE.Shape([[-t/2,0],[t/2,0],[0,gh]].map(p=>new THREE.Vector2(...p)));netz(H,uvs(new THREE.ExtrudeGeometry(gi,{depth:b-.02,bevelEnabled:false}).translate(0,0,-(b-.02)/2),(x,y)=>[x/2.6+.06,y/8+.02]),WAND[i],0,h,0,0,Math.PI/2);
 const la=Math.hypot(t/2+.14,gh+.17),wi=Math.atan2(gh,t/2),d=DACH[Math.floor(zz()*3)];for(const q of[1,-1])netz(H,uvs(new THREE.BoxGeometry(b+.22,.05,la),(x,y,z)=>[x/1.7,z/1.7]),d,0,h+gh/2-.04,q*(t/4+.04),q*wi);
 netz(H,new THREE.BoxGeometry(.18,.5,.18),FELS,b*.25,h+gh+.02,t*.12)}

/* ---- Wasser ---- */
const NASS=new THREE.MeshStandardMaterial({color:'#26342f',roughness:.1,metalness:0,transparent:true,opacity:.9,envMapIntensity:1.5});
NASS.onBeforeCompile=s=>{s.uniforms.uZeit=zeit;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uZeit;').replace('#include <normal_fragment_maps>',`
 vec2 q=vW.xz;vec2 n2=vec2(sin(q.x*1.7+q.y*.6+uZeit*1.1)+sin(q.x*.8-q.y*2.1-uZeit*.9)+.6*sin(q.x*4.1+q.y*3.3+uZeit*1.9),sin(q.y*1.9-q.x*.5+uZeit)+sin(q.y*.7+q.x*1.6-uZeit*1.2)+.6*sin(q.y*4.6-q.x*2.9-uZeit*2.1))*.022;
 normal=normalize(normal+(viewMatrix*vec4(n2.x,0.,n2.y,0.)).xyz);`)};

/* ---- Zusammenbau ---- */
export function baueLandschaft(sz){
 /* Gitter innen fein, außen grob */
 const g=new THREE.PlaneGeometry(2,2,250,190).rotateX(-Math.PI/2),p=g.attributes.position,dehne=(s,i,a)=>{const b=Math.abs(s);return Math.sign(s)*(b<.72?b/.72*i:i+((b-.72)/.28)**2*(a-i))};
 for(let i=0;i<p.count;i++){const x=dehne(p.getX(i),HX+12,390),z=dehne(p.getZ(i),HZ+12,330);p.setXYZ(i,x,hoehe(x,z),z)}g.computeVertexNormals();
 const boden=new THREE.Mesh(g,BODEN);boden.receiveShadow=true;boden.frustumCulled=false;sz.add(boden);
 for(const q of[1,-1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(56,54).rotateX(-Math.PI/2),NASS);m.position.set(-56*q,WASSER,24*q);m.receiveShadow=true;sz.add(m)}
 const aussenWald=(x,z)=>wolkig(x/38+3.1,z/38+1)>.52&&wegAbst(x,z)>6,innen=(x,z)=>Math.abs(x)<HX&&Math.abs(z)<HZ,wald=(x,z)=>innen(x,z)?imWald(x,z):aussenWald(x,z);
 /* Bodenkarte */
 const D=splat.image.data,F=feldart.image.data,roh=new Float32Array(SW*SHP*3);
 for(let j=0;j<SHP;j++)for(let i=0;i<SW;i++){const x=((i+.5)/SW-.5)*SB,z=((j+.5)/SHP-.5)*SH,k=j*SW+i,wx=x+(rausch(x*.55,z*.55)-.5)*1.8,wz=z+(rausch(x*.55+40,z*.55)-.5)*1.8,f=feldBei(x*.75+wx*.25,z*.75+wz*.25),w=wegAbst(wx,wz);
  roh[k*3]=f&&w>3.4&&!wald(x,z)?1:0;roh[k*3+1]=wald(wx,wz)?1:0;roh[k*3+2]=w<2?1:Math.abs(x)<24&&Math.abs(z)<15&&rausch(x*.4,z*.4)>.52?.55:0;
  if(f){F[k*4]=((FELDER[f[0]][4]/Math.PI+1)%1)*255;F[k*4+1]=FELDER[f[0]][5]*255}F[k*4+3]=255;D[k*4+3]=Math.min(255,Math.max(0,(wolkig(x/19,z/19)-.2)*1.6*255))}
 for(let j=0;j<SHP;j++)for(let i=0;i<SW;i++)for(let c=0;c<3;c++){let s=0,n=0;const r=c?2:1;for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){const y=j+b,x=i+a;if(x<0||y<0||x>=SW||y>=SHP)continue;s+=roh[(y*SW+x)*3+c];n++}D[(j*SW+i)*4+c]=s/n*255}
 splat.needsUpdate=feldart.needsUpdate=true;
 /* Pflanzen */
 const lager=new Map();const setze=(art,x,z,s,knick=0,hoch=1,farbe=null,dreh=zz()*6.283)=>{if(innen(x,z)&&(seeAbst(x,z)<1.08||HAEUSER.some(h=>Math.hypot(x-h[0],z-h[1])<3.4)))return;const k=Math.abs(x)<HX+6&&Math.abs(z)<HZ+6?1+Math.min(3,Math.max(0,Math.floor((x/HX+1)*2)))+4*Math.min(2,Math.max(0,Math.floor((z/HZ+1)*1.5))):0;if(!lager.has(art))lager.set(art,Array.from({length:13},()=>[]));lager.get(art)[k].push({x,z,s,hoch,dreh,knick,lage:0,f:farbe||[.82+zz()*.34,.86+zz()*.26,.78+zz()*.3]})};
 const laub=()=>ARTEN[Math.floor(zz()*3)],nadel=()=>ARTEN[3+Math.floor(zz()*2)];
 for(let a=-HX-2;a<HX+2;a+=3)for(let b=-HZ-2;b<HZ+2;b+=3){const x=a+(zz()-.5)*2.4,z=b+(zz()-.5)*2.4;if(imWald(x,z)){setze(zz()<(wolkig(x/30+20,z/30)>.5?.75:.12)?nadel():laub(),x,z,1.45+zz()*.75);if(!imWald(x+3,z)||!imWald(x-3,z)||!imWald(x,z+3)||!imWald(x,z-3))for(let i=0;i<2;i++)setze(BUSCH,x+(zz()-.5)*3,z+(zz()-.5)*3,1+zz()*1.1)}
  else{const f=feldBei(x,z),w=wegAbst(x,z);if(!f&&w>4&&zz()<.018)setze(laub(),x,z,1.5+zz()*.6,2);if(!f&&w>3&&zz()<.045)setze(BUSCH,x,z,.8+zz()*1.1,1);if(f&&f[1]<1.1&&w>4&&zz()<.35)setze(BUSCH,x,z,.8+zz()*.9,1);if(!f&&zz()<.03)setze(STEINE,x,z,.6+zz()*1.1)}}
 for(let a=-196;a<196;a+=7)for(let b=-150;b<150;b+=7){const x=a+zz()*6,z=b+zz()*6;if(innen(x,z)||Math.abs(x)<HX+3&&Math.abs(z)<HZ+3)continue;if(aussenWald(x,z)?zz()<.92:zz()<.06&&wegAbst(x,z)>5)setze(wolkig(x/30+20,z/30)>.5?nadel():laub(),x,z,1.9+zz()*.8)}
 FELDER.forEach(([mx,mz,w,h,d,so])=>{if(so===1)return;const art=so?GRUEN:WEIZEN,c=Math.cos(d),s=Math.sin(d);for(let u=-w/2+.5;u<w/2-.4;u+=so?1.25:.72)for(let v=-h/2+.5;v<h/2-.4;v+=so?.72:.66){const a=u+(zz()-.5)*.2,b=v+(zz()-.5)*.5,x=mx+c*a-s*b,z=mz+s*a+c*b;if(wegAbst(x,z)<3.6||imWald(x,z))continue;const k=.8+wolkig(x/9,z/9)*.45;setze(art,x,z,1.3+zz()*.3,1,k,[k*.92,k*.9,k*.86])}});
 for(let i=0;i<17000;i++){const x=(zz()*2-1)*(HX+5),z=(zz()*2-1)*(HZ+5);if(rausch(x*.3,z*.3)>.42&&!feldBei(x,z)&&wegAbst(x,z)>2.4&&!imWald(x,z))setze(GRASB,x,z,.9+zz()*.8)}
 const mm=new THREE.Matrix4(),qq=new THREE.Quaternion(),q2=new THREE.Quaternion(),hoch=new THREE.Vector3(0,1,0),vp=new THREE.Vector3(),vs=new THREE.Vector3(),achse=new THREE.Vector3(),RG=4,kacheln=new Map(),laeden=[];const merke=(lad,j)=>{const p=lad.l[j],s=Math.floor(p.x/RG)+','+Math.floor(p.z/RG);if(!kacheln.has(s))kacheln.set(s,[]);kacheln.get(s).push([lad,j])};
 const stelle=(lad,j)=>{const p=lad.l[j];if(p.weg){mm.makeScale(0,0,0).setPosition(p.x,-9,p.z);for(const m of lad.ms){m.setMatrixAt(j,mm);m.instanceMatrix.addUpdateRange(j*16,16);m.instanceMatrix.needsUpdate=true}return}qq.setFromAxisAngle(hoch,p.dreh);let sy=p.s*p.hoch;if(p.lage){if(p.knick===2)qq.premultiply(q2.setFromAxisAngle(achse.set(Math.sin(p.lage),0,-Math.cos(p.lage)).negate(),1.42));else sy*=.2}mm.compose(vp.set(p.x,hoehe(p.x,p.z)-.05+(p.lage&&p.knick===2?.25:0),p.z),qq,vs.set(p.s,sy,p.s));for(const m of lad.ms){m.setMatrixAt(j,mm);if(lad.fertig)m.instanceMatrix.addUpdateRange(j*16,16);m.instanceMatrix.needsUpdate=true}};
 for(const[art,teile]of lager)teile.forEach((l,k)=>{if(!l.length)return;const ms=[new THREE.InstancedMesh(art.krone,art.mat,l.length)];if(art.stamm)ms.push(new THREE.InstancedMesh(art.stamm,RINDE,l.length));const c=new THREE.Color();l.forEach((p,j)=>ms[0].setColorAt(j,c.setRGB(...p.f)));ms.forEach(m=>{m.castShadow=k>0&&art!==GRASB&&art!==GRUEN&&art!==STEINE;m.receiveShadow=k>0;sz.add(m)});const lad={l,ms};l.forEach((p,j)=>{stelle(lad,j);merke(lad,j)});laeden.push(lad);ms.forEach(m=>m.computeBoundingSphere());lad.fertig=true});
 const dorf=new THREE.Group();for(const h of HAEUSER)haus(dorf,...h);sz.add(verschmelze(dorf));
 return{uhr(t){zeit.value=t},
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
