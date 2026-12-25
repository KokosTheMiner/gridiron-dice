/* Planungsbüro: ein gemalter Raum (bilder/planungsbuero.jpg, vom Spielbesitzer erstellt) mit leerer Karte und leerer Tafel.
   Karte, Wandkarte und Tafel werden perspektivisch hineingedruckt, die Modelle stehen in 3D passend darauf.
   Maße in Bildpunkten des Raumbildes; was auf der Karte steht, liefert lage.js. */
import * as THREE from 'three';
import {netz,M,rohr,leinwand} from './einheiten.js';
import {baue} from './modelle.js';
export const KX=[-6,906],KY=[-24,584];/* gezeigter Ausschnitt der Lagekarte */
const BB=2354,BH=1322,TB=4.05,TT=TB*(KY[1]-KY[0])/(KX[1]-KX[0]);
export const aufTisch=(x,y,h=0)=>new THREE.Vector3(((x-KX[0])/(KX[1]-KX[0])-.5)*TB,h,((y-KY[0])/(KY[1]-KY[0])-.5)*TT);
/* Abbildung aus vier Punktpaaren (Bildpunkt → Anteil 0–1 der Fläche) */
export function abbildung(von,nach){const A=[];von.forEach(([x,y],i)=>{const[u,v]=nach[i];A.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])});for(let i=0;i<8;i++){let p=i;for(let k=i;k<8;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k;[A[i],A[p]]=[A[p],A[i]];for(let k=0;k<8;k++)if(k!==i){const f=A[k][i]/A[i][i];for(let j=i;j<9;j++)A[k][j]-=f*A[i][j]}}const h=A.map((z,i)=>z[8]/z[i]);return new THREE.Matrix3().set(...h,1)}
const ECKEN=[[0,0],[1,0],[1,1],[0,1]],TISCH=[[634,556],[1703,552],[2021,968],[327,973]],TAFEL=[[885,1],[1451,1],[1432,322],[905,323]];
const anteil=(x,y)=>[(x-KX[0])/(KX[1]-KX[0]),(y-KY[0])/(KY[1]-KY[0])],WAND=[[[205.5,346],[741,346],[274,206],[648,105]],[[0,1],[1,1],anteil(150,338),anteil(796,170)]];
/* Kamera so gestellt, dass die 3D-Tischfläche genau auf der gemalten Karte liegt */
const KAMERA=[41.40085,-.0427,2.44384,4.82307,-.43803,-.01111,.00254];
export function kameraFehler(k,cam){cam.fov=k[0];cam.position.set(k[1],k[2],k[3]);cam.rotation.set(k[4],k[5],k[6],'YXZ');cam.updateMatrixWorld();cam.clearViewOffset();cam.aspect=BB/BH;cam.updateProjectionMatrix();let e=0;ECKEN.forEach(([u,v],i)=>{const p=new THREE.Vector3((u-.5)*TB,0,(v-.5)*TT).project(cam);e+=((p.x+1)/2*BB-TISCH[i][0])**2+((1-p.y)/2*BH-TISCH[i][1])**2});return e}
const BLATT=`varying vec2 v;uniform vec4 rand;uniform sampler2D raum,maske,karte,kreide;uniform mat3 hT,hW,hK;uniform float uhr,hell,flack;
vec2 durch(mat3 h,vec2 p){vec3 q=h*vec3(p,1.);return q.xy/q.z;}
float nah(vec2 p,vec2 m,vec2 r){vec2 d=(p-m)/r;return exp(-dot(d,d));}
void main(){vec2 p=rand.xy+vec2(v.x,1.-v.y)*rand.zw,o=p;
 /* die Leute atmen, die Flammen züngeln */
 p.y+=1.5*(sin(uhr*1.5)*nah(o,vec2(270.,480.),vec2(70.))+sin(uhr*1.35+1.)*nah(o,vec2(722.,425.),vec2(75.,60.))+sin(uhr*1.6+2.2)*nah(o,vec2(1078.,400.),vec2(75.,65.))+sin(uhr*1.42+3.)*nah(o,vec2(1428.,430.),vec2(75.,60.))+sin(uhr*1.55+4.)*nah(o,vec2(1760.,420.),vec2(80.,65.))+sin(uhr*1.38+5.)*nah(o,vec2(2260.,740.),vec2(90.,80.)));
 for(int i=0;i<3;i++){vec2 k=i==0?vec2(890.,490.):i==1?vec2(914.,508.):vec2(1555.,494.);float w=nah(o,k,vec2(9.,13.)),f=float(i)*2.1;p+=w*vec2(1.8*sin(uhr*7.+f+o.y*.25),2.2*sin(uhr*9.3+f));}
 vec2 q=p/vec2(${BB}.,${BH}.);vec3 c=texture2D(raum,q).rgb,m=texture2D(maske,q).rgb;
 vec3 a=texture2D(karte,clamp(durch(hT,p),0.,1.)).rgb,b=texture2D(karte,clamp(durch(hW,p),0.,1.)).rgb;vec4 k=texture2D(kreide,clamp(durch(hK,p),0.,1.));
 c*=mix(vec3(1.),a,m.r)*mix(vec3(1.),b*.92+.05,m.g);c=mix(c,k.rgb,k.a*m.b);
 float s=.16*flack*(nah(o,vec2(900.,500.),vec2(230.,120.))+nah(o,vec2(1555.,495.),vec2(200.,110.)));c*=hell*(1.+s);
 vec2 e=min(o,vec2(${BB}.,${BH}.)-o);float drin=smoothstep(0.,rand.w>${BH}.?70.:1.,e.y)*smoothstep(0.,1.,e.x);gl_FragColor=vec4(c*drin,1.);}`;
export function neuesBuero(ren,env,flaeche){const s=new THREE.Scene();s.environment=env;s.environmentIntensity=.35;
 const lade=(n,mip)=>{const t=new THREE.TextureLoader().load(new URL('./bilder/'+n,import.meta.url).href);t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;if(!mip){t.generateMipmaps=false;t.minFilter=THREE.LinearFilter}return t};
 const druck=(b,h,f)=>{const c=Object.assign(document.createElement('canvas'),{width:b,height:h}),g=c.getContext('2d');if(f){g.fillStyle=f;g.fillRect(0,0,b,h)}const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.anisotropy=ren.capabilities.getMaxAnisotropy();return t};
 const papier=druck(2048,Math.round(2048*TT/TB),'#fff'),kreide=druck(1212,690);
 const u={rand:{value:new THREE.Vector4(0,0,BB,BH)},raum:{value:lade('planungsbuero.jpg',true)},maske:{value:lade('planungsbuero-maske.png')},karte:{value:papier},kreide:{value:kreide},hT:{value:abbildung(TISCH,ECKEN)},hW:{value:abbildung(...WAND)},hK:{value:abbildung(TAFEL,ECKEN)},uhr:{value:0},hell:{value:1},flack:{value:0}};
 const bild0=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:BLATT,depthTest:false,depthWrite:false,toneMapped:false}));bild0.frustumCulled=false;bild0.renderOrder=-10;s.add(bild0);
 const karte=new THREE.Mesh(new THREE.PlaneGeometry(TB,TT),new THREE.ShadowMaterial({color:'#2a1604',opacity:.55}));karte.rotation.x=-Math.PI/2;karte.receiveShadow=true;s.add(karte);
 const licht=new THREE.SpotLight('#ffe2b4',34,9,.95,.6,1.7);licht.position.set(-.3,2.7,-.5);licht.target.position.set(0,0,0);licht.castShadow=true;licht.shadow.mapSize.set(2048,2048);licht.shadow.bias=-.0005;licht.shadow.normalBias=.008;licht.shadow.camera.near=.5;licht.shadow.camera.far=6;licht.shadow.radius=6;s.add(licht,licht.target);
 s.add(new THREE.HemisphereLight('#e9dcc0','#a88450',.9));const fuell=new THREE.DirectionalLight('#ffe6c0',.8);fuell.position.set(-1,2,4);s.add(fuell);
 /* Staub in der Luft */const nS=150,sp=new Float32Array(nS*3),sv=Array.from({length:nS},()=>[Math.random()*6.3,.02+Math.random()*.05]);for(let i=0;i<nS;i++){sp[i*3]=(Math.random()-.5)*5;sp[i*3+1]=.1+Math.random()*2;sp[i*3+2]=(Math.random()-.6)*3}const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));const punktBild=leinwand(32,(g,n)=>{const v=g.createRadialGradient(16,16,0,16,16,15);v.addColorStop(0,'rgba(255,255,255,1)');v.addColorStop(1,'rgba(255,255,255,0)');g.clearRect(0,0,n,n);g.fillStyle=v;g.fillRect(0,0,n,n)});s.add(new THREE.Points(sg,new THREE.PointsMaterial({map:punktBild,color:'#ffdca0',size:.014,transparent:true,opacity:.4,depthWrite:false,blending:THREE.AdditiveBlending})));
 const cam=new THREE.PerspectiveCamera(40,BB/BH,.1,30);kameraFehler(KAMERA,cam);
 const STAHL=M('#77756e',.35,.8),MESSING=M('#b08a3c',.35,.85),ROT=M('#9c2f1c',.6),GOLD=M('#d6a832',.6,.2);ROT.side=GOLD.side=THREE.DoubleSide;
 const figuren=new THREE.Group();s.add(figuren);const ring=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:'#d8501c',transparent:true,depthWrite:false,toneMapped:false}));ring.rotation.x=-Math.PI/2;s.add(ring);let ziel=null,uhr=0,stoss=0;
 /* Ausschnitt: Mausrad oder zwei Finger holen heran, Ziehen verschiebt */
 let zoom=1,zz1=1,mx=BB/2,my=BH/2;const finger=new Map();
 const ausschnitt=()=>{const r=flaeche.getBoundingClientRect(),a=r.width/r.height,gross=Math.max(Math.min(BB,BH*a),1800)/1.012;return[gross,gross/a,r]};
 const klemme=()=>{const[g,h0]=ausschnitt(),w=g/zz1,h=h0/zz1,k=(m,b,G)=>b>=G?G/2:Math.min(G-b/2,Math.max(b/2,m));mx=k(mx,w,BB);my=k(my,h,BH)};
 const rolle=(f,X,Y)=>{const r=flaeche.getBoundingClientRect(),v=u.rand.value,px=v.x+(X-r.left)/r.width*v.z,py=v.y+(Y-r.top)/r.height*v.w,n=Math.min(3.2,Math.max(1,zz1*f)),q=zz1/n;mx=px+(mx-px)*q;my=py+(my-py)*q;zz1=n;klemme()};
 flaeche.addEventListener('wheel',e=>{e.preventDefault();rolle(Math.exp(-e.deltaY*.0014),e.clientX,e.clientY)},{passive:false});
 flaeche.addEventListener('pointerdown',e=>finger.set(e.pointerId,[e.clientX,e.clientY]));addEventListener('pointerup',e=>finger.delete(e.pointerId));addEventListener('pointercancel',e=>finger.delete(e.pointerId));
 addEventListener('pointermove',e=>{const a=finger.get(e.pointerId);if(!a)return;const b=[e.clientX,e.clientY];if(finger.size===1){const f=u.rand.value.z/flaeche.clientWidth;mx-=(b[0]-a[0])*f;my-=(b[1]-a[1])*f;klemme()}else{const o=[...finger].find(([i])=>i!==e.pointerId)[1];rolle(Math.hypot(b[0]-o[0],b[1]-o[1])/Math.max(20,Math.hypot(a[0]-o[0],a[1]-o[1])),(b[0]+o[0])/2,(b[1]+o[1])/2)}finger.set(e.pointerId,b)});
 return{cam,s,u,get nah(){return zz1>1.01},naeher:rolle,
  /* Karte (SVG-Text, Grund weiß) aufs Papier drucken; Weiß lässt das gemalte Papier durch */
  drucke(svg){const c=papier.image,b=c.width,h=c.height,i=new Image();i.onload=()=>{const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,b,h);g.drawImage(i,0,0,b,h);const falte=(quer,p)=>{const v=quer?g.createLinearGradient(0,p-34,0,p+34):g.createLinearGradient(p-34,0,p+34,0);v.addColorStop(0,'rgba(96,66,28,0)');v.addColorStop(.49,'rgba(96,66,28,.2)');v.addColorStop(.52,'rgba(96,66,28,.03)');v.addColorStop(1,'rgba(96,66,28,0)');g.fillStyle=v;quer?g.fillRect(0,p-34,b,68):g.fillRect(p-34,0,68,h)};for(const k of[1,2,3])falte(false,b*k/4);for(const k of[1,2])falte(true,h*k/3);
    g.strokeStyle='rgba(110,66,24,.2)';g.lineWidth=7;g.beginPath();g.arc(b*.9,h*.84,58,.3,5.9);g.stroke();papier.needsUpdate=true};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)},
  /* Tafel mit Kreide beschreiben; die Überschrift steht schon im Bild */
  schreibe(titel,zeilen){const g=kreide.image.getContext('2d'),z=zeilen.slice(0,14),st=Math.min(63,560/z.length);g.clearRect(0,0,1212,690);g.font=`bold ${Math.round(Math.min(42,st*.72))}px "Segoe Print","Comic Sans MS",cursive`;z.forEach(([a,b],i)=>{const y=140+i*st;g.fillStyle='#f0ecdc';g.fillText(a,62,y,y<175?335:y>560?250:640);g.fillStyle=b==='Reserve'?'#cdbb88':'#f3c955';g.fillText(b,862,y,270)});g.globalCompositeOperation='destination-out';for(let i=0;i<9000;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.5})`;g.fillRect(Math.random()*1212,Math.random()*690,2,1.5)}g.globalCompositeOperation='source-over';kreide.needsUpdate=true},
  /* kleine Modelle: [{u,feind,x,y,dreh}] und Fähnchen für eroberte Orte */
  stelle(modelle,fahnen,zielOrt){for(const o of[...figuren.children])figuren.remove(o);for(const m of modelle){const b=baue(m.u,m.feind);b.g.scale.multiplyScalar(m.gr||.03);b.g.position.copy(aufTisch(m.x,m.y));b.g.rotation.y=m.dreh||0;figuren.add(b.g)}
   for(const[x,y,stern]of fahnen){const f=new THREE.Group();f.position.copy(aufTisch(x,y));netz(f,rohr(.004,.004,.2,8),STAHL,0,.1,0);netz(f,rohr(.022,.026,.012,16),MESSING,0,.006,0);const t=netz(f,new THREE.PlaneGeometry(.11,.07,6,1),stern?GOLD:ROT,.057,.163,0),a=t.geometry.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.sin((a.getX(i)+.055)*52)*.009);f.rotation.y=-.25;figuren.add(f)}ziel=zielOrt;ring.visible=!!ziel},
  /* Punkt der Lagekarte unter dem Zeiger */
  punkt(e){const r=flaeche.getBoundingClientRect(),v=u.rand.value,p=new THREE.Vector3(v.x+(e.clientX-r.left)/r.width*v.z,v.y+(e.clientY-r.top)/r.height*v.w,1).applyMatrix3(u.hT.value),a=p.x/p.z,b=p.y/p.z;return a<0||b<0||a>1||b>1?null:{x:KX[0]+a*(KX[1]-KX[0]),y:KY[0]+b*(KY[1]-KY[0])}},
  schirm(x,y,h=.06){const v=aufTisch(x,y,h).project(cam);return[(v.x+1)/2*flaeche.clientWidth,(1-v.y)/2*flaeche.clientHeight]},
  erschuettern(k=1){stoss=Math.max(stoss,k)},
  bild(dt){uhr+=dt;stoss*=Math.exp(-dt*1.1);const[g,h0,r]=ausschnitt(),c=ren.domElement.getBoundingClientRect();if(r.width<2||r.height<2)return;zoom+=(zz1-zoom)*Math.min(1,dt*12);klemme();const w=g/zoom,h=h0/zoom,wackel=stoss*stoss*3,v=u.rand.value,k=(m,b,G)=>b>=G?(G-b)/2:Math.min(G-b,Math.max(0,m-b/2));
   v.set(k(mx,w,BB)+Math.sin(uhr*41)*wackel,k(my,h,BH)+Math.sin(uhr*53)*wackel,w,h);cam.setViewOffset(BB,BH,v.x,v.y,w,h);
   u.uhr.value=uhr;u.flack.value=Math.sin(uhr*11)*.5+Math.sin(uhr*17.3+1)*.4+Math.random()*.25;const hell=stoss>.25&&Math.random()<stoss*.14?.72:1;u.hell.value+=(hell-u.hell.value)*.5;licht.intensity=34*u.hell.value;
   for(let i=0;i<nS;i++){const q=sv[i];sp[i*3]+=Math.sin(uhr*.4+q[0])*.0006;sp[i*3+1]-=q[1]*dt*(1+stoss*9);if(sp[i*3+1]<.05)sp[i*3+1]=2.1}sg.attributes.position.needsUpdate=true;
   if(ziel){const t=(uhr*.5)%1;ring.position.copy(aufTisch(...ziel,.004));ring.scale.setScalar(.085+t*.13);ring.material.opacity=(1-t)*.95}
   const x=r.left-c.left,y=c.bottom-r.bottom;ren.setScissorTest(true);ren.setScissor(x,y,r.width,r.height);ren.setViewport(x,y,r.width,r.height);ren.render(s,cam)},
  zu(){ren.setScissorTest(false);const e=ren.domElement;ren.setViewport(0,0,e.clientWidth,e.clientHeight)}}}
