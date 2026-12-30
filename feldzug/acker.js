/* Äcker, Korn, Rüben, Waldboden und Felsen. Alles gemalt bzw. gerechnet, nur Aussehen: Lage und Regeln stehen in karte.js.
   Eigener Zufall, damit Bäume und Häuser gleich stehen. Farben für den Boden stehen in BODEN_TEIL, für die Pflanzen bei ihren Bildern. */
import * as THREE from 'three';
import {hoehe,hash,rausch,FELDER} from './karte.js';
let saat=5;const zz=()=>(saat=(saat*16807)%2147483647)/2147483647,klemm=(x,a,b)=>Math.max(a,Math.min(b,x));
const farbe=(a,b,t=zz())=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),rgb=(f,k=1,al=1)=>`rgba(${f.map(v=>Math.round(klemm(v*k,0,255)))},${al})`,grau=(v,al=1)=>rgb([v,v,v],1,al);
const wenig=window.grafik==='leicht';

/* ---------- Kacheln ohne Naht: Farbe und Höhe (im Alphakanal) ---------- */
function relief(n,grund,mal){const L=[0,1].map(()=>{const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d',{willReadFrequently:true})}),[g,h]=L;g.fillStyle=grund;h.fillStyle='#808080';for(const a of L)a.fillRect(0,0,n,n);
 const rund=(x,y,r,f)=>{for(const a of x<r?[0,n]:x>n-r?[0,-n]:[0])for(const b of y<r?[0,n]:y>n-r?[0,-n]:[0]){for(const l of L){l.save();l.translate(x+a,y+b)}f();for(const l of L)l.restore()}};
 mal(g,h,rund);const d=g.getImageData(0,0,n,n).data,e=h.getImageData(0,0,n,n).data;for(let i=0;i<d.length;i+=4)d[i+3]=e[i];
 const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}
const wolke=(g,rund,n,anz,toene,r,al)=>{for(let i=0;i<anz;i++){const s=r*(.5+zz()),f=toene[i%toene.length];rund(zz()*n,zz()*n,s,()=>{const v=g.createRadialGradient(0,0,0,0,0,s);v.addColorStop(0,rgb(f,1,al));v.addColorStop(1,rgb(f,1,0));g.fillStyle=v;g.fillRect(-s,-s,2*s,2*s)})}};
const ecke=(g,s,p)=>{g.beginPath();p.forEach((r,i)=>{const a=i/p.length*6.283;g.lineTo(Math.cos(a)*s*r,Math.sin(a)*s*r)});g.closePath();g.fill()};
/* umgebrochene Erde: Schollen, Krümel, Steinchen und Strohreste (3 m) */
export const SCHOLLE=relief(1024,'#4d3c2a',(g,h,rund)=>{const n=1024;saat=101;wolke(g,rund,n,60,[[92,72,50],[62,46,31],[104,84,60],[54,40,27]],130,.45);wolke(h,rund,n,50,[[90,90,90],[165,165,165]],70,.5);
 for(let i=0;i<8200;i++){const s=2+zz()**4.5*32,p=Array.from({length:6+Math.floor(zz()*4)},()=>.68+zz()*.42),f=farbe([66,49,33],[112,90,64]),w=zz()*6.28;rund(zz()*n,zz()*n,s*1.5,()=>{g.rotate(w);h.rotate(w);const G=g.createRadialGradient(-s*.2,-s*.25,0,0,0,s*1.25);G.addColorStop(0,rgb(f,1.12,.8));G.addColorStop(.55,rgb(f,.95,.7));G.addColorStop(.85,rgb(f,.6,.4));G.addColorStop(1,rgb(f,.4,0));g.fillStyle=G;ecke(g,s*1.2,p);const v=h.createRadialGradient(0,0,0,0,0,s*1.1);v.addColorStop(0,grau(150+Math.min(100,s*4),.95));v.addColorStop(.7,grau(130+Math.min(70,s*3),.8));v.addColorStop(1,grau(90,.2));h.fillStyle=v;ecke(h,s*1.06,p)})}
 for(let i=0;i<26000;i++){g.fillStyle=zz()>.5?'rgba(150,124,92,.24)':'rgba(20,12,6,.32)';g.fillRect(zz()*n,zz()*n,1+zz()*2,1+zz()*2)}
 for(let i=0;i<130;i++){const s=2+zz()*5,f=farbe([118,110,96],[166,158,142]);rund(zz()*n,zz()*n,9,()=>{g.fillStyle=rgb(f);g.beginPath();g.ellipse(0,0,s,s*.7,zz()*3,0,7);g.fill();h.fillStyle=grau(205);h.beginPath();h.arc(0,0,s*.8,0,7);h.fill()})}
 for(let i=0;i<330;i++){const a=zz()*6.28,l=5+zz()*18;rund(zz()*n,zz()*n,26,()=>{g.strokeStyle=rgb(farbe([140,118,72],[188,166,112]),1,.8);g.lineWidth=1+zz()*1.2;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(Math.cos(a)*l*.5,Math.sin(a)*l*.5+3,Math.cos(a)*l,Math.sin(a)*l);g.stroke()})}});
/* Waldboden: altes Laub, Nadeln, Moos, Zweige (4 m) */
export const WALDBODEN=relief(1024,'#3a2d1e',(g,h,rund)=>{const n=1024;saat=211;wolke(g,rund,n,70,[[70,54,34],[44,34,22],[58,58,30],[82,64,40]],120,.5);wolke(h,rund,n,40,[[95,95,95],[160,160,160]],90,.5);
 const LAUBT=[[[84,58,32],[132,96,54]],[[62,44,28],[98,72,44]],[[118,92,50],[156,128,74]],[[72,66,34],[104,98,52]]];
 for(let i=0;i<5600;i++){const s=5+zz()*7,w=zz()*6.28,T=LAUBT[Math.floor(zz()**1.5*4)],f=farbe(T[0],T[1]),k=.62+.5*i/5600;rund(zz()*n,zz()*n,16,()=>{g.rotate(w);h.rotate(w);g.fillStyle='rgba(16,10,5,.4)';g.beginPath();g.ellipse(1.5,2,s,s*.56,0,0,7);g.fill();g.fillStyle=rgb(f,k);g.beginPath();g.moveTo(-s,0);g.quadraticCurveTo(-s*.2,-s*.85,s,0);g.quadraticCurveTo(-s*.2,s*.85,-s,0);g.fill();g.strokeStyle=rgb(f,k*.65,.8);g.lineWidth=.9;g.beginPath();g.moveTo(-s,0);g.lineTo(s,0);g.stroke();const v=h.createLinearGradient(0,-s*.5,0,s*.5),q=100+zz()*70;v.addColorStop(0,grau(q));v.addColorStop(.5,grau(q+50));v.addColorStop(1,grau(q));h.fillStyle=v;h.beginPath();h.ellipse(0,0,s*.9,s*.45,0,0,7);h.fill()})}
 for(let i=0;i<5200;i++){const a=zz()*6.28,l=5+zz()*7;rund(zz()*n,zz()*n,13,()=>{g.strokeStyle=rgb(farbe([88,62,34],[150,112,66]),1,.65);g.lineWidth=1;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*l,Math.sin(a)*l);g.stroke()})}
 for(let i=0;i<34;i++){const s=26+zz()*52,X=zz()*n,Y=zz()*n;for(let k=0;k<s*5;k++){const a=zz()*6.28,d=Math.sqrt(zz())*s*(.7+.5*rausch(Math.cos(a)*2+i,Math.sin(a)*2+9)),x=(X+Math.cos(a)*d+n)%n,y=(Y+Math.sin(a)*d+n)%n,r=2+zz()*3.4,f=farbe([54,70,26],[104,122,52]);rund(x,y,7,()=>{g.fillStyle=rgb(f,.7+zz()*.45,.85);g.beginPath();g.arc(0,0,r,0,7);g.fill();h.fillStyle=grau(175+zz()*50,.7);h.beginPath();h.arc(0,0,r,0,7);h.fill()})}}
 for(let i=0;i<46;i++){const w=zz()*6.28,l=22+zz()*70,b=1.6+zz()*2.6,f=farbe([70,58,44],[122,108,88]);rund(zz()*n,zz()*n,l+6,()=>{for(const[c,s,o]of[[g,'rgba(12,8,4,.5)',2.5],[g,rgb(f),0],[h,grau(235),0]]){c.strokeStyle=s;c.lineCap='round';c.lineWidth=b;c.save();c.rotate(w);c.beginPath();c.moveTo(-l*.8,o);c.quadraticCurveTo(0,o+l*.12,l*.8,o);c.stroke();c.lineWidth=b*.6;c.beginPath();c.moveTo(l*.1,o+l*.05);c.lineTo(l*.45,o-l*.25);c.stroke();c.restore()}})}});
/* Fels: Adern, Risse, Flechten (3 m) */
export const GESTEIN=relief(1024,'#837d70',(g,h,rund)=>{const n=1024;saat=307;wolke(g,rund,n,110,[[150,144,130],[98,92,82],[128,116,98],[112,112,106]],120,.4);wolke(h,rund,n,160,[[80,80,80],[190,190,190]],60,.45);
 for(let i=0;i<1500;i++){const s=6+zz()**2*40,p=Array.from({length:6},()=>.6+zz()*.5),f=farbe([92,86,76],[158,152,138]),q=90+zz()*110;rund(zz()*n,zz()*n,s*1.2,()=>{g.fillStyle=rgb(f,1,.2);ecke(g,s,p);h.fillStyle=grau(q,.3);ecke(h,s,p)})}
 for(let i=0;i<26000;i++){g.fillStyle=zz()>.5?'rgba(214,208,192,.2)':'rgba(30,27,22,.22)';g.fillRect(zz()*n,zz()*n,1+zz()*2,1+zz()*2)}
 for(let i=0;i<20;i++){let x=zz()*n,y=zz()*n,w=zz()*6.28,b=.8+zz()**2*3;for(let k=0;k<40;k++){w+=(zz()-.5)*.8;const l=5+zz()*11,X=Math.cos(w)*l,Y=Math.sin(w)*l,B=b*(1-k/42);rund(x,y,20,()=>{for(const[c,s,d]of[[g,'rgba(226,218,200,.16)',2],[g,'rgba(26,22,17,.7)',0],[h,grau(20,.85),0]]){c.strokeStyle=s;c.lineCap='round';c.lineWidth=B+(d?1:0);c.beginPath();c.moveTo(0,d);c.lineTo(X,Y+d);c.stroke()}});x=(x+X+n)%n;y=(y+Y+n)%n}}
 for(let i=0;i<48;i++){const s=8+zz()*24,X=zz()*n,Y=zz()*n,T=zz()<.6?[[142,146,118],[176,178,150]]:[[150,128,66],[178,154,86]];for(let k=0;k<s*4;k++){const a=zz()*6.28,d=zz()**.7*s;rund((X+Math.cos(a)*d+n)%n,(Y+Math.sin(a)*d+n)%n,5,()=>{g.fillStyle=rgb(farbe(T[0],T[1]),1,.45);g.beginPath();g.arc(0,0,1+zz()*3,0,7);g.fill()})}}});

/* ---------- Boden: Zusätze für den Bodenstoff in gelaende.js ---------- */
const MAX=16,A=Array.from({length:MAX},(_,i)=>new THREE.Vector4(...(FELDER[i]?[FELDER[i][0],FELDER[i][1],FELDER[i][2]/2,FELDER[i][3]/2]:[0,0,0,0]))),B=Array.from({length:MAX},(_,i)=>new THREE.Vector3(Math.cos(FELDER[i]?.[4]||0),Math.sin(FELDER[i]?.[4]||0),FELDER[i]?.[5]||0));
export const ACKER={uAcker:{value:A},uAckerW:{value:B},uScholle:{value:SCHOLLE},uWald:{value:WALDBODEN}};
/* weiches Rauschen und Beulen: h = Höhe in Metern, daraus Licht und Schatten */
const HELFER=`
float zfA(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float wrA(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(zfA(i),zfA(i+vec2(1,0)),f.x),mix(zfA(i+vec2(0,1)),zfA(i+vec2(1,1)),f.x),f.y);}
vec3 beule(vec3 n,float h,vec3 vp){vec3 sx=dFdx(vp),sy=dFdy(vp),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`;
export const BODEN_KOPF=`uniform sampler2D uScholle,uWald;uniform vec4 uAcker[${MAX}];uniform vec3 uAckerW[${MAX}];`+HELFER;
/* Nummer des Feldes steht in f.r; Kanten, Furchen und Vorgewende werden je Bildpunkt gerechnet, darum gibt es keine Treppen */
export const FELD_TEIL=`float bh=0.;vec3 fc=vec3(0.);float fm=0.;
 {int nr=int(f.r*255.+.5)-1;vec2 dx=dFdx(P),dy=dFdy(P);float grob=length(dx)+length(dy);
 if(nr>=0&&nr<${MAX}){vec4 A=uAcker[nr];vec3 B=uAckerW[nr];vec2 q=P-A.xy;q=vec2(q.x*B.x+q.y*B.y,-q.x*B.y+q.y*B.x);
  float n1=wrA(P*.55+3.),n2=wrA(P*2.3),r=min(A.z-abs(q.x),A.w-abs(q.y))+(n1-.5)*1.5+(n2-.5)*.6;
  fm=smoothstep(-.2,.45,r)*smoothstep(.32,.62,s.r+(n1-.5)*.35+(n2-.5)*.2);
  if(fm>0.){bool pflug=B.z>.8,ruebe=B.z>.4&&!pflug;
   /* am Feldende wird quer gewendet */bool quer=pflug&&A.w-abs(q.y)<2.1+(n1-.5)*.6;vec2 t=quer?q.yx:q;float br=ruebe?.625:pflug?.62:.24;
   float ph=(t.x+(quer?0.:A.z-.5))/br+(wrA(vec2(t.y*.3,t.x*.5))-.5)*(ruebe?.12:.5)+(wrA(t*vec2(3.,2.2))-.5)*.3;
   float rippe=mix(.5,.5+.5*cos(ph*6.2832),1.-smoothstep(.25,.6,grob/br));
   vec4 k1=textureGrad(uScholle,P/3.1,dx/3.1,dy/3.1);mat2 M=mat2(.8,.6,-.6,.8);vec4 k2=textureGrad(uScholle,M*P/7.7+.3,M*dx/7.7,M*dy/7.7);
   vec3 e=k1.rgb*(.45+dot(k2.rgb,vec3(.33))*9.);float nass=wrA(P*.13+5.)*.6+wrA(P*.5)*.4;
   if(pflug){fc=e*mix(.55,1.35,rippe)*mix(vec3(1.3,1.28,1.24),vec3(.72,.7,.7),smoothstep(.3,.75,nass));bh=rippe*.13+k1.a*.09;}
   else if(ruebe){fc=e*mix(.62,1.15,rippe)*mix(1.1,.8,nass);fc=mix(fc,vec3(.05,.075,.02),rippe*.35);bh=rippe*.08+k1.a*.04;}
   else{fc=mix(e*vec3(1.5,1.6,1.5),vec3(.21,.155,.075)*(.55+k1.a*.8),.45)*mix(.75,1.1,rippe)*mix(1.12,.85,nass);bh=k1.a*.04;}
   bh*=fm;}}}`;
export const WALD_TEIL=`vec4 wa=texture2D(uWald,P/4.3),wb=texture2D(uWald,mat2(.6,.8,-.8,.6)*P/10.9+.4);vec3 laub=wa.rgb*(.4+dot(wb.rgb,vec3(.33))*15.);
 laub=mix(laub,laub*vec3(.62,1.12,.5),smoothstep(.5,.8,wrA(P*.22+11.))*.8);float wm=smoothstep(.3,.62,s.g+(wrA(P*.8+20.)-.5)*.5+(wrA(P*3.1)-.5)*.25);`;

/* ---------- Pflanzen: unten liegt Zeile 0 ---------- */
function blatt(n,mittel,mal){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});mal(g,n);const d=g.getImageData(0,0,n,n).data;for(let i=0;i<d.length;i+=4)if(d[i+3]<110)[d[i],d[i+1],d[i+2]]=mittel;const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),n,n);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}
/* Korn: Halme, einzelne Blätter, Ähren aus Körnern mit Grannen */
const KORN=blatt(256,[158,132,78],(g,n)=>{saat=401;for(let i=0;i<64;i++){const x=n*(.05+zz()*.9),h=n*(.6+zz()*.28),k=(zz()-.5)*40,f=farbe([110,95,58],[156,136,90]),v=g.createLinearGradient(0,0,0,h);v.addColorStop(0,rgb([92,84,46],.7));v.addColorStop(.6,rgb(f,.88));v.addColorStop(1,rgb(f,1.05));g.strokeStyle=v;g.lineWidth=2.4;g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x,h*.6,x+k,h);g.stroke();
  if(zz()<.5){const y=h*(.3+zz()*.3),q=zz()>.5?1:-1;g.strokeStyle=rgb(f,.85);g.lineWidth=2.6;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+q*12,y+22,x+q*26,y+6);g.stroke()}
  const w=Math.atan2(h*.4,k)+(zz()-.5)*.3;g.save();g.translate(x+k,h);g.rotate(w-Math.PI/2);const e=farbe([128,106,64],[172,148,98]);for(let j=0;j<9;j++)for(const q of[-1,1]){g.fillStyle=rgb(e,(q>0?.72:.95)+.03*j);g.beginPath();g.ellipse(q*1.9,j*3.4-6,1.9,3.3,q*-.45,0,7);g.fill()}g.strokeStyle=rgb(e,1.08,.9);g.lineWidth=1.1;for(let j=0;j<5;j++){g.beginPath();g.moveTo(0,12+j*2);g.lineTo((j-2)*4,30+zz()*8);g.stroke()}g.restore()}});
/* ein Rübenblatt und ein Farnwedel, jeweils mit dem Stiel unten */
const RUEBE=blatt(128,[70,96,40],(g,n)=>{saat=409;const m=n/2,f=[76,106,42];g.fillStyle=rgb([128,140,82]);g.beginPath();g.moveTo(m-6,0);g.lineTo(m+6,0);g.lineTo(m+3,n*.5);g.lineTo(m-3,n*.5);g.fill();const v=g.createLinearGradient(0,n*.25,0,n);v.addColorStop(0,rgb(f,.7));v.addColorStop(1,rgb(f,1.2));g.fillStyle=v;g.beginPath();for(let i=0;i<=40;i++){const t=i/40*6.283,r=1+.05*Math.sin(t*9);g.lineTo(m+Math.sin(t)*n*.36*r*(1-.18*Math.cos(t+Math.PI)),n*.62-Math.cos(t)*n*.37*r)}g.fill();g.lineCap='round';g.strokeStyle='rgba(138,158,84,.8)';g.lineWidth=4;g.beginPath();g.moveTo(m,n*.2);g.lineTo(m,n*.9);g.stroke();g.lineWidth=2;for(let i=0;i<6;i++)for(const q of[-1,1]){const y=n*(.34+i*.09);g.beginPath();g.moveTo(m,y);g.quadraticCurveTo(m+q*n*.16,y+6,m+q*n*.27,y+17);g.stroke()}for(let i=0;i<60;i++){g.fillStyle=zz()>.5?'rgba(40,62,20,.25)':'rgba(140,164,80,.2)';g.beginPath();g.arc(m+(zz()-.5)*n*.6,n*(.32+zz()*.6),2+zz()*4,0,7);g.fill()}});
const FARN=blatt(128,[78,104,46],(g,n)=>{saat=419;const m=n/2;g.strokeStyle='#7c8048';g.lineWidth=4;g.beginPath();g.moveTo(m,0);g.lineTo(m,n*.97);g.stroke();for(let i=0;i<19;i++){const t=i/19,y=n*(.12+t*.84),l=n*.46*Math.sin(Math.PI*(.2+.8*t))**.8*(1-t*.35);for(const q of[-1,1]){const f=farbe([66,92,36],[116,140,66]);g.fillStyle=rgb(f,.8+t*.3);g.beginPath();g.moveTo(m,y-3.4);g.quadraticCurveTo(m+q*l*.6,y-1,m+q*l,y+l*.3);g.quadraticCurveTo(m+q*l*.5,y+8,m,y+4);g.fill()}}});
function netzAus(l){const p=[],no=[],u=[],f=[];for(const{e,uv,h=[1,1,1,1],n=[0,1,0]}of l)for(const k of[0,1,2,0,2,3]){p.push(...e[k]);no.push(...n);u.push(...uv[k]);f.push(h[k],h[k],h[k])}const g=new THREE.BufferGeometry();for(const[a,w,z]of[['position',p,3],['normal',no,3],['uv',u,2],['color',f,3]])g.setAttribute(a,new THREE.Float32BufferAttribute(w,z));return g}
/* Blätter im Kreis: steigen an und hängen außen über */
function rosette(anz,l,b,hoch){const o=[];for(let i=0;i<anz;i++){const a=(i+(i%2)*.23)/anz*6.283,c=Math.cos(a),s=Math.sin(a),k=.82+.36*hash(i,anz),y=hoch*(.75+.5*hash(i,3)),pkt=(r,q,h)=>[c*r*l*k-s*q*b/2,h*y,s*r*l*k+c*q*b/2],T=[[.03,-.04,0,.62],[.52,1,.55,.95],[1,.72,1,1.12]];for(let j=0;j<2;j++){const A=T[j],B=T[j+1];o.push({e:[pkt(A[0],-1,A[1]),pkt(A[0],1,A[1]),pkt(B[0],1,B[1]),pkt(B[0],-1,B[1])],uv:[[0,A[2]],[1,A[2]],[1,B[2]],[0,B[2]]],h:[A[3],A[3],B[3],B[3]],n:new THREE.Vector3(c*.35,1,s*.35).normalize().toArray()})}}return netzAus(o)}
/* Büschel aus geneigten Karten, damit auch der Blick von oben Ähren zeigt */
function garbe(b,h,n){const o=[];for(let i=0;i<n;i++){const a=(i+.2)/n*Math.PI,c=Math.cos(a),s=Math.sin(a),k=(i%2?1:-1)*h*.34,d=(i-(n-1)/2)*b*.16;o.push({e:[[-1,0],[1,0],[1,1],[-1,1]].map(([q,t])=>[c*q*b/2-s*(d+k*t),t?h:-.04,s*q*b/2+c*(d+k*t)]),uv:[[0,0],[1,0],[1,1],[0,1]],h:[.62,.62,1.05,1.05]})}return netzAus(o)}
/* stoff kommt aus gelaende.js (Wind, Nebel des Krieges, Licht) */
export function ackerPflanzen(stoff){return{WEIZEN:{krone:garbe(.98,.62,3),mat:stoff(KORN,.09)},GRUEN:{krone:rosette(wenig?5:7,.36,.26,.24),mat:stoff(RUEBE,.02),flach:true},FARN:{krone:rosette(wenig?5:7,.6,.3,.34),mat:stoff(FARN,.03),flach:true}}}

/* ---------- Felsen: Brocken mit Bruchflächen, Bild von drei Seiten, oben Moos ---------- */
const rausch3=(x,y,z)=>(rausch(x+z*.71+31,y+17)+rausch(y+x*.37+53,z+41)+rausch(z+y*.59+71,x+23))/3;
function brocken(k,fein,groesse=1){const g=new THREE.IcosahedronGeometry(1,fein),p=g.attributes.position,E=Array.from({length:19},(_,i)=>{const y=hash(k,i*3+1)*2-1,a=hash(k,i*3+2)*6.283,r=Math.sqrt(1-y*y);return[Math.cos(a)*r,y,Math.sin(a)*r,.56+.38*hash(k,i*3+3)]});
 const ecken=new Map(),ix=[],pp=[];for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const s=[x,y,z].map(v=>Math.round(v*1e4)).join();if(!ecken.has(s)){let r=1.06;for(const[a,b,c,d]of E){const w=x*a+y*b+z*c;if(w>.05){const q=d/w,h=klemm(.5+(r-q)/.03,0,1);r=r*(1-h)+q*h-.015*h*(1-h)}}r+=(rausch3(x*2.1+k*5,y*2.1,z*2.1)-.5)*.2+(rausch3(x*5.3,y*5.3+k,z*5.3)-.5)*.1+(fein>3?(rausch3(x*13,y*13,z*13)-.5)*.04:0);/* liegende Schichten */r+=.02*Math.sin(y*17+rausch(x*3+9,z*3+9)*5);if(y<.1){/* unten breiter, damit nichts überhängt */const b=1+.3*klemm((.1-y)*1.4,0,1);x*=b;z*=b}ecken.set(s,pp.length/3);pp.push(x*r*groesse,y*r*groesse,z*r*groesse)}ix.push(ecken.get(s))}
 const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));o.setIndex(ix);o.computeVertexNormals();return o}
export function felsTeil(s){s.uniforms.uFels={value:GESTEIN};
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFW,vFN;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvFW=(modelMatrix*wp).xyz;vFN=inverseTransformDirection(transformedNormal,viewMatrix);}');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFW,vFN;uniform sampler2D uFels;'+HELFER+`
vec4 dreiS(vec3 p,vec3 w){return texture2D(uFels,p.zy)*w.x+texture2D(uFels,p.xz)*w.y+texture2D(uFels,p.xy)*w.z;}`).replace('#include <map_fragment>',`
 vec3 fn=normalize(vFN),fw=pow(abs(fn),vec3(4.));fw/=fw.x+fw.y+fw.z;vec4 f1=dreiS(vFW/2.7,fw),f2=dreiS(vFW/8.3+.4,fw);
 vec3 fc=f1.rgb*(.5+dot(f2.rgb,vec3(.33))*4.);fc*=mix(vec3(1.06,1.,.9),vec3(.88,.94,1.),wrA(vFW.xz*.12+4.));fc*=.78+.3*smoothstep(-.5,.7,fn.y);
 float mo=smoothstep(.52,.86,fn.y*.72+(wrA(vFW.xz*.9)-.5)*.75+(wrA(vFW.xz*3.7)-.5)*.3+f1.a*.22);fc=mix(fc,mix(vec3(.05,.065,.018),vec3(.13,.15,.05),f1.a)*(.6+wrA(vFW.xz*23.)*.8),mo*.72);
 float fh=f1.a*.07+f2.a*.1+mo*.03;diffuseColor.rgb*=fc;`).replace('#include <normal_fragment_maps>','normal=beule(normal,fh,-vViewPosition);')}
export const BROCKEN=Array.from({length:5},(_,k)=>brocken(k+1,wenig?3:8)),STEIN=brocken(9,wenig?1:2,.36);STEIN.scale(1.15,.72,1);
/* Felsrücken: jeder Block aus einem großen und einigen kleineren Brocken; ringsum Geröll */
export function felsen(sz,liste,mat){if(!liste.length)return;saat=631;const je=BROCKEN.map(()=>[]),geroell=[];liste.forEach(([x,z,r],i)=>{for(let k=0;k<4;k++){const w=zz()*6.283,d=k?r*(.45+zz()*.35):0,X=x+Math.cos(w)*d,Z=z+Math.sin(w)*d,s=k?r*(.3+zz()*.3):r*(.85+zz()*.2);je[(i+k*2)%5].push([X,hoehe(X,Z)+s*(k?.05:.2),Z,s*(.9+zz()*.25),s*(k?.75:.95+zz()*.35),s*(.85+zz()*.25),(zz()-.5)*.35,zz()*6.283,(zz()-.5)*.35])}
  for(let k=0;k<(wenig?5:12);k++){const w=zz()*6.283,d=r*(.95+zz()*.55),X=x+Math.cos(w)*d,Z=z+Math.sin(w)*d,s=.5+zz()**2*2;geroell.push([X,hoehe(X,Z)+.02,Z,s,s*(.7+zz()*.4),s,zz()*.6,zz()*6.283,zz()*.6])}});
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),O=new THREE.Vector3(),S=new THREE.Vector3(),C=new THREE.Color();[...je.map((l,i)=>[BROCKEN[i],l]),[STEIN,geroell]].forEach(([g,l])=>{if(!l.length)return;const I=new THREE.InstancedMesh(g,mat,l.length);l.forEach(([x,y,z,a,b,c,u,v,w],i)=>{I.setMatrixAt(i,M.compose(O.set(x,y,z),Q.setFromEuler(E.set(u,v,w)),S.set(a,b,c)));const h=.86+hash(i,4)*.26;I.setColorAt(i,C.setRGB(h,h*(.97+hash(i,5)*.04),h*(.93+hash(i,6)*.08)))});I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();sz.add(I)})}

/* ---------- Bewuchs dazu: Feldraine, Unkraut, Farn im Wald, Gras an den Felsen ---------- */
/* ort(x,z) sagt, was dort ist; setze pflanzt; W = Arten der Wiese */
export async function ackerBewuchs({setze,W,FARN,imWald,wegAbst,flussAbst,FELSEN,luft,HX,HZ}){saat=733;const ton=()=>[.82+zz()*.32,.86+zz()*.26,.76+zz()*.28],nimm=(art,x,z,s,hoch)=>setze(art,x,z,s,0,hoch,ton(),zz()*6.283),m=wenig?.4:1;
 for(const[mx,mz,w,h,d,so]of FELDER){await luft();const c=Math.cos(d),s=Math.sin(d),um=2*(w+h);
  for(let i=0;i<um*11*m;i++){let t=zz()*um,u,v,nx,nz;if(t<w){u=t-w/2;v=-h/2;nx=0;nz=-1}else if((t-=w)<h){u=w/2;v=t-h/2;nx=1;nz=0}else if((t-=h)<w){u=t-w/2;v=h/2;nx=0;nz=1}else{t-=w;u=-w/2;v=t-h/2;nx=-1;nz=0}const o=-.45+zz()*1.9,q=zz(),g=zz();u+=nx*o;v+=nz*o;const x=mx+c*u-s*v,z=mz+s*u+c*v;if(wegAbst(x,z)<2.7||imWald(x,z)||flussAbst(x,z)<7)continue;const gr=rausch(x*.35+5,z*.35);nimm(q<(gr>.55?.45:.12)?W.duerr:q<.62?W.gras:q<.8?W.kraut:q<(gr<.4?.95:.86)?W.weiss:q<.94?W.bunt:W.gras,x,z,.75+g*.75,.8+zz()*.6)}
  /* wo ein Weg oder Wald das Feld abschneidet */for(let i=0;i<w*h*2.2*m;i++){const u=(zz()-.5)*w,v=(zz()-.5)*h,x=mx+c*u-s*v,z=mz+s*u+c*v,a=wegAbst(x,z),q=zz(),g=zz();if(a<2.7||imWald(x,z)||!(a<4||imWald(x+1.3,z)||imWald(x-1.3,z)||imWald(x,z+1.3)||imWald(x,z-1.3)))continue;nimm(q<.3?W.duerr:q<.7?W.gras:q<.9?W.kraut:W.weiss,x,z,.7+g*.7,.8+zz()*.5)}
  /* Unkraut im Feld */for(let i=0;i<w*h*(so>.8?.5:.16)*m;i++){const u=(zz()-.5)*w,v=(zz()-.5)*h,x=mx+c*u-s*v,z=mz+s*u+c*v,q=zz();if(wegAbst(x,z)<3.4||imWald(x,z)||rausch(x*.4+3,z*.4+9)<.5)continue;nimm(q<.5?W.kraut:q<.8?W.gras:W.duerr,x,z,.35+zz()*.45,.7+zz()*.4)}}
 for(let i=0;i<(wenig?9000:26000);i++){if(i%400===0)await luft();const x=(zz()*2-1)*HX,z=(zz()*2-1)*HZ,q=zz();if(!imWald(x,z)||rausch(x*.22+8,z*.22+2)<.42)continue;nimm(q<.42?FARN:q<.8?W.gras:W.kraut,x,z,.7+zz()*.7,.8+zz()*.4)}
 for(const[x0,z0,r]of FELSEN)for(let i=0;i<26*m;i++){const a=zz()*6.283,d=r*(.98+zz()*.45),q=zz();nimm(q<.5?W.gras:q<.72?W.duerr:q<.9?W.kraut:W.weiss,x0+Math.cos(a)*d,z0+Math.sin(a)*d,.8+zz()*.7,.9+zz()*.5)}}
