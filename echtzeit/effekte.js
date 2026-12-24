/* Rauch, Feuer, Geschosse, Krater, Kettenspuren und Ton. Alles in wenigen großen Töpfen, damit viele Einheiten gleichzeitig kämpfen können. */
import * as THREE from 'three';
import {leinwand,zz} from './einheiten.js';
import {hoehe} from './karte.js';
const zr=()=>Math.random()-.5;
export function neueEffekte(sz,cam){
 /* ---- Rauch und Feuer: ein einziges Punktnetz ---- */
 const N=1800,pos=new Float32Array(N*3),art=new Float32Array(N*2),far=new Float32Array(N*3),T=Array.from({length:N},()=>null);let nr=0;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('art',new THREE.BufferAttribute(art,2));g.setAttribute('farbe',new THREE.BufferAttribute(far,3));
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uH:{value:800}},vertexShader:'attribute vec2 art;attribute vec3 farbe;uniform float uH;varying vec3 vF;varying float vA;void main(){vF=farbe;vA=art.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(400.,art.x*uH*projectionMatrix[1][1]*.5/-p.z);if(art.y<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
  fragmentShader:'varying vec3 vF;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,d)*vA;if(a<.01)discard;gl_FragColor=vec4(vF,a);\n#include <colorspace_fragment>\n}'});
 const punkte=new THREE.Points(g,mat);punkte.frustumCulled=false;punkte.renderOrder=5;sz.add(punkte);
 const F={},farbe=c=>F[c]??=new THREE.Color(c);
 function wolke(x,y,z,vx,vy,vz,c,gr,dauer,a=.6){T[nr]={x,y,z,vx,vy,vz,c:farbe(c),gr,dauer,t:0,a};nr=(nr+1)%N}
 function knall(x,z,st,y=hoehe(x,z)+.6){wolke(x,y,z,0,0,0,'#ffe09a',4.2*st,.13,1);for(let i=0;i<5;i++)wolke(x+zr()*st,y,z+zr()*st,zr()*4*st,1+Math.random()*3*st,zr()*4*st,'#e88a34',1.7*st,.3+Math.random()*.25,.9);for(let i=0;i<8;i++)wolke(x,y,z,zr()*4*st,1+Math.random()*3*st,zr()*4*st,i%2?'#5d564c':'#7d7363',1.6*st,1+Math.random()*1.3,.6)}
 /* ---- Aufkleber am Boden: Krater und Spuren im Ring wiederverwendet ---- */
 const mm=new THREE.Matrix4(),qq=new THREE.Quaternion(),vp=new THREE.Vector3(),vs=new THREE.Vector3(),nn=new THREE.Vector3(),X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3();
 const topf=(n,mal,ord)=>{const t=leinwand(128,mal);t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),n);m.frustumCulled=false;m.receiveShadow=true;m.renderOrder=ord;m.count=0;sz.add(m);let k=0;
  return(x,z,w,l,b)=>{const d=.8;Y.set(hoehe(x-d,z)-hoehe(x+d,z),2*d,hoehe(x,z-d)-hoehe(x,z+d)).normalize();X.set(Math.cos(w),0,-Math.sin(w));Z.crossVectors(X,Y).normalize();X.crossVectors(Y,Z);mm.makeBasis(X,Y,Z);qq.setFromRotationMatrix(mm);mm.compose(vp.set(x,hoehe(x,z)+.07,z),qq,vs.set(l,1,b));m.setMatrixAt(k,mm);m.instanceMatrix.addUpdateRange(k*16,16);m.instanceMatrix.needsUpdate=true;m.count=Math.max(m.count,k+1);k=(k+1)%n}};
 const krater=topf(140,(c,n)=>{for(let i=0;i<60;i++){const a=zz()*6.283,d=zz()*zz()*n*.3,r=n*(.05+zz()*.13),v=c.createRadialGradient(n/2+Math.cos(a)*d,n/2+Math.sin(a)*d,0,n/2+Math.cos(a)*d,n/2+Math.sin(a)*d,r);v.addColorStop(0,'rgba(26,21,15,.3)');v.addColorStop(1,'rgba(40,32,22,0)');c.fillStyle=v;c.fillRect(0,0,n,n)}},1);
 const spur=topf(2600,(c,n)=>{for(const y of[.14,.68])for(let i=0;i<8;i++){c.fillStyle='rgba(52,42,27,.26)';c.fillRect(i*n/8,y*n,n/8*.62,n*.18);c.fillStyle='rgba(56,46,30,.15)';c.fillRect(i*n/8,y*n,n/8,n*.18)}},0);
 /* ---- Geschosse ---- */
 const L=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.055,.055),new THREE.MeshBasicMaterial({color:'#ffd68a',toneMapped:false}),160);L.frustumCulled=false;L.count=0;sz.add(L);const flug=[];
 /* ---- Ton ---- */
 let ak=null,rausch=null,zuletzt=0;const e={ton:true,wolke,knall,krater,spur,flug,
  krach(x,z,laut=.5,tief=500,dauer=.5){if(!e.ton)return;try{ak??=new AudioContext();if(ak.state!=='running'){ak.resume();return}const t=ak.currentTime;if(t-zuletzt<.03&&laut<.5)return;zuletzt=t;if(!rausch){rausch=ak.createBuffer(1,ak.sampleRate*1.5,ak.sampleRate);const d=rausch.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
   const dist=Math.hypot(cam.position.x-x,cam.position.y,cam.position.z-z),v=laut*Math.min(1,45/dist);if(v<.03)return;const s=ak.createBufferSource(),f=ak.createBiquadFilter(),g=ak.createGain(),p=ak.createStereoPanner();s.buffer=rausch;f.type='lowpass';f.frequency.setValueAtTime(tief*1.6,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,tief*.35),t+dauer);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+dauer);p.pan.value=Math.max(-.8,Math.min(.8,vp.set(x,0,z).project(cam).x*.7));s.connect(f).connect(g).connect(p).connect(ak.destination);s.start(t,Math.random()*.5,dauer+.05)}catch{}},
  hoeheBild(h){mat.uniforms.uH.value=h},
  /* geschosse: Liste aus dem Spiel mit x,y,z und Richtung */
  bild(dt,geschosse){for(let i=0;i<N;i++){const p=T[i];if(!p){continue}p.t+=dt;if(p.t>=p.dauer){T[i]=null;art[i*2+1]=0;continue}const b=Math.pow(.25,dt);p.vx*=b;p.vy*=b;p.vz*=b;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;art[i*2]=p.gr*(1+p.t*1.1);art[i*2+1]=p.a*(1-p.t/p.dauer);far[i*3]=p.c.r;far[i*3+1]=p.c.g;far[i*3+2]=p.c.b}
   for(const k of['position','art','farbe'])g.attributes[k].needsUpdate=true;
   let n=0;for(const s of geschosse){if(n>=160)break;X.set(s.dx,s.dy,s.dz).normalize();qq.setFromUnitVectors(nn.set(1,0,0),X);mm.compose(vp.set(s.x,s.y,s.z),qq,vs.set(s.lang,s.dick,s.dick));L.setMatrixAt(n++,mm)}L.count=n;L.instanceMatrix.needsUpdate=true}};return e}
