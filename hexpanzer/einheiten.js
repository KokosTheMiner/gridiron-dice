/* Alle 3D-Einheiten. bau(waffe, schutz, antrieb) mit Stufen 0-3; vorne ist +x. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
let jetztRang=0;
export const saatSetzen=n=>{saat=n};
/* ---------- Texturen ---------- */
let saat=7;const zz=()=>(saat=(saat*16807)%2147483647)/2147483647;
function leinwand(n,f){const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
function fleck(g,n,x,y,r,farbe,laenge=1){const p=[];const w=zz()*3;for(let i=0;i<14;i++){const a=i/14*6.283,q=r*(.65+zz()*.6);const u=Math.cos(a)*q*laenge,v=Math.sin(a)*q;p.push([u*Math.cos(w)-v*Math.sin(w),u*Math.sin(w)+v*Math.cos(w)])}
 g.fillStyle=farbe;for(const ox of[-n,0,n])for(const oy of[-n,0,n]){g.beginPath();for(let i=0;i<=14;i++){const a=p[i%14],b=p[(i+1)%14],mx=x+ox+(a[0]+b[0])/2,my=y+oy+(a[1]+b[1])/2;i?g.quadraticCurveTo(x+ox+a[0],y+oy+a[1],mx,my):g.moveTo(mx,my)}g.fill()}}
const EIGEN=[['#64664f','#63664c','#8d8160','#8a7d5b','#827555'],'#4d553e','#5b4737','#2b2d25'],GEGNER=[['#5c6367','#5c646a','#787f83','#737b80','#6b7378'],'#444d55','#8f9696','#272c33'];
function lack(rang,F=EIGEN){saat=11+rang;return leinwand(1024,(g,n)=>{
 g.fillStyle=F[0][rang];g.fillRect(0,0,n,n);
 g.filter='blur(5px)';if(rang>1){for(let i=0;i<22;i++)fleck(g,n,zz()*n,zz()*n,38+zz()*48,F[1],2.1);for(let i=0;i<17;i++)fleck(g,n,zz()*n,zz()*n,24+zz()*36,F[2],2.2)}
 if(rang>3)for(let i=0;i<9;i++)fleck(g,n,zz()*n,zz()*n,20+zz()*20,F[3],2.4);
 g.filter='blur(14px)';for(let i=0;i<46;i++)fleck(g,n,zz()*n,zz()*n,30+zz()*80,i%2?'rgba(38,32,24,.17)':'rgba(176,164,134,.13)');g.filter='none';
 for(let i=0;i<9000;i++){g.fillStyle=zz()>.5?'rgba(255,245,215,.05)':'rgba(20,18,10,.07)';const s=1+zz()*5;g.fillRect(zz()*n,zz()*n,s,s)}
 for(let i=0;i<70;i++){g.fillStyle='rgba(50,38,25,.13)';g.fillRect(zz()*n,zz()*n,1.5+zz()*2,20+zz()*70)}
 for(let i=0;i<90;i++){g.fillStyle='rgba(120,116,106,.45)';g.fillRect(zz()*n,zz()*n,2+zz()*8,1+zz()*2)}})}
const LACK=[0,1,2,3,4].map(r=>new THREE.MeshStandardMaterial({map:lack(r),roughness:.72,metalness:.18,side:THREE.DoubleSide}));
const STOFF=[0,1,2,3,4].map(r=>{if(r<2)return new THREE.MeshStandardMaterial({color:r?'#575a45':'#5c5e4a',roughness:.95});const t=LACK[r].map.clone();t.repeat.set(2.4,2.4);t.offset.set(.4,.15);t.needsUpdate=true;return new THREE.MeshStandardMaterial({map:t,roughness:.95})});
const M=(c,r=.8,m=.1)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const STAHL=M('#4a4b48',.5,.65),KETTE=M('#46403a',.75,.45),GUMMI=M('#23231f',.95,0),DUNKEL=M('#1b1d1a',.8,.2),ROST=M('#553d30',.95,.2),GOLD=M('#a8853a',.45,.8),WEISS=M('#aba693'),HOLZ=M('#66503a'),HAUT=M('#a07a60'),UNIFORM=M('#3a4234'),ROT=new THREE.MeshStandardMaterial({color:'#7f3024',side:THREE.DoubleSide});
function zeichen(nr,gold){const t=leinwand(256,(g)=>{g.clearRect(0,0,256,256);g.fillStyle=gold?'#c09a48':'#c4beaa';g.strokeStyle='#22261d';g.lineWidth=7;g.textAlign='center';g.textBaseline='middle';
 g.font='bold 118px Bahnschrift,Arial';g.strokeText(nr,165,134);g.fillText(nr,165,134);
 g.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3+.523;g.lineTo(48+Math.cos(a)*42,128+Math.sin(a)*42)}g.closePath();g.stroke();g.fill();g.fillStyle='#7f3024';g.beginPath();g.moveTo(48,102);g.lineTo(70,144);g.lineTo(26,144);g.fill()});
 return new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.8,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})}

const schildSpeicher=[];const nummernschild=r=>schildSpeicher[r]??=zeichen(['','12','214','331','100'][r],r===4);

/* ---------- Bausteine: x = vorne, y = oben, z = Seite ---------- */
function kistenUV(g){if(g.index)g=g.toNonIndexed();if(!g.attributes.normal)g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));let u,v;if(b>=a&&b>=c){u=p.getX(i);v=p.getZ(i)}else if(a>=c){u=p.getZ(i);v=p.getY(i)}else{u=p.getX(i);v=p.getY(i)}uv[i*2]=u/3.6;uv[i*2+1]=v/3.6}
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g}
function netz(eltern,g,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){const m=new THREE.Mesh(LACK.includes(mat)||STOFF.includes(mat)?kistenUV(g):g,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;eltern.add(m);return m}
const kiste=(a,b,c)=>new THREE.BoxGeometry(a,b,c);
const rohr=(r1,r2,l,s=20)=>new THREE.CylinderGeometry(r1,r2,l,s);
function profil(pkt,breite){const s=new THREE.Shape(pkt.map(p=>new THREE.Vector2(...p)));const g=new THREE.ExtrudeGeometry(s,{depth:breite-.06,bevelEnabled:true,bevelSize:.025,bevelThickness:.03,bevelSegments:1});g.translate(0,0,-(breite-.06)/2);return g}
function kegelstumpf(unten,oben,y0,y1){const v=[],n=unten.length,U=i=>[unten[i%n][0],y0,unten[i%n][1]],O=i=>[oben[i%n][0],y1,oben[i%n][1]];
 for(let i=0;i<n;i++){v.push(...U(i),...U(i+1),...O(i+1),...U(i),...O(i+1),...O(i));if(i>0&&i<n-1)v.push(...O(0),...O(i),...O(i+1))}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));return g}
function bolzen(eltern,liste,mat=STAHL){const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.028,8,6),mat,liste.length),m=new THREE.Matrix4();liste.forEach((p,i)=>im.setMatrixAt(i,m.makeTranslation(...p)));eltern.add(im)}
function kettenlauf(kreise){const pk=[];for(const[x,y,r]of kreise)for(let i=0;i<40;i++){const a=i/40*6.283;pk.push([x+Math.cos(a)*r,y+Math.sin(a)*r])}
 pk.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const kr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const halb=l=>{const h=[];for(const p of l){while(h.length>1&&kr(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();return h};
 return[...halb(pk),...halb([...pk].reverse())]}

function raupe(G,L,hl,kb,innen,n){const r=.37,von=-hl+.82,bis=hl-.86;
 const kreise=[[hl-.34,.73,.29],[-hl+.33,.7,.27]];for(let i=0;i<n;i++)kreise.push([von+(bis-von)*i/(n-1),r+.09,r]);
 const lauf=kettenlauf(kreise.map(c=>[c[0],c[1],c[2]+.035]));
 let ges=0;const seg=lauf.map((a,i)=>{const b=lauf[(i+1)%lauf.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);ges+=d;return[a,b,d]});
 const zahl=Math.round(ges/.155);
 for(const s of[1,-1]){const z=s*(innen+kb/2);
  const glied=new THREE.InstancedMesh(kiste(.135,.05,kb),KETTE,zahl),steg=new THREE.InstancedMesh(kiste(.045,.05,kb*.92),STAHL,zahl),mm=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Vector3(1,1,1),ax=new THREE.Vector3(0,0,1);
  let si=0,acc=0;for(let i=0;i<zahl;i++){const d=i*ges/zahl;while(d>acc+seg[si][2]){acc+=seg[si][2];si++}const[a,b,len]=seg[si],t=(d-acc)/len,w=Math.atan2(b[1]-a[1],b[0]-a[0]);q.setFromAxisAngle(ax,w);const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;glied.setMatrixAt(i,mm.compose(new THREE.Vector3(x,y,z),q,e));steg.setMatrixAt(i,mm.compose(new THREE.Vector3(x+Math.sin(w)*.035,y-Math.cos(w)*.035,z),q,e))}
  glied.castShadow=steg.castShadow=glied.receiveShadow=true;G.add(glied,steg);
  kreise.forEach(([x,y,rr],i)=>{const zahnrad=i<2;netz(G,rohr(rr,rr,kb*.8,28),zahnrad?STAHL:GUMMI,x,y,z,Math.PI/2);netz(G,rohr(rr*.76,rr*.76,kb*.84,24),L,x,y,z,Math.PI/2);netz(G,rohr(rr*.27,rr*.33,kb*.96,14),STAHL,x,y,z,Math.PI/2);
   bolzen(G,[0,1,2,3,4,5].map(j=>[x+Math.cos(j*1.047)*rr*.53,y+Math.sin(j*1.047)*rr*.53,z+s*kb*.42]))});
  for(let i=0;i<3;i++)netz(G,rohr(.1,.1,kb*.6,14),GUMMI,-hl*.45+i*hl*.45,.89,z,Math.PI/2);
 }
 }
function kanonenrohr(R,L,d,len,k,rang){netz(R,rohr(d,d*1.35,len),L,.1+len/2,0,0,0,0,-Math.PI/2);netz(R,rohr(d*1.55,d*1.65,len*.36),L,.1+len*.18,0,0,0,0,-Math.PI/2);
 let ende=.1+len;if(k<2){netz(R,rohr(d*1.2,d*1.2,.09),STAHL,ende,0,0,0,0,-Math.PI/2);ende+=.05}
 else{const br=d*1.95;for(let i=0;i<k;i++){netz(R,rohr(br,br,.1),STAHL,ende+.02+i*.21,0,0,0,0,-Math.PI/2);netz(R,rohr(d*1.05,d*1.05,.13),DUNKEL,ende+.12+i*.21,0,0,0,0,-Math.PI/2)}ende+=.02+k*.21;netz(R,rohr(br*.9,br,.08),STAHL,ende,0,0,0,0,-Math.PI/2);ende+=.04}
 netz(R,rohr(d*.72,d*.72,.012),DUNKEL,ende+.003,0,0,0,0,-Math.PI/2);R.userData.ende=ende;
 
 const ringe=[0,0,3,5,8][rang];for(let i=0;i<ringe;i++){const x=.1+len*.44+i*.085,rr=d*(1.35-.35*x/len)+.007;netz(R,rohr(rr,rr,.04),rang===4?GOLD:WEISS,x,0,0,0,0,-Math.PI/2)}
 }
function antenne(T,G,rang,ax,h,az){if(rang>0){const ah=[0,1.1,1.3,1.6,2][rang];netz(T,rohr(.008,.016,ah,6),DUNKEL,ax,h+ah/2-.05,az);if(rang>2){const fl=rang===4?[.85,.42]:[.5,.2],g=new THREE.PlaneGeometry(fl[0],fl[1],14,3);g.translate(-fl[0]/2,0,0);if(rang===3){const po=g.attributes.position;for(let i=0;i<po.count;i++)po.setY(i,po.getY(i)*(1+po.getX(i)/fl[0]*.9))}
   const f=netz(T,g,ROT,ax,h+ah-.05-fl[1]/2,az);G.userData.fahne=f;f.userData.b=g.attributes.position.array.slice();if(rang===4){const st=netz(f,rohr(.13,.13,.02,6),GOLD,-.38,0,0,Math.PI/2);st.castShadow=false;netz(T,new THREE.SphereGeometry(.045,12,10),GOLD,ax,h+ah-.02,az)}}}
 }

/* ---------- Der Panzer ---------- */
function bauePanzer(k,p,m){
 const G=new THREE.Group(),rang=jetztRang,L=LACK[rang];
 const hl=2.45+.13*m+(m===3?.17:0),kb=[.36,.48,.58,.72][m],innen=.86,B=2*(innen+kb);
 const schwer=p===3,deck=schwer?1.6:1.45;
 // Wanne
 netz(G,profil([[-hl+.3,.36],[hl-.45,.36],[hl,.7],[hl-.1,.98],[-hl+.05,.98]],innen*2-.04),L);
 const auf=schwer?[[-hl-.04,1.0],[hl+.1,1.0],[hl-1.12,deck-.03],[-hl+.22,deck-.03]]:[[-hl,1.0],[hl-.12,1.0],[hl-.2,1.1],[1.42,1.17],[1.32,deck-.03],[-hl+.2,deck-.03]];
 netz(G,profil(auf,B-(schwer?.02:.24)),L);
 for(const s of[1,-1]){netz(G,kiste(hl*2+.12,.04,kb+.04),L,0,1.02,s*(innen+kb/2));netz(G,kiste(.34,.04,kb+.04),L,hl+.17,.95,s*(innen+kb/2),0,0,-.45)}
 // Laufwerk
 raupe(G,L,hl,kb,innen,[5,6,6,7][m]);
 // Bugdetails
 const bx=hl-.42;
 for(const s of m||p?[1,-1]:[1]){netz(G,rohr(.11,.08,.16),DUNKEL,schwer?bx-.25:bx,1.2+(schwer?.2:0),s*(innen+.12),0,0,-Math.PI/2);netz(G,rohr(.09,.09,.02),WEISS,(schwer?bx-.25:bx)+.085,1.2+(schwer?.2:0),s*(innen+.12),0,0,-Math.PI/2)}
 const fx=schwer?hl-.62:1.42,fy=schwer?1.32:1.3;
 netz(G,new THREE.SphereGeometry(.15,18,12),STAHL,fx,fy,-.55);netz(G,rohr(.025,.03,.45,10),DUNKEL,fx+.3,fy,-.55,0,0,-Math.PI/2);
 netz(G,kiste(.1,.15,.42),L,fx+.02,fy+.02,.5);netz(G,kiste(.03,.045,.3),DUNKEL,fx+.075,fy+.03,.5);
 for(const s of[1,-1])netz(G,new THREE.TorusGeometry(.09,.028,8,16),STAHL,hl+.02,.66,s*.55,0,Math.PI/2);
 // Panzerung 1+: verschraubte Bugplatte
 if(p>0&&!schwer){netz(G,kiste(.09,.27,1.75),L,1.47,1.31,0,0,0,.29);netz(G,kiste(.08,.36,1.6),L,hl+.03,.83,0,0,0,.34);
  const b=[];for(let i=0;i<8;i++)for(const y of[1.22,1.4])b.push([1.535-(y-1.22)*.3,y,-.78+i*.223]);for(let i=0;i<7;i++)b.push([hl+.03,.96,-.7+i*.233]);bolzen(G,b)}
 if(schwer)for(let i=0;i<6;i++)netz(G,kiste(.2,.07,.27),KETTE,hl-.12,1.15,-.8+i*.32,0,0,-.49);
 // Panzerung 2+: Schürzen
 if(p>1){const st=schwer?6:5,la=(hl*2-.5)/st;for(const s of[1,-1]){const z=s*(B/2+.12);netz(G,kiste(hl*2-.3,.05,.05),STAHL,0,1.27,z-s*.05);
   for(let i=0;i<st;i++){const x=-hl+.25+la*(i+.5);const h=schwer?.76:.68;netz(G,kiste(la-.035,h,schwer?.075:.035),L,x,.98,z+(i%2)*s*.02,s*-.045);bolzen(G,[[x-la*.36,1.25,z+s*.055],[x+la*.36,1.25,z+s*.055]])}}}
 // Motor
 const mh=[.05,.07,.16,.2][m],mx=-hl+.95;
 netz(G,kiste(1.25,mh,1.45),L,mx,deck+mh/2-.02,0);
 for(let j=0;j<(m>1?2:1);j++)for(let i=0;i<7;i++)netz(G,kiste(.06,.03,m>1?.56:.95),DUNKEL,mx-.42+i*.14,deck+mh,m>1?(j?.36:-.36):0);
 G.userData.auspuff=[];const aus=m<2?[[.4]]:m===2?[[.5],[-.5]]:[[.72],[.38],[-.38],[-.72]];
 aus.forEach(([z])=>{if(m<2){netz(G,rohr(.11,.11,.75),ROST,-hl-.1,1.13,z,Math.PI/2);netz(G,rohr(.045,.045,.3),ROST,-hl-.12,1.28,z+.3);G.userData.auspuff.push([-hl-.12,1.45,z+.3])}
  else{netz(G,rohr(.12,.12,.8),ROST,-hl-.12,1.38,z);netz(G,rohr(.165,.165,.42),L,-hl-.12,1.25,z);netz(G,rohr(.07,.07,.2),DUNKEL,-hl-.12,1.85,z,0,0,.3);G.userData.auspuff.push([-hl-.17,2,z])}});
 // Werkzeug und Gepäck auf den Kettenblechen
 const wz=innen+kb*.72;
 netz(G,rohr(.022,.022,1.1,8),HOLZ,.2,1.09,wz,0,0,Math.PI/2);netz(G,kiste(.24,.04,.17),STAHL,.85,1.09,wz);
 if(rang>1){netz(G,kiste(.55,.2,kb*.6),L,-1.1,1.15,-wz);netz(G,rohr(.12,.12,1.15),UNIFORM,-hl+.18,deck+.1,0,Math.PI/2)}
 // Turm
 const T=new THREE.Group();T.position.set(.12,deck,0);G.add(T);G.userData.turm=T;
 const s=[.86,.97,1.08,1.2][k],h=[.5,.56,.62,.7][k],heck=k===3?-1.5:-1.0;
 const unten=[[.88,.46],[.3,.86],[-.72,.8],[heck,.55],[heck,-.55],[-.72,-.8],[.3,-.86],[.88,-.46]].map(q=>[q[0]*s,q[1]*s]);
 const oben=unten.map(q=>[q[0]*.82-.03,q[1]*.8]);
 netz(T,rohr(.8*s,.84*s,.1,36),STAHL,0,.02,0);netz(T,kegelstumpf(unten,oben,.06,h),L);
 if(k>1)netz(T,kiste(.55,.34,1.0*s),L,heck*s-.12,.32,0);
 // Blende und Rohr
 const R=new THREE.Group(),ry=.06+h*.47;R.position.set(.8*s,ry,0);T.add(R);G.userData.rohr=R;R.userData.x=.8*s;
 const len=[1.25,1.9,2.75,3.6][k],d=[.058,.075,.098,.125][k];
 if(k<2)netz(R,kiste(.2,h*.68,.78*s),L,.03,0,0);else{netz(R,rohr(h*.4,h*.4,.95*s,28),L,.02,0,0,Math.PI/2);netz(R,rohr(d*1.6,d*2.5,.45),L,.4,0,0,0,0,-Math.PI/2)}
 kanonenrohr(R,L,d,len,k,rang);netz(R,rohr(.022,.022,.3,8),DUNKEL,.25,.02,.3*s,0,0,-Math.PI/2);
 // Kuppel
 const kx=-.42*s,kz=.27*s;netz(T,rohr(.25,.29,.2,24),L,kx,h+.09,kz);for(let i=0;i<8;i++){const a=i*.785;netz(T,kiste(.05,.06,.13),DUNKEL,kx+Math.cos(a)*.262,h+.12,kz+Math.sin(a)*.262,0,-a)}
 netz(T,rohr(.2,.2,.035,20),L,-.35*s,h+.03,-.35*s);
 if(rang>2){netz(T,rohr(.23,.23,.035,20),L,kx-.27,h+.36,kz,0,0,1.35);netz(T,rohr(.15,.19,.34,14),UNIFORM,kx,h+.32,kz);netz(T,new THREE.SphereGeometry(.1,16,12),HAUT,kx,h+.59,kz);netz(T,rohr(.12,.105,.07,18),UNIFORM,kx,h+.68,kz);netz(T,kiste(.1,.018,.15),DUNKEL,kx+.11,h+.65,kz);
   for(const q of[1,-1])netz(T,rohr(.04,.045,.3,8),UNIFORM,kx+.11,h+.31,kz+q*.17,0,0,.9)}
 else netz(T,rohr(.23,.23,.04,20),L,kx,h+.2,kz);
 // Panzerung am Turm
 if(p===1||p===2)for(const q of[1,-1])for(let i=0;i<3;i++)netz(T,kiste(.13,.27,.06),KETTE,.42*s+i*.15,.06+h*.42,q*(.77*s-i*.095*s),q*-.28,q*.62);
 if(p>1){const w=schwer?.06:.035,yy=.06+h*.42,hh=h*.8;for(const q of[1,-1]){netz(T,kiste(1.12*s,hh,w),L,-.38*s,yy,q*1.02*s,q*-.08,q*.03);if(schwer)netz(T,kiste(.52*s,hh,w),L,.38*s,yy,q*.92*s,q*-.08,q*.5);for(const x of[-.75,.0])netz(T,kiste(.05,.05,.28),STAHL,x*s,yy+hh*.25,q*.88*s)}
  if(schwer)netz(T,kiste(w,hh,1.5*s),L,heck*s-.5,yy,0)}
 // Nummer
 if(rang>0){const Z=nummernschild(rang);for(const q of[1,-1]){const a=p>1;const gr=h*(a?1.0:.92);const e=netz(T,new THREE.PlaneGeometry(gr*1.15,gr),Z,-.36*s,.06+h*.43,q*(a?1.02*s+.05:.795*s),0,q<0?Math.PI:0,0);if(!a){e.rotation.order='YXZ';e.rotation.x=-Math.atan2(.165*s,h-.06)}else{e.rotation.order='YXZ';e.rotation.x=-.08}e.castShadow=false}}
 // Antenne, Wimpel, Standarte
 antenne(T,G,rang,-.8*s,h,-.42*s);
 if(rang===4)for(const q of[1,-1])netz(G,kiste(hl*2-.5,.045,.03),GOLD,0,1.385,q*(B/2+.12+.05));
 return G}


/* ---------- Gemeinsames für die übrigen Einheiten ---------- */
const GLAS=M('#39434a',.12,.4),PLANE=M('#58563f',.95,0),SACK=M('#857859',1,0),LEDER=M('#4a3524',.9,0);
function strebe(e,a,b,r,mat,rund=false){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),l=d.length();
 const o=netz(e,rund?new THREE.CapsuleGeometry(r,l,4,10):rohr(r,r,l,10),mat);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o}
function rad(e,L,x,y,z,r,b){netz(e,rohr(r,r,b*.8,30),GUMMI,x,y,z,Math.PI/2);netz(e,rohr(r*.93,r*.93,b,30),GUMMI,x,y,z,Math.PI/2);netz(e,rohr(r*.6,r*.6,b*1.05,22),L,x,y,z,Math.PI/2);netz(e,rohr(r*.2,r*.24,b*1.2,12),STAHL,x,y,z,Math.PI/2);
 bolzen(e,[0,1,2,3,4,5].map(j=>[x+Math.cos(j*1.047)*r*.42,y+Math.sin(j*1.047)*r*.42,z+Math.sign(z)*b*.53]))}
function nummer(e,rang,x,y,z,gr,neigung=0){if(!rang)return;for(const q of[1,-1]){const m=netz(e,new THREE.PlaneGeometry(gr*1.15,gr),nummernschild(rang),x,y,q*z);m.rotation.order='YXZ';m.rotation.set(-neigung,q<0?Math.PI:0,0);m.castShadow=false}}
function sandsaecke(e,mx,mz,r,von,bis,lagen){const n=Math.round((bis-von)*r/.47);for(let l=0;l<lagen;l++)for(let i=0;i<n-(l%2);i++){const a=von+(i+.5+(l%2)/2)/n*(bis-von);const s=netz(e,new THREE.SphereGeometry(.2,12,8),SACK,mx+Math.cos(a)*r,.11+l*.19,mz+Math.sin(a)*r,0,-a);s.scale.set(.85,.6,1.32)}}
function kisten(e,x,y,z){netz(e,kiste(.6,.26,.34),HOLZ,x,y+.13,z,0,.2);netz(e,kiste(.55,.24,.32),HOLZ,x+.04,y+.38,z+.02,0,-.15);for(const q of[-.17,.17])netz(e,kiste(.03,.27,.36),STAHL,x+q,y+.13,z,0,.2)}

/* Soldat, Blick nach +x. o: rang, schutz 0-3, waffe, kniet, dreh, gr */
function soldat(e,x,y,z,o={}){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=o.dreh||0;g.scale.setScalar(o.gr||1);e.add(g);
 const s=STOFF[o.rang||0],dy=o.kniet?-.4:0,schutz=o.schutz||0,L=LACK[o.rang||0];
 const beine=o.kniet?[[[0,.52,.1],[.36,.5,.13],[.32,.12,.14]],[[0,.52,-.1],[-.02,.1,-.14],[-.4,.1,-.15]]]:[[[.0,.92,.09],[.17,.5,.13],[.12,.12,.15]],[[-.03,.92,-.09],[-.03,.5,-.13],[-.2,.12,-.16]]];
 for(const[a,b,c]of beine){strebe(g,a,b,.078,s,true);strebe(g,b,c,.06,s,true);netz(g,kiste(.28,.11,.12),LEDER,c[0]+.06,.055,c[2])}
 const r=strebe(g,[-.01,.98+dy,0],[.05,1.36+dy,0],.15,s,true);r.scale.z=1.28;
 netz(g,rohr(.185,.185,.055,16),LEDER,0,.96+dy,0);for(const q of[-.13,.13])netz(g,kiste(.07,.11,.1),LEDER,.17,.95+dy,q);
 netz(g,kiste(.16,.34,.3),UNIFORM,-.23,1.22+dy,0);
 strebe(g,[.07,1.5+dy,0],[.09,1.6+dy,0],.055,HAUT);const ky=1.68+dy;netz(g,new THREE.SphereGeometry(.112,18,14),HAUT,.1,ky,0);
 if(schutz){netz(g,new THREE.SphereGeometry(.15,20,10,0,6.284,0,1.6),L,.09,ky+.015,0);netz(g,rohr(.155,.182,.045,20),L,.09,ky+.01,0);if(o.rang===4)netz(g,rohr(.154,.158,.03,20),GOLD,.09,ky+.05,0)}
 else{netz(g,rohr(.118,.112,.075,18),s,.09,ky+.085,0);netz(g,kiste(.1,.018,.15),LEDER,.21,ky+.055,0)}
 if(schutz>1){netz(g,kiste(.07,.44,.36),L,.225,1.2+dy,0,0,0,-.1);if(schutz>2){netz(g,kiste(.025,.1,.2),DUNKEL,.235,ky-.02,0);for(const q of[1,-1]){const k=netz(g,new THREE.SphereGeometry(.12,12,8,0,6.284,0,1.7),L,.03,1.4+dy,q*.24);k.scale.z=.9;const b=o.kniet?beine[0]:beine[q>0?0:1];if(q>0||!o.kniet)netz(g,kiste(.05,.3,.16),L,b[1][0]+.07,b[1][1]-.14,b[1][2])}}}
 const w=o.waffe,hy=(w?1.3:1.02)+dy;
 for(const q of[1,-1]){const h=w?(q>0?[.36,hy,.05]:[.62,hy+.02,.0]):[.3,hy,q*.2],el=w?[.24,1.12+dy,q*.24]:[.06,1.14+dy,q*.3];strebe(g,[.04,1.4+dy,q*.23],el,.053,s,true);strebe(g,el,h,.044,s,true);netz(g,new THREE.SphereGeometry(.055,10,8),HAUT,...h)}
 if(w){const W=new THREE.Group();W.position.set(0,1.37+dy,.04);g.add(W);let ende=1.15;const lauf=(d,a,b,m=DUNKEL,yy=0,zz=0)=>netz(W,rohr(d,d,b-a,12),m,(a+b)/2,yy,zz,0,0,-Math.PI/2);
  if(w==='gewehr'){netz(W,kiste(.36,.1,.045),HOLZ,.2,-.05,0,0,0,.12);netz(W,kiste(.5,.06,.05),HOLZ,.6,-.01,0);lauf(.016,.6,1.15)}
  if(w==='mp'){netz(W,kiste(.26,.09,.045),HOLZ,.16,-.04,0);netz(W,kiste(.36,.085,.06),DUNKEL,.45,0,0);netz(W,kiste(.06,.24,.04),DUNKEL,.56,-.14,0,0,0,.15);lauf(.025,.6,.88);ende=.88}
  if(w==='mg'||w==='smg'){const S=w==='smg',e2=S?1.6:1.35;netz(W,kiste(.28,.12,.05),HOLZ,.16,-.02,0);netz(W,kiste(.5,S?.17:.12,S?.13:.08),DUNKEL,.52,0,0);lauf(S?.055:.036,.75,e2-.12,STAHL);lauf(.018,.75,e2);netz(W,kiste(.2,.16,.14),UNIFORM,.52,-.1,.12);
   const by=-(1.37+dy)+.02;if(S)for(const f of[[1.02,.3],[1.02,-.3],[.35,0]])strebe(W,[.75,-.08,0],[f[0],by,f[1]],.024,STAHL);else for(const q of[1,-1])strebe(W,[1.1,-.02,0],[1.2,by,q*.2],.014,STAHL);ende=e2}
  if(w==='faust'||w==='rohr'){const R=w==='rohr',d=R?.075:.045;lauf(d,-.55,R?1.15:.75,L,.16,.13);if(R){lauf(d*1.35,1.1,1.2,STAHL,.16,.13);lauf(d*1.35,-.62,-.5,STAHL,.16,.13);netz(W,kiste(.03,.32,.34),L,.8,.2,.13)}
   netz(W,new THREE.ConeGeometry(R?.07:.12,.3,16),R?ROST:L,R?1.33:.98,.16,.13,0,0,-Math.PI/2);if(!R)netz(W,rohr(.12,.05,.16,16),L,.75,.16,.13,0,0,-Math.PI/2);ende=1.4}
  g.userData.muend={obj:W,x:ende}}
 return g}

/* Lastwagen / Halbkette. o: aufbau plane|pritsche|panzer, kette, lang, rang */
function wagen(e,L,o){const G=new THREE.Group();e.add(G);const P=o.aufbau==='panzer',hinten=o.lang?-2.75:-2.35;
 netz(G,kiste(2.1-hinten,.16,.7),DUNKEL,(2.1+hinten)/2,.74,0);
 for(const q of[1,-1]){rad(G,L,1.5,.44,q*.8,.44,.26);if(P)netz(G,profil([[.95,.98],[1.05,1.05],[1.95,1.05],[2.08,.9],[2.04,.86],[1.92,.99],[1.08,.99]],.34),L,0,0,q*.8);else netz(G,kiste(1.05,.05,.36),L,1.5,.98,q*.8);
  netz(G,rohr(.1,.08,.12),DUNKEL,2.12,1.16,q*.56,0,0,-Math.PI/2);netz(G,rohr(.085,.085,.02),WEISS,2.19,1.16,q*.56,0,0,-Math.PI/2)}
 netz(G,kiste(.08,.16,1.9),STAHL,2.3,.7,0);
 netz(G,profil(P?[[.7,.8],[2.2,.8],[2.12,1.15],[.7,1.5]]:[[.75,.8],[2.1,.8],[2.1,1.26],[.75,1.42]],1.0),L);
 for(let i=0;i<5;i++)netz(G,kiste(.03,.05,.7),DUNKEL,2.13+(P?.03-i*.008:0),.9+i*.075,0);
 if(o.kette){const K=new THREE.Group();K.position.x=o.lang?-1.35:-1.15;G.add(K);raupe(K,L,o.lang?1.5:1.3,.36,.56,o.lang?4:3)}
 else for(const q of[1,-1])for(const x of[-1.35])rad(G,L,x,.44,q*.76,.44,.36);
 let bett=1.06;
 if(P){const u=(a,b,w1)=>[[a,w1],[b,w1],[b,-w1],[a,-w1]];netz(G,kegelstumpf(u(.8,hinten,.82),u(.8,hinten-.12,1.0),.85,1.28),L);netz(G,kegelstumpf(u(.85,hinten-.12,1.0),u(.45,hinten+.1,.84),1.28,1.86),L);
  netz(G,kiste(-hinten-.15,.03,1.4),DUNKEL,(hinten+.25)/2,1.865,0);for(const q of[1,-1])netz(G,kiste(.04,.12,.42),DUNKEL,.68,1.62,q*.36,0,0,.6);
  bolzen(G,[1,-1].flatMap(q=>[0,1,2,3,4,5,6].map(i=>[.5-i*(-hinten+.2)/6.4,1.28,q*1.01])));bett=1.86}
 else{const plan=o.aufbau==='plane';
  netz(G,profil(plan?[[-.12,.82],[.78,.82],[.78,1.42],[.6,2.05],[-.12,2.05]]:[[-.12,.82],[.78,.82],[.78,1.42],[-.12,1.3]],1.62),L);
  if(plan){for(const q of[1,-1]){netz(G,kiste(.03,.42,.62),GLAS,.71,1.73,q*.38,0,0,.28);netz(G,kiste(.44,.4,.03),GLAS,.25,1.72,q*.81)}}
  else netz(G,kiste(.03,.24,1.3),GLAS,.78,1.52,0,0,0,.25);
  netz(G,kiste(-hinten-.2,.1,1.86),HOLZ,(hinten-.2)/2,bett-.05,0);
  for(const q of[1,-1])netz(G,kiste(-hinten-.2,.3,.05),L,(hinten-.2)/2,bett+.13,q*.93);netz(G,kiste(.05,.3,1.86),L,hinten,bett+.13,0);
  if(plan){const p=[];for(let i=0;i<=10;i++){const a=i/10*Math.PI;p.push([Math.cos(a)*.95,1.3+Math.pow(Math.sin(a),.6)*.95])}netz(G,profil(p,-hinten-.3),PLANE,(hinten-.2)/2,0,0,0,Math.PI/2);for(let i=0;i<4;i++){const t=p.map(q=>[q[0]*1.012,(q[1]-1.3)*1.012+1.3]);netz(G,profil(t,.07),UNIFORM,-.4+i*(hinten+.5)/3,0,0,0,Math.PI/2)}}}
 G.userData.bett=bett;G.userData.hinten=hinten;return G}

/* Geschütz mit Schild. o: x, y (Rohrachse), art pak|art, k, p, rang */
function geschuetz(G,L,o){const{k,p,rang}=o,art=o.art==='art',rak=art&&k===3;
 const T=new THREE.Group();T.position.set(o.x,o.y,0);G.add(T);const H=new THREE.Group();H.rotation.z=art?.42:o.art==='flak'?.62:0;T.add(H);const R=new THREE.Group();H.add(R);G.userData.turm=T;G.userData.rohr=R;R.userData.x=0;
 netz(T,kiste(.5,.12,.34),STAHL,-.05,-.3,0);for(const q of[1,-1])netz(T,kiste(.4,.42,.05),L,-.05,-.12,q*.17);
 if(rak){H.position.y=.5;for(const q of[1,-1])netz(T,kiste(.3,.6,.07),STAHL,-.1,.1,q*.45);netz(R,kiste(1.7,.05,1.45),L,0,-.16,0);
  for(let r=0;r<2;r++)for(let i=0;i<5;i++){const y=r*.27,z=(i-2)*.27;netz(R,rohr(.12,.12,2.1,18),L,0,y,z,0,0,-Math.PI/2);netz(R,rohr(.1,.1,.02,18),DUNKEL,1.05,y,z,0,0,-Math.PI/2);netz(R,new THREE.ConeGeometry(.085,.26,14),rang===4?GOLD:ROT,1.17,y,z,0,0,-Math.PI/2);netz(R,rohr(.1,.1,.02,18),DUNKEL,-1.05,y,z,0,0,-Math.PI/2)}
  for(const x of[-.7,.7])netz(R,kiste(.07,.62,1.47),rang===4?GOLD:STAHL,x,.135,0);R.userData.ende=1.3}
 else if(o.art==='flak'){const n=[1,2,2,4][k],l=[1.5,1.6,2.3,2.2][k],d=[.034,.036,.05,.046][k];H.position.y=.12;G.userData.muend=[];R.userData.ende=l;netz(R,kiste(.5,.2+(n>2?.24:0),.16+(n>1?.36:0)),STAHL,-.1,0,0);
  for(let i=0;i<n;i++){const z=n<2?0:(i%2?.17:-.17),y=n>2?(i>1?.13:-.13):0;netz(R,rohr(d,d*1.2,l,12),STAHL,.1+l/2,y,z,0,0,-Math.PI/2);netz(R,rohr(d*1.9,d*1.9,l*.34,12),L,.1+l*.2,y,z,0,0,-Math.PI/2);netz(R,rohr(d*2.3,d*1.2,.16,12),DUNKEL,.1+l,y,z,0,0,-Math.PI/2);
   netz(R,rohr(k>1?.2:.14,k>1?.2:.14,.12,18),UNIFORM,.02,y+(n>2?.02:.2),z+(n<2?0:Math.sign(z)*.16),Math.PI/2);for(let j=0;j<[0,0,2,3,5][rang];j++)netz(R,rohr(d*1.35,d*1.35,.035,12),rang===4?GOLD:WEISS,.1+l*.5+j*.08,y,z,0,0,-Math.PI/2);const O=new THREE.Object3D();O.position.set(.1,y,z);R.add(O);G.userData.muend.push({obj:O,x:l+.1})}
  for(const q of[1,-1])netz(T,kiste(.34,.5,.05),L,-.05,.05,q*(n>1?.33:.2));netz(R,new THREE.TorusGeometry(.16,.012,6,20),DUNKEL,.45,.34+(n>2?.12:0),0,0,Math.PI/2);strebe(R,[.45,0,0],[.45,.2+(n>2?.12:0),0],.014,DUNKEL)}
 else{const d=(art?[.08,.105,.135]:[.045,.06,.08,.105])[k],len=(art?[1.35,1.8,2.45]:[1.55,2.25,3.1,4.0])[k];
  kanonenrohr(R,L,d,len,k,rang);netz(R,kiste(.42,d*4.6,d*4.2),STAHL,-.14,0,0);netz(R,rohr(d*.8,d*.8,len*.36,14),STAHL,.1+len*.18,d*2.2,0,0,0,-Math.PI/2);netz(R,kiste(len*.5,d*1.2,d*2.4),L,len*.18,-d*1.9,0)}
 if(p){const w=[0,.78,1.02,1.12][p],u=-.52,ob=rak?[0,.2,.35,.45][p]:[0,.42,.68,.6][p],t=[0,.035,.05,.09][p],x=.38,sp=art?.24:.2,n=p>1?.16:.08;
  for(const q of[1,-1]){netz(T,kiste(t,ob-u,w-sp),L,x,(ob+u)/2,q*(sp+(w-sp)/2),0,0,n);
   if(p>1){const fl=p===3?1.5:.75;netz(T,kiste(fl,ob-u,t),L,x-.05-fl/2,(ob+u)/2,q*(w+.03),0,q*(p===3?-.03:-.2));if(p===3)for(const xx of[-.3,-.9])netz(T,kiste(.5,.55,.06),L,xx,0,q*(w+.11))}
   bolzen(T,[-.35,-.05,.25].filter(y=>y<ob-.08).flatMap(y=>[[x+t/2+.015-y*n,y,q*(sp+.09)],[x+t/2+.015-y*n,y,q*(w-.08)]]))}
  netz(T,kiste(t,.3,sp*2+.02),L,x+.05,u+.15,0,0,0,n);
  if(!rak){const y0=art?.5:.22;if(ob-y0>.05)netz(T,kiste(t,ob-y0,sp*2+.02),L,x-.02-(ob*n*.6),(ob+y0)/2,0,0,0,n)}
  if(p===3){if(!rak&&o.art!=='flak')netz(T,kiste(1.45,.07,w*2+.1),L,x-.85,ob+.02,0);for(const q of[1,-1])netz(T,kiste(.07,.5,.62),L,x+.13,-.12,q*.72,0,0,n)}
  if(o.vorn&&rang){const s=netz(T,new THREE.PlaneGeometry(.46,.4),nummernschild(rang),x+(p===3?.2:t/2+.03),p===3?-.12:-.05,-(sp+(w-sp)/2),0,Math.PI/2);s.castShadow=false}}
 return T}

/* Geschütz auf Rädern, Lastwagen oder Ketten (Panzerjäger und Artillerie) */
function baueGeschuetz(art,k,p,m){const G=new THREE.Group(),rang=jetztRang,L=LACK[rang];G.userData.auspuff=[];G.userData.knall=1+k*.5;const S={rang,schutz:Math.min(p+(rang>1?1:0),2)};
 if(m===0){const r=.48+.04*k,y=.98+.05*k;geschuetz(G,L,{x:.2,y,art,k,p,rang,vorn:true});netz(G,rohr(.06,.06,1.7),STAHL,.2,r,0,Math.PI/2);netz(G,kiste(.4,y-r,.26),STAHL,.18,(y+r)/2-.12,0);
  for(const q of[1,-1]){rad(G,L,.2,r,q*.9,r,.17+.02*k);const h=strebe(G,[.1,r,q*.2],[-2.2,.1,q*.95],.075,L);netz(G,kiste(.12,.34,.3),STAHL,-2.25,.14,q*.97)}
  if(p>1)sandsaecke(G,.2,0,2.0,-1.25,-.2,p),sandsaecke(G,.2,0,2.0,.2,1.25,p);
  soldat(G,-.75,0,.62,{...S,kniet:true,gr:1.05});soldat(G,-1.35,0,-.35,{...S,kniet:true,gr:1.05,dreh:.2});soldat(G,-2.4,0,1.75,{...S,gr:1.05,dreh:.5});kisten(G,-1.5,0,1.75);
  antenne(G,G,rang,-2.7,.9,-1.5);if(rang)netz(G,kiste(.4,.5,.4),UNIFORM,-2.7,.25,-1.5),strebe(G,[-2.7,.4,-1.5],[-2.7,1,-1.5],.02,DUNKEL)}
 else if(m===1){const W=wagen(G,L,{aufbau:'pritsche',lang:true});netz(G,rohr(.28,.42,.55),STAHL,-1.15,1.3,0);geschuetz(G,L,{x:-1.05,y:2.0,art,k,p,rang});
  soldat(G,-1.95,1.06,.5,{...S,kniet:true});soldat(G,-2.25,1.06,-.35,{...S,kniet:p===3&&art==='pak'});soldat(G,.2,.62,.4,{...S,kniet:true});nummer(G,rang,.33,1.07,.83,.36);antenne(G,G,rang,-2.65,1.2,-.8);G.userData.auspuff=[[-2.8,.7,.5]];strebe(G,[-1.9,.62,.5],[-2.75,.66,.5],.05,ROST)}
 else{const g=m===3,hl=g?2.75:2.25,kb=g?.62:.46,innen=.72,B=2*(innen+kb),deck=g?1.3:1.2;
  netz(G,profil([[-hl+.3,.36],[hl-.45,.36],[hl,.7],[hl-.1,.98],[-hl+.05,.98]],innen*2-.04),L);raupe(G,L,hl,kb,innen,g?7:5);
  netz(G,profil([[-hl,1.0],[hl-.05,1.0],[hl-.85,deck],[-hl+.08,deck]],B-.06),L);for(const q of[1,-1])netz(G,kiste(hl*2+.1,.04,kb+.04),L,0,1.02,q*(innen+kb/2));
  const x=g?-.75:-.55;for(const q of[1,-1]){netz(G,kiste(g?2.9:1.9,g?.5:.32,.05),L,x-(g?.45:.5),deck+(g?.24:.15),q*(B/2-.08),q*.12);netz(G,rohr(.1,.08,.16),DUNKEL,hl-.35,1.24,q*.8,0,0,-Math.PI/2);netz(G,rohr(.085,.085,.02),WEISS,hl-.26,1.24,q*.8,0,0,-Math.PI/2)}
  for(let i=0;i<6;i++)netz(G,kiste(.05,.03,.8),DUNKEL,hl-1.7+i*.12,deck+.015,0);
  netz(G,rohr(.36,.5,.36),STAHL,x,deck+.16,0);geschuetz(G,L,{x,y:deck+.68,art,k,p,rang});
  for(const q of g?[1,-1]:[1]){strebe(G,[-hl-.1,.9,q*.45],[-hl-.1,1.75,q*.45],.1,ROST);G.userData.auspuff.push([-hl-.1,1.9,q*.45])}
  if(p>1){const n=g?6:5,la=(hl*2-.5)/n,z=B/2+.08;for(const q of[1,-1]){for(let i=0;i<n;i++){const px=-hl+.25+la*(i+.5);netz(G,kiste(la-.035,.62,p===3?.07:.035),L,px,.86,q*(z+(i%2)*.02),q*-.04);bolzen(G,[[px-la*.36,1.08,q*(z+.055)],[px+la*.36,1.08,q*(z+.055)]])}}}
  if(p&&!g||p===1)for(let i=0;i<5;i++)netz(G,kiste(.17,.06,.24),KETTE,hl-.38,1.14,-.6+i*.3,0,0,-.36);
  nummer(G,rang,x-1.05,deck+(g?.25:.16),B/2-.03,g?.42:.3,.12);
  const h=deck;if(p===3&&art==='pak')soldat(G.userData.turm,-1.0,-.42,.45,{...S});else{soldat(G,x-.85,h-.15,.5,{...S,kniet:!g});soldat(G,x-1.15,h-.15,-.45,{...S});if(g)soldat(G,x-1.6,h-.15,.25,{...S})}antenne(G,G,rang,-hl+.15,deck+.1,-B/2+.2)}
 return G}
const bauePanzerjaeger=(k,p,m)=>baueGeschuetz('pak',k,p,m),baueArtillerie=(k,p,m)=>baueGeschuetz('art',k,p,m);

/* ---------- Infanterie ---------- */
function baueInfanterie(k,p,m){const G=new THREE.Group(),rang=jetztRang,L=LACK[rang];G.userData={auspuff:[],still:true,knall:.45,muend:[]};
 const waffen=[['gewehr','gewehr','gewehr','gewehr','gewehr'],['mg','gewehr','mp','gewehr','mp','gewehr'],['mg','faust','mp','faust','mp','mg','mp'],['smg','rohr','mp','rohr','mp','smg','faust','mp']][k];
 const platz=[[1.75,.15],[1.2,1.35],[.35,.45],[.2,2.25],[-.75,1.35],[1.6,2.55],[-.9,2.7],[-1.75,1.9]],dz=m?0:-1.35;
 waffen.forEach((w,i)=>{let[x,z]=platz[i];if(p>1&&(i===0||i===5))x-=.55;const kn=w==='mg'||w==='smg'||(p>1&&i===1);const s=soldat(G,x,0,z+dz,{rang,schutz:p,waffe:w,kniet:kn,gr:1.3,dreh:kn?0:((i*37)%7-3)*.07});if(s.userData.muend)G.userData.muend.push(s.userData.muend)});
 if(p>1){sandsaecke(G,.9,1.4+dz,2.3,-.95,.95,p);if(p===3)for(const z of[.85,2.05]){netz(G,kiste(.07,1.4,.72),L,2.95,.72,z+dz,0,0,.12);netz(G,kiste(.09,.07,.3),DUNKEL,2.93,1.2,z+dz,0,0,.12);bolzen(G,[-.28,.28].flatMap(q=>[[3.03,.25,z+dz+q],[2.98,.75,z+dz+q]]))}}
 if(m){const W=wagen(G,L,{aufbau:m===3?'panzer':'plane',kette:m>1,lang:m>1});W.position.set(-.35,0,-1.55);W.scale.setScalar(1.12);nummer(W,rang,m===3?-.9:.33,m===3?1.55:1.12,m===3?.935:.83,m===3?.44:.36,m===3?.27:0);
  if(m===3){const T=new THREE.Group();T.position.set(.1,1.9,0);W.add(T);const R=new THREE.Group();R.position.y=.42;T.add(R);strebe(T,[0,0,0],[0,.4,0],.04,STAHL);netz(R,kiste(.5,.12,.1),DUNKEL,0,0,0);strebe(R,[.2,0,0],[1,0,0],.03,DUNKEL);for(const q of[1,-1])netz(R,kiste(.04,.5,.36),L,.24,.02,q*.24,0,q*.3);G.userData.turm=T;G.userData.muend.push({obj:R,x:1});for(const q of[1,-1])for(let i=0;i<3;i++)soldat(W,-.55-i*.65,1.25,q*.4,{rang,schutz:p,kniet:true})}
  G.userData.auspuff=[[-3.2,.7,-1.1]];antenne(W,G,rang,-2.3,m===3?1.85:1.2,-.85)}
 else{antenne(G,G,rang,-2.1,.95,-.3);if(rang){const f=soldat(G,-2.0,0,-.3,{rang,schutz:p,gr:1.3});netz(f,kiste(.22,.46,.36),L,-.32,1.25,0);strebe(G,[-2.1,rang>2?.1:1.5,-.3],[-2.1,2,-.3],.016,DUNKEL)}}
 return G}

/* ---------- Aufklärer ---------- */
function baueAufklaerer(k,p,m){const G=new THREE.Group(),rang=jetztRang,L=LACK[rang];
 const hl=[1.75,2.0,2.4,2.8][m],r=[.4,.5,.48,.5][m],n=[2,2,3,4][m],b=.62+.03*m,y0=r+.02,y1=y0+.5,y2=y1+[.36,.42,.46,.56][p];
 const um=(l1,l2,w,sp)=>[[l1,w*.55],[l1-sp,w],[-l2+sp*.6,w],[-l2,w*.65],[-l2,-w*.65],[-l2+sp*.6,-w],[l1-sp,-w],[l1,-w*.55]];
 netz(G,kegelstumpf(um(hl-.3,hl-.25,b*.8,.4),um(hl,hl,b+.16,.7),y0-.05,y1),L);const oben=um(hl-.95,hl-.45,b*(p===3?.86:.8),.35);netz(G,kegelstumpf(um(hl,hl,b+.16,.7),oben,y1,y2),L);
 const xs=[];for(let i=0;i<n;i++)xs.push((hl-.62)-(2*hl-1.24)*i/(n-1));const z=b+.3;
 for(const q of[1,-1]){for(const x of xs)rad(G,L,x,r,q*z,r,.27+.03*m);
  for(const x of xs)strebe(G,[x,r,0],[x,r,q*z],.06,STAHL);
  if(p<3){for(const x of n>2?[]:xs){netz(G,kiste(r*1.7,.045,.4),L,x,r*2+.07,q*z);netz(G,kiste(r*.6,.045,.4),L,x+r*1.05,r*2-.05,q*z,0,0,-.75);netz(G,kiste(r*.6,.045,.4),L,x-r*1.05,r*2-.05,q*z,0,0,.75)}if(n>2){netz(G,kiste(2*hl-.3,.045,.42),L,0,r*2+.08,q*z);netz(G,kiste(.4,.045,.42),L,hl+.0,r*2-.03,q*z,0,0,-.6)}}
  else{netz(G,kiste(2*hl-.2,.07,.46),L,0,r*2+.1,q*z);netz(G,kiste(.45,.07,.46),L,hl+.06,r*2-.03,q*z,0,0,-.6);const la=(2*hl-.3)/n;for(let i=0;i<n;i++){const x=-hl+.15+la*(i+.5);netz(G,kiste(la-.05,.42,.06),L,x,r*2-.1,q*(z+.25));bolzen(G,[[x-la*.35,r*2+.02,q*(z+.29)],[x+la*.35,r*2+.02,q*(z+.29)]])}}
  netz(G,rohr(.09,.07,.14),DUNKEL,hl-.12,y1+.02,q*.42,0,0,-Math.PI/2);netz(G,rohr(.075,.075,.02),WEISS,hl-.04,y1+.02,q*.42,0,0,-Math.PI/2);
  netz(G,kiste(.05,.09,.26),DUNKEL,hl-.62,y1+(y2-y1)*.68,q*.2,0,0,(y2-y1)*1.0)}
 if(p>0)bolzen(G,[1,-1].flatMap(q=>[0,1,2,3,4,5,6,7].map(i=>[hl-.85-i*(2*hl-1.5)/7,y1,q*(b+.165)])));
 if(p>0&&p<3)netz(G,kiste(.06,.34,b*1.15),L,hl-.03,y1-.18,0,0,0,-.42);
 if(p>1){const x=hl+.42;netz(G,kiste(p===3?.1:.06,.62,b*2),L,x,y1-.1,0,0,0,.25);for(const q of[1,-1]){netz(G,kiste(p===3?.1:.06,.62,.4),L,x-.13,y1-.1,q*(b+.15),0,q*.7,.2);strebe(G,[hl-.15,y1-.1,q*.35],[x,y1-.1,q*.35],.035,STAHL)}bolzen(G,[-.45,-.15,.15,.45].flatMap(q=>[[x+.02,y1+.1,q],[x+.11,y1-.3,q]]))}
 const T=new THREE.Group();T.position.set(-.1,y2,0);G.add(T);const R=new THREE.Group();T.add(R);G.userData={turm:T,rohr:R,auspuff:[],knall:.6+k*.35};
 let h=.45,s=0;if(k===0){R.position.set(.25,.42,0);R.userData.x=.25;netz(T,rohr(.4,.42,.07,28),STAHL,0,.03,0);netz(T,rohr(.34,.34,.02,28),DUNKEL,0,.07,0);soldat(T,-.12,-.88,0,{rang,schutz:p?1:0});strebe(T,[.3,.03,0],[.25,.4,0],.03,STAHL);netz(R,kiste(.45,.12,.09),DUNKEL,0,0,0);strebe(R,[.2,0,0],[.95,0,0],.032,STAHL);R.userData.ende=.97;for(const q of[1,-1])netz(R,kiste(.03,.36,.3),L,.2,.0,q*.2,0,q*.25);s=.42}
 else{s=[0,.62,.74,.86][k];h=[0,.42,.48,.55][k];const u=[[.75,.4],[.25,.7],[-.6,.66],[-.95,.42],[-.95,-.42],[-.6,-.66],[.25,-.7],[.75,-.4]].map(q=>[q[0]*s,q[1]*s]);netz(T,rohr(.66*s,.7*s,.07,30),STAHL,0,.01,0);netz(T,kegelstumpf(u,u.map(q=>[q[0]*.8-.02,q[1]*.76]),.04,h),L);
  R.position.set(.68*s,h*.52,0);R.userData.x=.68*s;netz(R,rohr(h*.32,h*.32,.7*s,22),L,.0,0,0,Math.PI/2);kanonenrohr(R,L,[0,.034,.05,.07][k],[0,1.05,1.45,2.15][k],k===3?2:k-1,rang);
  netz(T,rohr(.2,.22,.08,20),L,-.25*s,h+.03,.1);netz(T,rohr(.17,.17,.03,20),DUNKEL,-.25*s,h+.075,.1);if(rang>2)soldat(T,-.25*s-.06,h-1.0,.1,{rang,schutz:0});
  if(p===3){for(const q of[1,-1])netz(T,kiste(1.3*s,h*.75,.045),L,-.3*s,h*.5,q*(.7*s+.13));netz(T,kiste(.045,h*.75,1.3*s),L,-1.2*s,h*.5,0)}}
 nummer(G,rang,-.55,(y1+y2)/2,(b+.16+b*(p===3?.86:.8))/2+.02,(y2-y1)*.85,Math.atan2(b+.16-b*(p===3?.86:.8),y2-y1));
 antenne(G,G,rang,-hl+.6,y2-.05,-.3);for(const q of m>1?[1,-1]:[1]){strebe(G,[-hl+.75,y1+.12,q*(b+.2)],[-hl-.05,y1+.12,q*(b*.8)],.06,ROST);G.userData.auspuff.push([-hl-.15,y1+.15,q*b*.8])}
 if(rang>1)netz(G,rohr(.12,.12,.8),UNIFORM,-hl+.25,y1+.25,0,Math.PI/2);if(m>0){const e=new THREE.Group();G.add(e);e.position.set(-hl-.03,y1-.12,0);e.rotation.y=Math.PI/2;rad(e,L,0,0,-.08,r*.72,.18)}
 return G}

/* ---------- Flugzeuge: Rumpf und Flächen aus Querschnitten, Stufen 0-5 direkt ---------- */
function loft(ringe){const n=ringe[0].length,v=ringe.flat(2),idx=[];for(let i=0;i<ringe.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c)}
 for(const[i,um]of[[0,true],[ringe.length-1,false]]){const m=v.length/3,r=ringe[i];v.push(...[0,1,2].map(k=>r.reduce((s,p)=>s+p[k],0)/n));for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;um?idx.push(m,b,a):idx.push(m,a,b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return g}
/* Rumpf: [x, Mitte y, Halbhöhe, Halbbreite] mit steigendem x */
const rumpf=(st,n=20)=>loft(st.map(([x,y,a,b])=>Array.from({length:n},(_,i)=>{const w=i/n*6.2832;return[x,y+Math.cos(w)*a,Math.sin(w)*b]})));
/* Fläche: [z, Vorderkante x, Tiefe, Dicke, y] mit steigendem z */
const fluegel=st=>loft(st.map(([z,x,t,d,y])=>Array.from({length:14},(_,i)=>{const w=i/14*6.2832,u=(Math.cos(w)+1)/2;return[x-t*(1-u),y+Math.sin(w)*d*.5*(.3+.7*Math.sqrt(u)),z]})));
const beide=(s,f)=>fluegel([...s.slice(1).reverse().map(([z,...r])=>[-z,...r]),...s].map(q=>f?[q[0],...f(q.slice(1))]:q));
const SCHEIBE=new THREE.MeshBasicMaterial({color:'#c9c6ba',transparent:true,opacity:.13,side:THREE.DoubleSide,depthWrite:false});
function propeller(G,x,y,z,n,r,rang){const P=new THREE.Group();P.position.set(x,y,z);G.add(P);for(let i=0;i<n;i++){const w=i/n*6.2832;netz(P,kiste(.045,r,.13),DUNKEL,0,Math.cos(w)*r/2,Math.sin(w)*r/2,w);netz(P,kiste(.05,r*.12,.135),WEISS,0,Math.cos(w)*r*.93,Math.sin(w)*r*.93,w)}
 netz(P,new THREE.SphereGeometry(r*.17,16,10),rang===4?GOLD:rang>2?ROT:STAHL,.04,0,0).scale.x=1.7;netz(P,new THREE.CircleGeometry(r,28),SCHEIBE,.02,0,0,0,Math.PI/2);(G.userData.propeller??=[]).push(P)}
function sternmotor(G,x,y,z,r){netz(G,rohr(r*.86,r*.86,.05,24),DUNKEL,x,y,z,0,0,Math.PI/2);for(let i=0;i<9;i++){const w=i*.698;netz(G,kiste(.1,r*.42,.09),STAHL,x+.05,y+Math.cos(w)*r*.52,z+Math.sin(w)*r*.52,w)}netz(G,rohr(r*.24,r*.3,.18,14),STAHL,x+.08,y,z,0,0,-Math.PI/2)}
function duese(G,L,x,y,z,l,r){netz(G,rumpf([[-l/2,0,r*.62,r*.62],[-l*.3,0,r*.9,r*.9],[l*.15,0,r,r],[l/2,0,r*.82,r*.82]]),L,x,y,z);netz(G,rohr(r*.7,r*.7,.03,20),DUNKEL,x+l/2,y,z,0,0,Math.PI/2);netz(G,new THREE.ConeGeometry(r*.35,r*.9,16),STAHL,x+l/2+.05,y,z,0,0,-Math.PI/2);netz(G,rohr(r*.6,r*.5,.3,20),ROST,x-l/2-.08,y,z,0,0,-Math.PI/2);G.userData.auspuff.push([x-l/2-.3,y,z])}
function lauf(G,x,y,z,l,d,rueck=false){const O=new THREE.Object3D();O.position.set(x,y,z);if(rueck)O.rotation.z=2.75;G.add(O);netz(O,rohr(d,d,l,10),STAHL,l/2,0,0,0,0,-Math.PI/2);netz(O,rohr(d*1.6,d*1.6,l*.2,10),DUNKEL,l*.92,0,0,0,0,-Math.PI/2);G.userData.muend.push({obj:O,x:l});return O}
function rakete(G,x,y,z,gr=1){netz(G,rohr(.05*gr,.05*gr,.8*gr,12),UNIFORM,x,y,z,0,0,-Math.PI/2);netz(G,new THREE.ConeGeometry(.065*gr,.24*gr,12),ROT,x+.5*gr,y,z,0,0,-Math.PI/2);for(const a of[0,1])netz(G,kiste(.18*gr,.24*gr,.015),STAHL,x-.33*gr,y,z,a*Math.PI/2+.78);netz(G,kiste(.3*gr,.1,.03),STAHL,x,y+.09*gr,z)}
function bombe(G,x,y,z,l,r){netz(G,rumpf([[-l*.5,0,r*.25,r*.25],[-l*.15,0,r*.85,r*.85],[l*.15,0,r,r],[l*.38,0,r*.72,r*.72],[l*.5,0,r*.15,r*.15]],14),UNIFORM,x,y,z);netz(G,rohr(r*1.0,r*1.02,.04,16),ROT,x+l*.12,y,z,0,0,Math.PI/2);for(const a of[0,1])netz(G,kiste(l*.24,r*2,.02),STAHL,x-l*.42,y,z,a*Math.PI/2+.78)}
function platte(G,L,x,y,z,a,b,rang){for(const q of[1,-1]){netz(G,kiste(a,b,.05),L,x,y,q*z);bolzen(G,[-1,1].flatMap(i=>[-1,1].map(j=>[x+i*(a/2-.06),y+j*(b/2-.06),q*(z+.03)])))}}
function pilot(G,x,y,z=0){netz(G,rohr(.13,.17,.26,14),UNIFORM,x,y-.18,z);netz(G,new THREE.SphereGeometry(.115,16,12),HAUT,x,y+.02,z);netz(G,new THREE.SphereGeometry(.128,16,10,0,6.284,0,1.7),LEDER,x-.015,y+.035,z);netz(G,kiste(.05,.05,.17),GLAS,x+.1,y+.04,z)}
const marken=(G,rang,x,y,z)=>{const n=[0,0,3,6,10][rang];for(const q of[1,-1])for(let i=0;i<n;i++)netz(G,kiste(.035,.13,.012),rang===4?GOLD:WEISS,x+(i%5)*.075,y-Math.floor(i/5)*.17,q*z)};
function obenZeichen(G,rang,x,y,z,gr){if(!rang)return;for(const q of[1,-1]){const m=netz(G,new THREE.PlaneGeometry(gr*1.15,gr),nummernschild(rang),x,y,q*z);m.rotation.set(-Math.PI/2,0,-Math.PI/2);m.castShadow=false}}

function baueJaeger(k,p,m){const G=new THREE.Group(),rang=jetztRang,L=LACK[rang],Y=1.2;G.userData={auspuff:[],muend:[],still:true,knall:.4+k*.05};
 const stern=m===0||m===3,jet=m===5,nx=[1.55,1.95,2.3,2.05,2.4,2.7][m],s=[2.3,2.5,2.7,2.8,2.9,2.8][m],nr=stern?[.44,0,0,.52][m]:jet?.08:.24;
 netz(G,rumpf([[-2.75,Y+.2,.07,.05],[-2.1,Y+.13,.2,.13],[-1.1,Y+.06,.35,.25],[-.2,Y,.44,.34],[.7,Y,.46,.37],[(nx+.7)/2,Y,stern?nr:.42,stern?nr:.36],[nx-.12,Y-(jet?.06:0),jet?.2:nr,jet?.2:nr],[nx,Y-(jet?.08:0),stern?nr*.9:nr*.85,stern?nr*.9:nr*.85]]),L);
 if(stern)sternmotor(G,nx,Y,0,nr);
 if(!jet){propeller(G,nx+(stern?.2:.1),Y,0,[2,3,3,4,4][m],[.95,1.0,1.08,1.15,1.2][m],rang);
  if(stern)for(const q of[1,-1]){strebe(G,[nx-.45,Y-.25,q*nr*.8],[nx-1.05,Y-.34,q*(nr*.8+.02)],.06,ROST);G.userData.auspuff.push([nx-1.1,Y-.34,q*.42])}
  else for(const q of[1,-1])for(let i=0;i<(m>1?6:4);i++){strebe(G,[1.25+i*.14,Y+.14,q*.31],[1.17+i*.14,Y+.15,q*.44],.03,ROST);if(!i)G.userData.auspuff.push([1.1,Y+.2,q*.46])}
  if(m>1)netz(G,rumpf([[-.55,0,.05,.12],[-.2,0,.17,.24],[.35,0,.17,.26],[.42,0,.13,.22]],14),L,.55,Y-.46,0)}
 /* Tragflächen: Doppeldecker, Eindecker, Pfeilflügel */
 const pf=jet?1.25:.28,yf=Y-.24,st=[[0,1.0,1.5,.2,yf],[s*.45,1.0-pf*.4,1.36,.16,yf+.08],[s*.85,1.0-pf*.85,.95,.1,yf+.17],[s,.86-pf*1.1,.4,.05,yf+.2]];netz(G,beide(st),L);
 if(m===0){const o=Y+1.0;netz(G,beide([[0,1.25,1.25,.13,o],[s*.8,1.2,1.15,.1,o+.04],[s+.1,1.0,.5,.05,o+.05]]),L);for(const q of[1,-1]){for(const x of[.75,-.05]){strebe(G,[x,yf+.15,q*s*.7],[x+.22,o,q*s*.7],.03,HOLZ);strebe(G,[x,Y+.35,q*.25],[x+.2,o,q*.42],.025,STAHL)}strebe(G,[.75,yf+.15,q*s*.7],[.8,o,q*.42],.009,STAHL);strebe(G,[-.05,yf+.15,q*s*.7],[.3,o,q*.42],.009,STAHL)}}
 netz(G,beide([[0,-2.0,.72,.08,Y+.17],[.75,-2.12,.5,.06,Y+.19],[1.02,-2.25,.24,.03,Y+.2]]),L);netz(G,fluegel([[0,-1.85,.9,.09,0],[.55,-2.12,.66,.07,0],[.86,-2.35,.34,.04,0]]),L,0,Y+.16,0,-Math.PI/2);
 for(const q of[1,-1])netz(G,kiste(.02,.035,s*.36),DUNKEL,.02-pf*.6,yf+.2,q*s*.66,q*-.06);
 if(jet)for(const q of[1,-1])duese(G,L,.35,yf-.18,q*1.25,2.1,.3);
 if(m>3&&!jet)for(const q of[1,-1])netz(G,rumpf([[-.8,0,.05,.05],[-.4,0,.17,.17],[.3,0,.19,.19],[.75,0,.05,.05]]),STAHL,.35,yf-.28,q*.95);
 /* Fahrwerk: starr mit Verkleidung oder einziehbar */
 const F=m<2?G:new THREE.Group();if(m>1){G.add(F);G.userData.fahrwerk=F}for(const q of[1,-1]){strebe(F,[.55,yf,q*.82],[.75,.3,q*.9],.045,STAHL);rad(F,L,.75,.28,q*.95,.28,.14);if(m===1)netz(F,rumpf([[-.42,0,.05,.05],[0,0,.26,.13],[.3,0,.22,.12],[.4,0,.05,.05]],12),L,.72,.42,q*.95)}
 strebe(F,[-2.35,Y+.05,0],[-2.5,.16,0],.035,STAHL);netz(F,rohr(.13,.13,.08,16),GUMMI,-2.5,.14,0,Math.PI/2);
 /* Kanzel und Panzerung */
 pilot(G,-.12,Y+.55);if(p===0){netz(G,kiste(.02,.26,.42),GLAS,.2,Y+.52,0,0,0,.5);netz(G,rohr(.2,.2,.03,18),LEDER,-.12,Y+.42,0)}
 else{const h=p>2?.36:.29,v=[[-1.0,Y+.32,.04,.05],[-.6,Y+.36,h*.75,.2],[-.1,Y+.38,h,.25],[.3,Y+.38,h*.8,.23],[.62,Y+.34,.06,.12]];netz(G,rumpf(v,16),GLAS);const r=(x,a,b)=>netz(G,rumpf([[x,Y+.38,a,b],[x+.05,Y+.38,a,b]],16),L);r(-.12,h*1.03,.262);r(.28,h*.85,.243);if(p>1)r(-.45,h*.9,.24);if(p>4)for(const q of[1,-1])netz(G,kiste(.75,.04,.03),STAHL,-.1,Y+.62,q*.17)}
 if(p>1){platte(G,L,-.1,Y+.12,.37,.95,.36);netz(G,kiste(.07,.62,.44),L,-.58,Y+.45,0,0,0,.12)}
 if(p>2){platte(G,L,1.12,Y-.02,stern?.48:.4,.62,.4);netz(G,kiste(1.5,.05,.5),L,.35,Y-.47,0)}
 if(p>3){for(const q of[1,-1])for(let i=0;i<3;i++)netz(G,kiste(.12,.2,.42),L,.97-pf*.16*(i+1),yf+.03+i*.03,q*(.62+i*.47),0,q*-.1,0);platte(G,L,-1.35,Y+.1,.25,.8,.3)}
 if(p>4){platte(G,L,-.1,Y+.13,.43,.55,.5);platte(G,L,-2.25,Y+.55,.07,.5,.45);for(const q of[1,-1])netz(G,kiste(.8,.05,.9),L,.3,yf+.17,q*.85,q*-.06)}
 /* Waffen */
 for(const q of[1,-1]){if(!jet)lauf(G,nx-(stern?.35:.95),Y+(stern?nr*.8:.4),q*.13,.55,.024);else lauf(G,nx-.7,Y-.2,q*.14,.75,.035);
  if(k>0)lauf(G,.85-pf*.35,yf+.08,q*s*.42,.5,.026);if(k>1)lauf(G,.8-pf*.5,yf+.1,q*s*.55,.85,.045);
  if(k>2){netz(G,rumpf([[-.55,0,.04,.04],[-.2,0,.12,.1],[.35,0,.12,.1],[.5,0,.06,.06]],12),L,.3-pf*.5,yf-.1,q*s*.66);lauf(G,.75-pf*.5,yf-.1,q*s*.66,.7,.055)}
  if(k>3)for(let i=0;i<(k>4?4:2);i++)rakete(G,.35-pf*(.3+i*.1),yf-.17,q*(s*(k>4?.27:.36)+i*(k>4?.27:.34)+(jet?.42:0)),1);
  if(k>4)lauf(G,nx-(stern?.6:1.1),Y+(stern?nr*.55:.24),q*.34,.95,.05)}
 nummer(G,rang,-1.25,Y+.1,.275,.36);obenZeichen(G,rang,.35-pf*.6,yf+.2,s*.64,.72);marken(G,rang,-2.62,Y+.72,.05);
 if(rang>2)netz(G,rumpf([[-1.85,Y+.115,.255,.19],[-1.7,Y+.105,.275,.205]]),ROT);if(rang===4)for(const q of[1,-1])netz(G,kiste(.5,.03,.1),GOLD,.55-pf*.95,yf+.245,q*s*.9);
 return G}

function kuppel(G,L,x,y,z,unten=false){const q=unten?-1:1;netz(G,rohr(.3,.32,.09,22),STAHL,x,y,z);const g=netz(G,new THREE.SphereGeometry(.27,20,12,0,6.284,0,1.57),GLAS,x,y+q*.03,z);if(unten)g.rotation.x=Math.PI;netz(G,kiste(.5,.03,.04),L,x,y+q*.27,z);netz(G,kiste(.04,.03,.5),L,x,y+q*.27,z);for(const w of[.09,-.09]){const O=lauf(G,x-.12,y+q*.12,z+w,.75,.026,true);if(unten)O.rotation.z=-2.75}}
function baueBomber(k,p,m){const G=new THREE.Group(),rang=jetztRang,L=LACK[rang],Y=1.85;G.userData={auspuff:[],muend:[],still:true,knall:.45};
 const s=[3.3,3.5,3.9,3.9,4.0,4.0][m],r=[.24,.3,.37,.31,.34,.35][m];
 netz(G,rumpf([[-3.35,Y+.28,.1,.08],[-2.5,Y+.18,.26,.21],[-1.3,Y+.07,.47,.39],[0,Y,.56,.48],[1.4,Y,.56,.48],[2.1,Y-.02,.48,.42],[2.25,Y-.03,.44,.39]]),L);
 netz(G,rumpf([[2.22,Y-.03,.43,.38],[2.5,Y-.06,.36,.32],[2.75,Y-.1,.2,.18],[2.84,Y-.11,.05,.05]],16),GLAS);for(const[x,a]of[[2.24,.45],[2.5,.375]])netz(G,rumpf([[x,Y-.05,a,a*.89],[x+.04,Y-.05,a*.98,a*.87]],16),L);for(const w of[0,.785,1.571,2.356])netz(G,kiste(.6,.03,.03),L,2.52,Y-.06+Math.cos(w)*.27,Math.sin(w)*.25);
 pilot(G,1.55,Y+.62,.17);pilot(G,1.55,Y+.62,-.17);netz(G,rumpf([[.85,Y+.46,.06,.1],[1.15,Y+.5,.3,.33],[1.65,Y+.48,.32,.34],[2.0,Y+.36,.08,.2]],16),GLAS);for(const x of[1.14,1.62])netz(G,rumpf([[x,Y+.49,.325,.35],[x+.045,Y+.49,.325,.35]],16),L);
 const yf=Y+.05,vk=z=>1.35-.42*z/s;netz(G,beide([[0,1.35,1.9,.27,yf],[s*.35,vk(s*.35),1.72,.23,yf+.06],[s*.8,vk(s*.8),1.15,.14,yf+.16],[s,vk(s)-.1,.45,.05,yf+.2]]),L);
 for(const q of[1,-1])netz(G,kiste(.02,.04,s*.42),DUNKEL,.05,yf+.15,q*s*.66,q*-.05);
 const zwei=m>1;netz(G,beide([[0,-2.45,.85,.1,Y+.3],[1.15,-2.55,.68,.08,Y+.34],[1.45,-2.7,.3,.04,Y+.35]]),L);
 for(const z of zwei?[1.3,-1.3]:[0])netz(G,fluegel(zwei?[[-.3,-2.62,.5,.05,0],[.1,-2.45,.85,.08,0],[.55,-2.55,.72,.07,0],[.85,-2.8,.3,.04,0]]:[[0,-2.2,1.15,.11,0],[.7,-2.5,.8,.08,0],[1.1,-2.75,.4,.04,0]]),L,0,Y+.32,z,-Math.PI/2);
 /* Motoren */
 const zm=m>2?[1.05,2.15]:[1.2],F=m?new THREE.Group():G;if(m){G.add(F);G.userData.fahrwerk=F}
 for(const q of[1,-1]){zm.forEach((z,i)=>{const x=1.95-i*.13,y=yf-.02+i*.06;netz(G,rumpf([[-1.25,0,.06,.06],[-.6,0,r*.8,r*.7],[.2,0,r,r],[.85,0,r,r],[.95,0,r*.88,r*.88]]),L,x-.95,y,q*z);sternmotor(G,x,y,q*z,r);propeller(G,x+.2,y,q*z,[2,3,3,3,4,4][m],[.72,.82,.92,.8,.85,.85][m],rang);strebe(G,[x-.5,y-r*.8,q*z],[x-1.25,y-r*.95,q*z],.055+.01*m,ROST);G.userData.auspuff.push([x-1.35,y-r,q*z]);
   if(m>3){netz(G,rohr(.13,.13,.22,16),STAHL,x-.75,y+r*.95,q*z,Math.PI/2);strebe(G,[x-.35,y+r*.9,q*z],[x-1.2,y+r*.9,q*z],.05,ROST)}});
  if(m===4)netz(G,rumpf([[-.8,0,.05,.05],[-.3,0,.2,.2],[.4,0,.2,.2],[.8,0,.05,.05]]),STAHL,.75,yf-.24,q*3.0);if(m>4)duese(G,L,.75,yf-.24,q*3.05,1.5,.26);
  const z=zm[0];for(const d of[-.13,.13])strebe(F,[.85,yf-.15,q*z],[.95+d*.3,.36,q*z+d],.05,STAHL);rad(F,L,.95,.36,q*z,.36,.22)}
 strebe(F,[-2.6,Y+.05,0],[-2.75,.2,0],.045,STAHL);netz(F,rohr(.17,.17,.1,18),GUMMI,-2.75,.18,0,Math.PI/2);
 /* Bombenlast */
 const yb=Y-.72;if(k<2)for(const x of k?[.75,-.35]:[.2])for(const q of[1,-1])bombe(G,x,yb+.02,q*.2,.85,.13);
 if(k>1){for(const q of[1,-1])netz(G,kiste(2.3,.42,.04),L,.2,yb+.12,q*.5,q*-.35);if(k<5)for(const x of[.75,-.4])for(const q of[1,-1])bombe(G,x,yb,q*.21,1.05,.18);else bombe(G,.2,yb-.1,0,2.5,.38)}
 if(k>2)for(const q of[1,-1])for(let i=0;i<(k>4?3:2);i++)bombe(G,.6,yf-.36-(m>2?0:.05),q*((m>2?1.45:1.75)+i*.36),.8,.13);
 if(k>3)for(const q of[1,-1])rakete(G,.45,yf-.4,q*2.75,1.9);
 /* Abwehrtürme und Panzerung */
 lauf(G,2.7,Y-.12,0,.5,.024);
 if(p===1){netz(G,rohr(.27,.27,.04,20),LEDER,-.75,Y+.52,0);pilot(G,-.75,Y+.72);lauf(G,-.95,Y+.72,0,.8,.026,true)}if(p>1)kuppel(G,L,-.75,Y+.52,0);
 if(p>2){platte(G,L,1.5,Y-.02,.51,1.0,.5);for(const q of[1,-1])lauf(G,2.35,Y-.3,q*.2,.6,.03);netz(G,kiste(2.4,.05,.55),L,.2,Y+.57,0)}
 if(p>3){kuppel(G,L,-1.35,Y-.42,0,true);netz(G,rumpf([[-3.65,Y+.28,.12,.1],[-3.4,Y+.28,.2,.17],[-3.1,Y+.26,.2,.16]],14),GLAS);for(const q of[1,-1])lauf(G,-3.4,Y+.28,q*.07,.75,.026,true);platte(G,L,.1,Y+.12,.51,1.2,.42)}
 if(p>4){kuppel(G,L,.35,Y+.6,0);for(const q of[1,-1])for(let i=0;i<4;i++)netz(G,kiste(.13,.26,.4),L,vk(.75+i*.75)+.02,yf+.04+i*.035,q*(.62+i*.8),0,q*-.12);platte(G,L,-1.7,Y+.12,.37,.95,.4)}
 nummer(G,rang,-1.95,Y+.16,.33,.44);obenZeichen(G,rang,.45,yf+.24,s*.72,.95);marken(G,rang,.35,Y+.42,.5);
 if(rang>2)netz(G,rumpf([[-2.62,Y+.195,.26,.215],[-2.42,Y+.175,.29,.24]]),ROT);if(rang===4)for(const q of[1,-1])netz(G,kiste(.6,.03,.14),GOLD,.55,yf+.24,q*s*.9);
 return G}
const baueFlak=(k,p,m)=>baueGeschuetz('flak',k,p,m);

/* ---------- Übersicht für Werkstatt und Spiel ---------- */
const wert=(name,a,b)=>s=>name+' '+(a+b*s);
export const EINHEIT={
 panzer:{name:'Panzer',bau:bauePanzer,zweige:[
  {name:'Kanone',wert:wert('Angriff',4,3),txt:['Kurzes Rohr, kleiner Turm.','Längeres Rohr, größerer Turm.','Langes Rohr mit Mündungsbremse.','Schweres Rohr, breiter Turm mit Heckkasten.']},
  {name:'Panzerung',wert:wert('Schutz',3,3),txt:['Blanke Wanne ohne Zusatzschutz.','Verschraubte Bugplatten, Ersatzkettenglieder am Turm.','Seitenschürzen und Turmplatten.','Schräger, dicker Bug und Panzerschürze rund um den Turm.']},
  {name:'Antrieb',wert:wert('Bewegung',4,1),txt:['Schmale Ketten, fünf Laufrollen.','Breitere Ketten, sechs Laufrollen.','Großer Motor mit zwei hohen Auspuffrohren.','Längere Wanne, sieben Laufrollen, vier Auspuffrohre.']}],
  raenge:['Einfarbig, keine Abzeichen.','Turmnummer und Einheitszeichen.','Tarnanstrich und erste Abschussringe am Rohr.','Kommandant im Turm, Wimpel und mehr Abschussringe.','Goldene Ringe, goldenes Zeichen und Standarte.']},
 infanterie:{name:'Infanterie',bau:baueInfanterie,zweige:[
  {name:'Waffen',wert:wert('Angriff',2,2),txt:['Fünf Mann mit Gewehren.','Sechs Mann mit Maschinengewehr und Maschinenpistolen.','Sieben Mann, dazu Panzerfäuste gegen Panzer.','Acht Mann mit schweren MGs und Raketenrohren.']},
  {name:'Schutz',wert:wert('Schutz',2,2),txt:['Nur Feldmützen.','Stahlhelme.','Brustpanzer und niedrige Sandsäcke.','Volle Panzerung, hohe Sandsäcke und Stahlschilde.']},
  {name:'Fahrzeug',wert:wert('Bewegung',2,1),txt:['Zu Fuß.','Lastwagen mit Plane.','Halbkettenlaster.','Gepanzerte Halbkette mit Maschinengewehr.']}],
  raenge:['Einfache Uniform, keine Abzeichen.','Funker und Einheitszeichen.','Tarnuniform.','Tarnuniform und roter Wimpel.','Goldband am Helm und Standarte.']},
 panzerjaeger:{name:'Panzerjäger',bau:bauePanzerjaeger,zweige:[
  {name:'Kanone',wert:wert('Angriff',6,3),txt:['Leichtes, dünnes Rohr.','Längeres Rohr.','Langes Rohr mit Mündungsbremse.','Überlanges, schweres Rohr.']},
  {name:'Schild',wert:wert('Schutz',1,2),txt:['Kein Schild.','Niedriger Schild.','Hoher Schild mit Seitenflügeln.','Dicker Kasten mit Dach und Seitenwänden.']},
  {name:'Fahrgestell',wert:wert('Bewegung',2,1),txt:['Auf Rädern, von Hand geschoben.','Auf einem Lastwagen.','Auf leichten Ketten.','Auf langen, breiten Ketten mit Kampfraum.']}],
  raenge:['Einfarbig, keine Abzeichen.','Nummer und Einheitszeichen.','Tarnanstrich und erste Abschussringe am Rohr.','Wimpel und mehr Abschussringe.','Goldene Ringe, goldenes Zeichen und Standarte.']},
 artillerie:{name:'Artillerie',bau:baueArtillerie,zweige:[
  {name:'Geschütz',wert:wert('Angriff',4,3),txt:['Leichtes Feldgeschütz.','Längere Haubitze.','Schwere Haubitze mit Mündungsbremse.','Raketenwerfer mit zehn Rohren.']},
  {name:'Schild',wert:wert('Schutz',1,2),txt:['Kein Schild.','Niedriger Schild.','Hoher Schild mit Seitenflügeln.','Dicke Platten und lange Seitenwände.']},
  {name:'Fahrgestell',wert:wert('Bewegung',2,1),txt:['Auf Rädern, von Hand geschoben.','Auf einem Lastwagen.','Auf leichten Ketten.','Auf langen, breiten Ketten mit Kampfraum.']}],
  raenge:['Einfarbig, keine Abzeichen.','Nummer und Einheitszeichen.','Tarnanstrich.','Wimpel und mehr Abschussringe.','Goldene Teile, goldenes Zeichen und Standarte.']},
 aufklaerer:{name:'Aufklärer',bau:baueAufklaerer,zweige:[
  {name:'Bewaffnung',wert:wert('Angriff',2,2),txt:['Offenes Maschinengewehr.','Kleiner Turm mit leichter Kanone.','Größerer Turm mit längerem Rohr.','Großer Turm, langes Rohr mit Mündungsbremse.']},
  {name:'Panzerung',wert:wert('Schutz',2,2),txt:['Dünnes Blech.','Genietete Wanne mit Bugplatte.','Vorgesetzter Frontschild.','Hohe Wanne, Radschürzen und Turmschürze.']},
  {name:'Räder',wert:wert('Bewegung',6,1),txt:['Vier kleine Räder.','Vier große Räder und Ersatzrad.','Sechs Räder.','Acht Räder, lange Wanne.']}],
  raenge:['Einfarbig, keine Abzeichen.','Nummer und Einheitszeichen.','Tarnanstrich und erste Abschussringe.','Kommandant, Wimpel und mehr Abschussringe.','Goldenes Zeichen, goldene Ringe und Standarte.']},
 flak:{name:'Flak',bau:baueFlak,zweige:[
  {name:'Geschütz',wert:wert('Angriff',5,3),txt:['Ein dünnes Rohr.','Zwillingsrohr.','Langes Zwillingsrohr mit großen Trommeln.','Vierling.']},
  {name:'Schild',wert:wert('Schutz',1,2),txt:['Kein Schild.','Niedriger Schild.','Hoher Schild mit Seitenflügeln.','Dicke Platten und lange Seitenwände.']},
  {name:'Fahrgestell',wert:wert('Bewegung',2,1),txt:['Auf Rädern, von Hand geschoben.','Auf einem Lastwagen.','Auf leichten Ketten.','Auf langen, breiten Ketten.']}],
  raenge:['Einfarbig, keine Abzeichen.','Nummer und Einheitszeichen.','Tarnanstrich und erste Abschussringe.','Wimpel und mehr Abschussringe.','Goldene Ringe, goldenes Zeichen und Standarte.']},
 jaeger:{name:'Jagdflugzeug',luft:true,bau:baueJaeger,zweige:[
  {name:'Bordwaffen',wert:wert('Angriff',4,3),txt:['Zwei Maschinengewehre am Motor.','Dazu Maschinengewehre in den Flügeln.','Dazu zwei Bordkanonen.','Dazu Kanonengondeln unter den Flügeln.','Dazu vier Raketen.','Acht Raketen und schwere Kanonen am Bug.']},
  {name:'Panzerung',wert:wert('Schutz',2,2),txt:['Offener Sitz mit Windschutz.','Geschlossene Kanzel.','Platten um den Sitz.','Große Panzerkanzel und geschützter Motor.','Verstärkte Flügelkanten.','Doppelte Platten an Rumpf und Leitwerk.']},
  {name:'Motor',wert:wert('Bewegung',8,1),txt:['Doppeldecker mit festem Fahrwerk.','Eindecker mit verkleideten Rädern.','Lange Motorhaube, Räder einziehbar.','Großer Sternmotor mit vier Blättern.','Schlanker Reihenmotor mit Zusatztanks.','Zwei Düsen und Pfeilflügel.']}],
  raenge:['Einfarbig, keine Abzeichen.','Nummer und Einheitszeichen.','Tarnanstrich und erste Abschussmarken.','Rotes Rumpfband und mehr Abschussmarken.','Goldene Nabe, goldene Flügelspitzen und Marken.']},
 bomber:{name:'Bomber',luft:true,bau:baueBomber,zweige:[
  {name:'Bombenlast',wert:wert('Angriff',5,3),txt:['Zwei kleine Bomben.','Vier kleine Bomben.','Bombenschacht mit vier großen Bomben.','Dazu Bomben unter den Flügeln.','Dazu zwei große Raketen.','Eine Riesenbombe und volle Flügellast.']},
  {name:'Abwehr',wert:wert('Schutz',3,2),txt:['Nur ein Maschinengewehr im Bug.','Offener Schütze auf dem Rücken.','Drehkuppel auf dem Rücken.','Platten am Bug und mehr Bugwaffen.','Dazu Kuppel am Bauch und Heckschütze.','Zweite Rückenkuppel und Platten überall.']},
  {name:'Motoren',wert:wert('Bewegung',6,1),txt:['Zwei kleine Motoren, festes Fahrwerk.','Zwei stärkere Motoren, Räder einziehbar.','Zwei große Motoren und Doppelleitwerk.','Vier Motoren.','Vier Motoren mit Ladern und Zusatztanks.','Vier Motoren und zwei Düsen.']}],
  raenge:['Einfarbig, keine Abzeichen.','Nummer und Einheitszeichen.','Tarnanstrich und erste Einsatzmarken.','Rotes Rumpfband und mehr Einsatzmarken.','Goldene Naben, goldene Flügelspitzen und Marken.']}};


/* ---------- Fürs Spielfeld: Einzelteile je Material zusammenfassen, Gegner umfärben ---------- */
const FEINDLACK=[0,1,2,3,4].map(r=>{const m=LACK[r].clone();m.map=lack(r,GEGNER);return m});
const FEINDSTOFF=[0,1,2,3,4].map(r=>{const m=STOFF[r].clone();if(r<2)m.color.set(r?'#50575d':'#545b61');else{m.map=FEINDLACK[r].map.clone();m.map.repeat.set(2.4,2.4);m.map.offset.set(.4,.15);m.map.needsUpdate=true}return m});
const BLAU=new THREE.MeshStandardMaterial({color:'#36537f',side:THREE.DoubleSide});
const feindfarbe=new Map([...LACK.map((m,i)=>[m,FEINDLACK[i]]),...STOFF.map((m,i)=>[m,FEINDSTOFF[i]]),[ROT,BLAU]]);
const NIETE=new THREE.SphereGeometry(.03,5,3);
export function verschmelze(G,behalten=[],tausch=null){G.updateMatrixWorld(true);const knoten=[G,...behalten],topf=new Map(knoten.map(k=>[k,new Map()])),weg=[];
 G.traverse(o=>{if(!o.isMesh)return;weg.push(o);let k=o;while(!knoten.includes(k))k=k.parent;const rel=k.matrixWorld.clone().invert().multiply(o.matrixWorld);let mat=tausch?.get(o.material)||o.material;const t=topf.get(k);if(!t.has(mat))t.set(mat,[]);
  const rein=(g,m)=>{g=g.index?g.toNonIndexed():g.clone();if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));for(const n in g.attributes)if(!['position','normal','uv'].includes(n))g.deleteAttribute(n);g.clearGroups();g.morphAttributes={};t.get(mat).push(g.applyMatrix4(m))};
  if(o.isInstancedMesh){const g=o.geometry.type==='SphereGeometry'?NIETE:o.geometry,m=new THREE.Matrix4();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);rein(g,m.premultiply(rel))}}else rein(o.geometry,rel)});
 for(const o of weg){o.removeFromParent();o.geometry.dispose()}
 for(const[k,t]of topf)for(const[mat,l]of t){const m=new THREE.Mesh(mergeGeometries(l),mat);m.castShadow=!mat.transparent;m.receiveShadow=true;k.add(m);l.forEach(g=>g.dispose())}
 return G}
export function feldEinheit(art,stufen,feind,erf=1){const G=EINHEIT[art].bau(...stufen,erf),u=G.userData,f=u.fahne;
 if(f){const p=f.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*9)*.1*-p.getX(i)*2);f.geometry.computeVertexNormals()}
 return verschmelze(G,[u.turm,u.rohr,u.fahrwerk,...(u.propeller||[])].filter(Boolean),feind?feindfarbe:null)}
/* ---------- Schmutz: Schlamm unten, Staub und Flecken überall, feine Unebenheit ---------- */
const KORNIG=leinwand(512,(g,n)=>{g.fillStyle='#808080';g.fillRect(0,0,n,n);for(let i=0;i<26000;i++){const h=Math.floor(90+zz()*80);g.fillStyle=`rgba(${h},${h},${h},.5)`;g.fillRect(zz()*n,zz()*n,1+zz()*2,1+zz()*2)}});KORNIG.colorSpace=THREE.NoColorSpace;
function schmutz(m,st,rauh=false){if(rauh){m.bumpMap=KORNIG;m.bumpScale=.6;m.roughness=.9;m.metalness=.08}
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOrt;varying float vHoch;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvOrt=wp.xyz;vHoch=(modelMatrix*wp).y;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vOrt;varying float vHoch;
float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float rn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
 float fein=rn(vOrt*5.)*.6+rn(vOrt*13.)*.4,grob=rn(vOrt*1.3+3.);
 diffuseColor.rgb*=.78+.4*fein;
 float schlamm=smoothstep(1.45,.1,vHoch+(fein-.5)*1.1+(grob-.5)*.5)*${st.toFixed(2)};
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.1,.066)*(.75+.5*fein),schlamm);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.235,.17),smoothstep(.5,.85,grob)*.2*${st.toFixed(2)});`)};
 m.customProgramCacheKey=()=>'schmutz'+st;return m}
[...LACK,...FEINDLACK].forEach(m=>schmutz(m,.85,true));[...STOFF,...FEINDSTOFF].forEach(m=>schmutz(m,.4));[KETTE,GUMMI,STAHL].forEach(m=>schmutz(m,.8));[ROST,HOLZ,PLANE,SACK,LEDER,UNIFORM].forEach(m=>schmutz(m,.45));
/* ---------- Ausrüstungsstufen 4 und 5 als Anbauten, Aussehen nach Erfahrung (1-10) ---------- */
export const rangErf=e=>e>=10?4:e>=7?3:e>=4?2:e>=2?1:0;
const block=(e,L,x,y,z,a,b,c,rz=0,ry=0)=>{netz(e,kiste(a,b,c),L,x,y,z,0,ry,rz);bolzen(e,[[x+(a/2+.01)*Math.cos(rz),y+(a/2+.01)*Math.sin(rz),z]])};
function gitter(e,hl,z,unten,oben,n=5){for(const q of[1,-1]){for(let i=0;i<n;i++)netz(e,rohr(.022,.022,hl*2-.3,6),STAHL,0,unten+(oben-unten)*i/(n-1),q*z,0,0,Math.PI/2);for(let i=0;i<5;i++){const x=-hl+.35+i*(hl*2-.7)/4;netz(e,kiste(.05,oben-unten+.08,.035),STAHL,x,(unten+oben)/2,q*(z-.03));netz(e,kiste(.04,.04,.34),STAHL,x,oben-.1,q*(z-.17))}}}
function faesser(e,x,y,L){for(const q of[1,-1]){netz(e,rohr(.23,.23,.86,20),L,x,y,q*.52,Math.PI/2);for(const d of[-.3,0,.3])netz(e,rohr(.242,.242,.035,20),STAHL,x,y,q*.52+d,Math.PI/2);netz(e,kiste(.5,.05,.06),STAHL,x+.2,y-.22,q*.52)}}
function schnorchel(e,x,y,z,L){for(const q of[1,-1]){netz(e,rohr(.12,.14,1.15,16),L,x,y+.55,q*z);netz(e,rohr(.22,.22,.16,18),L,x,y+1.18,q*z);netz(e,rohr(.17,.22,.09,18),DUNKEL,x,y+1.05,q*z);netz(e,kiste(.5,.34,.4),L,x+.12,y+.1,q*z);for(let i=0;i<4;i++)netz(e,kiste(.03,.24,.3),DUNKEL,x+.22+i*.05,y+.17,q*z)}}
function dachmg(e,x,y,z,L){strebe(e,[x,y,z],[x,y+.24,z],.035,STAHL);netz(e,kiste(.42,.1,.09),DUNKEL,x+.08,y+.28,z);strebe(e,[x+.25,y+.28,z],[x+.85,y+.3,z],.024,STAHL);netz(e,kiste(.13,.16,.12),UNIFORM,x+.05,y+.25,z+.12);for(const q of[1,-1])netz(e,kiste(.03,.3,.22),L,x+.26,y+.3,z+q*.17,0,q*.25)}
function raketenkasten(e,x,y,z,L){netz(e,kiste(.95,.36,.36),L,x,y,z,0,0,.1);for(const a of[-.085,.085])for(const b of[-.085,.085]){netz(e,rohr(.07,.07,.03,14),DUNKEL,x+.485-a*.1,y+a+.05,z+b,0,0,-Math.PI/2+.1);netz(e,new THREE.ConeGeometry(.055,.16,12),ROST,x+.55-a*.1,y+a+.055,z+b,0,0,-Math.PI/2+.1)}}
function zwilling(R,ab){for(const m of[...R.children]){const c=m.clone();m.position.z-=ab;c.position.z+=ab;R.add(c)}}
function kettenExtras(G,L,p,m,hl,B,deck,hinten){if(m>3)faesser(G,-hl-.52,hinten,L);if(m>4)schnorchel(G,-hl+.32,deck-.05,B/2-.28,L);if(p>4)gitter(G,hl,B/2+.42,.55,1.3)}
const EXTRAS={
 panzer(G,L,k,p,m){const K=Math.min(3,k),M3=Math.min(3,m),s=[.86,.97,1.08,1.2][K],h=[.5,.56,.62,.7][K],hl=2.45+.13*M3+(M3===3?.17:0),B=2*(.86+[.36,.48,.58,.72][M3]),T=G.userData.turm,R=G.userData.rohr;
  if(k>3){R.scale.set(k>4?1.18:1.09,k>4?1.3:1.15,k>4?1.3:1.15);dachmg(T,.12*s,h,-.36*s,L)}if(k>4)for(const q of[1,-1]){raketenkasten(T,-.05,h+.2,q*.98*s,L);netz(T,kiste(.3,.08,.4),STAHL,-.05,h-.02,q*.85*s)}
  if(p>3){for(const t of[.5,.8])for(let i=0;i<6;i++)block(G,L,hl+.1-1.22*t+.05,1.0+.57*t+.09,-.95+i*.38,.13,.3,.33,-.44+Math.PI/2);for(const q of[1,-1])for(let i=0;i<3;i++)block(T,L,.72*s-i*.14,.06+h*.45,q*(.62*s+i*.13),.12,.3,.26,0,q*-.75)}
  kettenExtras(G,L,p,m,hl,B,1.6,1.0)},
 geschuetz(G,L,k,p,m,art){const T=G.userData.turm,R=G.userData.rohr,M3=Math.min(3,m);
  if(k>3){if(art==='flak'){R.scale.setScalar(k>4?1.22:1.12);strebe(T,[-.7,-.1,.62],[-.7,.75,.62],.04,STAHL);const g=netz(T,new THREE.SphereGeometry(k>4?.46:.34,20,8,0,6.284,0,.95),STAHL,-.7,1.05,.62);g.material=NETZSCHALE;g.rotation.z=2.2;netz(T,rohr(.02,.02,.4,8),DUNKEL,-.55,.98,.62,0,0,1.1);if(k>4)for(const q of[1,-1])raketenkasten(T,-.1,.62,q*.8,L)}
   else if(art==='pak'){R.scale.set(k>4?1.12:1.07,1.12,1.12);strebe(T,[-.55,-.1,-.5],[-.55,.62,-.5],.03,STAHL);for(const q of[1,-1])strebe(T,[-.55,.5,-.5],[-.5,.85,-.5+q*.09],.03,UNIFORM);if(k>4)zwilling(R,.21)}
   else{for(let r=2;r<(k>4?4:3);r++)for(let i=0;i<5;i++){const y=r*.27,z=(i-2)*.27;netz(R,rohr(.12,.12,2.1,18),L,0,y,z,0,0,-Math.PI/2);netz(R,rohr(.1,.1,.02,18),DUNKEL,1.05,y,z,0,0,-Math.PI/2);netz(R,new THREE.ConeGeometry(.085,.26,14),jetztRang===4?GOLD:ROT,1.17,y,z,0,0,-Math.PI/2)}for(const x of[-.7,.7])netz(R,kiste(.07,k>4?.6:.32,1.47),STAHL,x,k>4?.72:.58,0);if(k>4)R.scale.set(1.12,1.05,1.05)}}
  if(p>3)for(const y of[-.32,.02])for(const z of[-.98,-.66,-.36,.36,.66,.98])block(T,L,.53-y*.16,y,z,.13,.28,.27,.12);
  if(p>4){for(const q of[1,-1]){netz(T,kiste(.07,.95,.62),L,.86,-.08,q*.72,0,q*-.12,.14);strebe(T,[.45,-.1,q*.72],[.84,-.1,q*.72],.035,STAHL);bolzen(T,[[.9,.2,q*.6],[.9,.2,q*.85],[.97,-.35,q*.6],[.97,-.35,q*.85]])}}
  if(m>1){const hl=M3===3?2.75:2.25;kettenExtras(G,L,p,m,hl,2*(.72+(M3===3?.62:.46)),M3===3?1.3:1.2,.95)}else if(p>4&&m===0)sandsaecke(G,.2,0,2.35,-1.3,-.15,3),sandsaecke(G,.2,0,2.35,.15,1.3,3)},
 infanterie(G,L,k,p,m){const dz=m?0:-1.35,S={rang:jetztRang,schutz:Math.min(p,3),gr:1.3};
  const moerser=(x,z)=>{netz(G,rohr(.34,.36,.06,20),STAHL,x-.12,.04,z);strebe(G,[x-.12,.06,z],[x+.42,1.12,z],.085,DUNKEL);for(const q of[1,-1])strebe(G,[x+.3,.85,z],[x+.62,.03,z+q*.3],.022,STAHL);const O=new THREE.Object3D();O.position.set(x-.12,.06,z);O.rotation.z=1.1;G.add(O);G.userData.muend.push({obj:O,x:1.2});for(let i=0;i<3;i++)netz(G,rohr(.05,.05,.3,10),UNIFORM,x-.5,.17,z-.25+i*.13)};
  if(k>3){moerser(-.55,3.35+dz);soldat(G,-1.35,0,3.3+dz,{...S,kniet:true})}if(k>4){moerser(.7,3.35+dz);kisten(G,.05,0,3.75+dz)}
  if(p>3)for(const z of[-.35,1.4,3.0]){const x=3.5-Math.abs(z-1.4)*.25,g=new THREE.Group();g.position.set(x,.42,z+dz);g.rotation.y=z;G.add(g);for(const v of[[1,1,0],[-1,1,.4],[0,.9,-1]]){const d=new THREE.Vector3(...v).normalize().multiplyScalar(.62);strebe(g,d.clone().negate().toArray(),d.toArray(),.055,ROST)}}
  if(p>4)for(const a of[-.62,0,.62]){const x=.9+Math.cos(a)*2.05,z=1.4+dz+Math.sin(a)*2.05,g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=-a;G.add(g);netz(g,kiste(.34,.95,1.1),BETON,0,.47,0);netz(g,kiste(.42,.16,1.2),BETON,0,1.12,0);netz(g,kiste(.36,.14,.6),DUNKEL,0,.98,0)}
  const krad=(x,z)=>{const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(1.15);G.add(g);for(const q of[-.72,.72]){netz(g,rohr(.34,.34,.12,22),GUMMI,q,.34,0,Math.PI/2);netz(g,rohr(.2,.2,.13,16),STAHL,q,.34,0,Math.PI/2)}netz(g,rohr(.3,.3,.12,22),GUMMI,-.25,.3,-.82,Math.PI/2);strebe(g,[-.72,.34,0],[.2,.62,0],.05,STAHL);strebe(g,[.72,.34,0],[.45,.95,0],.035,STAHL);netz(g,kiste(.5,.22,.24),L,.12,.78,0);netz(g,kiste(.34,.26,.26),DUNKEL,.05,.46,0);netz(g,kiste(.36,.07,.24),LEDER,-.35,.82,0);strebe(g,[.42,.98,-.32],[.42,.98,.32],.022,DUNKEL);netz(g,kegelstumpf([[.75,.12],[.45,.27],[-.6,.27],[-.6,-.27],[.45,-.27],[.75,-.12]],[[.55,.14],[.35,.24],[-.6,.24],[-.6,-.24],[.35,-.24],[.55,-.14]],.3,.72),L,0,0,-.55);strebe(g,[.25,.74,-.55],[.85,.8,-.55],.025,STAHL);soldat(g,-.42,-.02,0,{rang:jetztRang,schutz:Math.min(p,2),kniet:true});soldat(g,-.25,.02,-.55,{rang:jetztRang,schutz:Math.min(p,2),kniet:true})};
  if(m>3)krad(1.5,-3.25);if(m>4)krad(-1.1,-3.45)},
 aufklaerer(G,L,k,p,m){const K=Math.min(3,k),M3=Math.min(3,m),hl=[1.75,2,2.4,2.8][M3],r=[.4,.5,.48,.5][M3],b=.62+.03*M3,y1=r+.52,y2=y1+.56,T=G.userData.turm,R=G.userData.rohr;
  if(k>3){R.scale.set(1.1,1.12,1.12);dachmg(T,.2,.55,-.3,L)}if(k>4){zwilling(R,.13);for(const q of[1,-1])raketenkasten(T,-.1,.62,q*.82,L)}
  if(p>3){for(const y of[-.02,-.3])for(let i=0;i<4;i++)block(G,L,hl+.5+(-.1-y)*.25,y1+y,-.48+i*.32,.12,.24,.28,.25);for(const q of[1,-1])for(let i=0;i<4;i++)netz(G,kiste(.34,.3,.1),L,-.75+i*.42,y1+.3,q*(b+.06),q*-.3)}
  if(p>4)gitter(G,hl-.1,b+.3+.52,r*2-.3,r*2+.5,4);
  if(m>3){faesser(G,-hl-.32,y1+.35,L);for(const q of[1,-1])netz(G,rohr(.36,.36,.16,24),GUMMI,.05,y1+.12,q*(b+.24),Math.PI/2)}if(m>4)schnorchel(G,-hl+.35,y2-.25,b*.62,L)}};
const NETZSCHALE=STAHL.clone();NETZSCHALE.side=THREE.DoubleSide;schmutz(NETZSCHALE,.8);
const BETON=M('#7d7a70',1,0);schmutz(BETON,.6);
const MEHR={flak:[['Stärkerer Vierling mit Funkmessgerät.','Großes Funkmessgerät und zwei Raketenkästen.'],['Zusatzblöcke auf dem Schild.','Vorgesetzte zweite Panzerwand.'],['Zusatztanks am Heck.','Dazu große Luftfilter mit Ansaugrohren.']],
panzer:[['Verlängertes Rohr und Maschinengewehr auf dem Turm.','Riesenrohr und zwei Raketenkästen am Turm.'],['Zusatzblöcke auf Bug und Turm.','Dazu Gitterpanzer an beiden Seiten.'],['Zusatztanks am Heck.','Dazu große Luftfilter mit Ansaugrohren.']],
 infanterie:[['Neunter Mann mit Granatwerfer.','Zwei Granatwerfer mit Munitionskisten.'],['Panzersperren vor der Stellung.','Betonmauern mit Schießscharten.'],['Dazu ein Beiwagenkrad.','Dazu ein zweites Beiwagenkrad.']],
 panzerjaeger:[['Verstärktes Rohr und Scherenfernrohr.','Zwillingskanone.'],['Zusatzblöcke auf dem Schild.','Vorgesetzte zweite Panzerwand.'],['Zusatztanks am Heck.','Dazu große Luftfilter mit Ansaugrohren.']],
 artillerie:[['Raketenwerfer mit fünfzehn Rohren.','Raketenwerfer mit zwanzig Rohren.'],['Zusatzblöcke auf dem Schild.','Vorgesetzte zweite Panzerwand.'],['Zusatztanks am Heck.','Dazu große Luftfilter mit Ansaugrohren.']],
 aufklaerer:[['Verstärktes Rohr und Maschinengewehr auf dem Turm.','Zwillingsrohr und zwei Raketenkästen.'],['Zusatzblöcke an Bug und Seiten.','Dazu Gitterpanzer an beiden Seiten.'],['Zusatztanks und Ersatzräder.','Dazu große Luftfilter mit Ansaugrohren.']]};
for(const[art,e]of Object.entries(EINHEIT)){const alt=e.bau;if(e.luft){e.bau=(k,p,m,erf=1)=>{jetztRang=rangErf(erf);return alt(k,p,m)};continue}e.zweige.forEach((z,i)=>z.txt.push(...MEHR[art][i]));e.bau=(k,p,m,erf=1)=>{jetztRang=rangErf(erf);const c=x=>Math.min(3,x),G=alt(c(k),c(p),c(m)),L=LACK[jetztRang];
  const gs={panzerjaeger:'pak',artillerie:'art',flak:'flak'}[art];if(gs)EXTRAS.geschuetz(G,L,k,p,m,gs);else EXTRAS[art](G,L,k,p,m);return G}}

export{strebe,kistenUV,zz,leinwand,fleck,netz,M,rohr,HOLZ,STAHL,ROST};
