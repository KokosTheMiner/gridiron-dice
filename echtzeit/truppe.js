/* Alle Einheiten außer den Panzern, im selben Stil. Vorne ist +x. Ausbau: k Waffe, p Schutz, m Fahrwerk, je 0 bis 5. */
import * as THREE from 'three';
import {saatSetzen,zz} from './einheiten.js';
import {V,LACK,STAHL,GUMMI,DUNKEL,ROST,ROT,PLANE,GLAS,LICHT,MESSING,TEAM,stoff,setz,q,form,dreh,rund,stab,niete,kacheln,fassen,raupe,kanone,mg,antenne,wimpel,wanne,schuerzen,turmform,gitter,lampe,haken,nebel,streifen,korb,werkzeug,auspuff,luke} from './panzer.js';
const UNI=LACK.map(l=>{const m=l.map.clone();m.repeat.set(3.2,3.2);m.needsUpdate=true;return stoff('#e4e0d0',.96,0,{map:m})});
const HAUT=stoff('#a97f62',.8,0),HOLZ=stoff('#76603f',.9,0),WARN=stoff('#c99a2b',.7,.2),GRAU=stoff('#5e625c',.7,.4),BLINK=new THREE.MeshStandardMaterial({color:'#ffb347',emissive:'#ff8a1c',emissiveIntensity:1.5});
const anfang=f=>{saatSetzen(23);return{G:new THREE.Group(),L:LACK[f?1:0],TF:TEAM[f?1:0],U:UNI[f?1:0]}};
const seiten=[1,-1];
/* gerade Kachelwand außen an der Seite s */
const wand=(e,L,x0,x1,y0,y1,z,s,nx,ny,d=.09)=>{const l=[[x0,y0,s*z],[x1,y0,s*z],[x1,y1,s*z],[x0,y1,s*z]];s>0?kacheln(e,L,...l,nx,ny,d,.04,.022):kacheln(e,L,l[1],l[0],l[3],l[2],nx,ny,d,.04,.022)};
function rad(G,L,x,y,z,s,r,b){dreh(G,GUMMI,[[-b/2,r*.6],[-b/2,r*.88],[-b*.36,r*.97],[b*.36,r*.97],[b/2,r*.88],[b/2,r*.6]],x,y,z,24,-s*Math.PI/2);
 for(let i=0;i<18;i++)for(const k of seiten){const a=(i+(k>0?.5:0))*.349;setz(G,new THREE.BoxGeometry(.07,r*.2,b*.46),GUMMI,x+Math.cos(a)*r*.975,y+Math.sin(a)*r*.975,z+k*b*.25,0,0,a)}
 dreh(G,L,[[b/2-.05,r*.67],[b/2+.01,r*.62],[b/2-.12,r*.5],[b/2-.1,r*.28],[b/2,r*.22],[b/2,.001]],x,y,z,20,-s*Math.PI/2);for(let i=0;i<6;i++){const a=i*1.047;setz(G,new THREE.SphereGeometry(.028,6,4),STAHL,x+Math.cos(a)*r*.38,y+Math.sin(a)*r*.38,z+s*(b/2-.1))}}
/* Stangenpanzerung */
function kaefig(G,x0,x1,z,y0,y1,s){for(let i=0;i<6;i++)stab(G,STAHL,[x0,y0+(y1-y0)*i/5,s*z],[x1,y0+(y1-y0)*i/5,s*z],.022,6);const n=Math.max(3,Math.round((x1-x0)/.8));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;q(G,STAHL,.05,y1-y0+.08,.04,x,(y0+y1)/2,s*(z-.03));stab(G,STAHL,[x,y1-.1,s*(z-.03)],[x,y1-.16,s*(z-.35)],.022,6)}}

/* ---------- Radpanzer: Aufklärer und Mannschaftswagen ---------- */
function radpanzer(G,L,p,m){const hl=[1.95,2.1,2.45,2.55,2.95,3.05][m],r=[.45,.54,.49,.54,.49,.54][m],n=[2,2,3,3,4,4][m],ym=r*2+.1,yd=ym+.56+(p>2?.06:0),b=1.24,xg=hl-1.05;
 wanne(G,L,{hl,w:.72,b,y0:.4,ym,yd,xg,schraeg:.3});for(let i=0;i<n;i++){const x=hl-.62-(2*hl-1.24)*i/(n-1);for(const s of seiten){rad(G,L,x,r+.02,s*1.0,s,r,.36);stab(G,STAHL,[x,r,0],[x,r,s*.86],.07);stab(G,STAHL,[x-.12,ym-.1,s*.76],[x,r+.05,s*.8],.05)}}
 for(const s of seiten){lampe(G,L,hl-.28,ym+.3,s*.86,.085);q(G,GLAS,.05,.16,.4,xg+.2,yd-.06,s*.32,0,0,.95);q(G,L,.6,.045,.5,xg+.28,yd-.02,s*.33,0,0,-.5);q(G,L,.5,.4,.05,-.1,ym+.32,s*(b-.12),s*-.52);stab(G,STAHL,[-.25,ym+.42,s*(b-.05)],[.05,ym+.42,s*(b-.05)],.016,6);
  q(G,L,.7,.26,.26,-hl+.75,yd-.02,s*.98);werkzeug(G,-.6,yd+.02,s*.66);stab(G,ROST,[-hl+1.3,yd-.12,s*1.1],[-hl+.1,yd-.06,s*1.06],.07);stab(G,ROST,[-hl+.1,yd-.06,s*1.06],[-hl-.12,yd+.06,s*1.06],.055)}
 haken(G,hl+.02,ym-.16,.5);q(G,STAHL,.12,.16,1.3,hl-.02,ym-.02,0);gitter(G,L,-hl+.8,yd,.8,1.2);luke(G,L,xg-.32,yd-.03,-.42,.22);
 if(m%2)rad(G,L,-hl-.12,ym+.18,0,1,.42,.26);else q(G,L,.3,.4,.9,-hl-.12,ym+.24,0);if(m>2)for(const s of seiten)rund(G,PLANE,.13,.13,.9,-hl+.75,yd+.18,s*.98,14,0,0,Math.PI/2);
 if(p>0)kacheln(G,L,[hl-.02,ym+.12,.7],[hl-.02,ym+.12,-.7],[xg+.5,yd-.24,-.62],[xg+.5,yd-.24,.62],p>2?4:2,p>2?2:1,p>2?.09:.05,.045,.02);
 for(const s of seiten){if(p>1)wand(G,L,-hl+.35,hl-.75,ym-.06,ym+.24,b-.02,s,Math.round(hl*2),1,p>3?.13:.07);if(p>3)wand(G,L,-hl+.35,xg-.2,ym+.28,ym+.52,b-.12,s,Math.round(hl*2)-1,1,.1);if(p>4)kaefig(G,-hl+.1,hl-.5,b+.42,ym-.42,ym+.42,s)}
 return{hl,yd,ym,xg,b}}
export function aufklaerer([k,p,m],feind){const{G,L,TF,U}=anfang(feind),{hl,yd,ym}=radpanzer(G,L,p,m),T=new THREE.Group();T.position.set(-.15,yd,0);G.add(T);let R;
 for(const s of seiten)streifen(G,TF,-.75,ym+.36,1.13,s,.7,.52);
 if(!k){rund(T,STAHL,.46,.5,.08,0,.03,0,28);rund(T,DUNKEL,.38,.38,.03,0,.07,0,24);mann(T,{x:-.12,y:-1.0,U,p:Math.max(1,p),waffe:'',oben:true});R=new THREE.Group();R.position.set(.2,.18,0);T.add(R);mg(R,L,0,0,0);R.userData={x:.2,ende:1.4,hoch:.36}}
 else{const g=[0,.52,.6,.68,.72,.78][k],h=[0,.42,.46,.52,.56,.6][k],z=l=>l.map(([a,c])=>[a*g,c*g]);rund(T,STAHL,g*.95,g,.08,0,.02,0,30);turmform(T,L,[z([[1.2,.5],[.6,.95],[-.8,.95],[-1.25,.6]]),z([[1.35,.55],[.65,1.08],[-.9,1.08],[-1.45,.7]]),z([[.7,.42],[.35,.75],[-.75,.78],[-1.2,.5]])],[.05,h*.42,h],.04);
  q(T,L,.36,h*.6,.44*g+.14,1.2*g,h*.5,0,0,0,0,.05);R=kanone(T,L,1.25*g,h*.5,0,[0,.38,.47,.58,.62,.68][k],[0,.3,.36,.46,.52,.58][k]);luke(T,L,-.35*g,h,.32*g,.2);q(T,L,.2,.2,.22,.25*g,h+.08,-.34*g);q(T,GLAS,.03,.1,.14,.25*g+.11,h+.09,-.34*g);nebel(T,L,.45*g,h*.5,1.05*g,1,2);nebel(T,L,.45*g,h*.5,1.05*g,-1,2);
  if(k>2)korb(T,-1.25*g,.14,.5*g,.32,.3);if(p>2)kacheln(T,L,[1.3*g,h*.45,.52*g],[1.3*g,h*.45,-.52*g],[.8*g,h*.9,-.4*g],[.8*g,h*.9,.4*g],2,1,.07,.3,.02);
  for(const s of k>4?seiten:k>3?[1]:[]){q(T,L,.95,.32,.36,-.1,h*.75,s*(1.05*g+.24),0,0,.08);q(T,L,.3,.12,.3,-.1,h*.5,s*(1.05*g+.02));for(const c of seiten){dreh(T,DUNKEL,[[.38,.12],[.42,.12],[.42,.09],[.36,.001]],-.02,h*.78,s*(1.05*g+.24)+c*.09,14);dreh(T,ROT,[[.36,.07],[.44,.05],[.5,.001]],-.02,h*.78,s*(1.05*g+.24)+c*.09,12)}}}
 antenne(G,-hl+.45,yd,-.6,1.7);antenne(G,-hl+.4,yd,.6,1.3);wimpel(G,TF,-hl+.35,yd+1.6,-.6,.6);
 fassen(G,[T,R]);G.userData={turm:T,rohre:[R]};return G}

/* ---------- Lastwagen ---------- */
function lkw(G,L,TF){for(const s of seiten){q(G,GRAU,5.1,.2,.14,-.25,.78,s*.42);for(const x of[1.62,-1.0,-2.12]){rad(G,L,x,.52,s*.98,s,.5,.38);stab(G,STAHL,[x,.52,0],[x,.52,s*.8],.07)}
  rund(G,GRAU,.24,.24,.8,.3,.72,s*.92,20,0,0,Math.PI/2);for(const x of[.05,.55])rund(G,STAHL,.25,.25,.04,x,.72,s*.92,20,0,0,Math.PI/2);q(G,GUMMI,.04,.42,.42,-2.78,.66,s*.98);
  /* Kotflügel */form(G,L,[[2.3,.98,s*.78],[2.3,.98,s*1.2],[2.05,1.2,s*.78],[2.05,1.2,s*1.2],[1.15,1.2,s*.78],[1.15,1.2,s*1.2],[.95,.95,s*.78],[.95,.95,s*1.2]],.03)}
 q(G,GRAU,.2,.3,2.2,2.5,.82,0,0,0,0,.04);haken(G,2.62,.84,.55);
 form(G,L,[[2.42,.95,1.0],[2.42,.95,-1.0],[2.42,1.52,1.02],[2.42,1.52,-1.02],[2.12,2.3,.9],[2.12,2.3,-.9],[.95,2.36,.9],[.95,2.36,-.9],[.82,1.52,1.04],[.82,1.52,-1.04],[.82,.95,1.0],[.82,.95,-1.0]],.05);
 for(const s of seiten){q(G,GLAS,.04,.56,.78,2.29,1.88,s*.44,0,0,.366);q(G,GLAS,.66,.44,.03,1.55,1.86,s*.975,s*-.14);q(G,L,.86,.03,.03,1.55,1.6,s*1.04);streifen(G,TF,1.55,1.36,1.05,s,.8,0);lampe(G,L,2.42,1.2,s*.8,.11);stab(G,STAHL,[2.2,1.95,s*.95],[2.36,2.0,s*1.28],.018,6);q(G,DUNKEL,.05,.34,.18,2.36,1.92,s*1.3)}
 for(let i=0;i<5;i++)q(G,DUNKEL,.04,.05,.9,2.45,1.06+i*.085,0,0,0,0,.008);q(G,L,.8,.08,1.1,1.5,2.37,0);rund(G,ROST,.075,.075,1.5,.7,1.75,.92,12);rund(G,STAHL,.13,.13,.8,.7,1.6,.92,14);rund(G,GRAU,.17,.17,.45,.68,1.5,-.9,16);rund(G,L,.21,.21,.14,.68,1.8,-.9,16)}
function pritsche(G,L){q(G,L,3.2,.12,2.3,-1.15,1.08,0);for(const s of seiten){for(let j=0;j<3;j++)q(G,HOLZ,3.12,.17,.05,-1.15,1.25+j*.2,s*1.12);for(let i=0;i<5;i++)q(G,L,.07,.66,.06,-2.65+i*.75,1.42,s*1.16)}for(let j=0;j<3;j++)q(G,HOLZ,.05,.17,2.2,-2.72,1.25+j*.2,0);q(G,L,.08,.85,2.3,.42,1.52,0)}
function kiste(e,x,y,z,a,b,c,w=0,mat=HOLZ){const g=new THREE.Group();g.position.set(x,y+b/2,z);g.rotation.y=w;e.add(g);q(g,mat,a,b,c,0,0,0,0,0,0,.025);for(const s of seiten){q(g,mat,.09,b+.03,c+.03,s*a*.36,0,0,0,0,0,.012);stab(g,STAHL,[-.08,b*.1,s*(c/2+.03)],[.08,b*.1,s*(c/2+.03)],.016,6)}}
export function laster(_,feind){const{G,L,TF}=anfang(feind);lkw(G,L,TF);pritsche(G,L);const K=new THREE.Group();G.add(K);kiste(K,-.25,1.15,.5,.85,.6,.8);kiste(K,-.25,1.15,-.5,.85,.55,.8,.05,L);kiste(K,-1.25,1.15,.42,.95,.7,.9,.06,L);kiste(K,-1.2,1.15,-.55,.9,.62,.75);kiste(K,-.7,1.76,.1,.95,.5,.85,.3);
 for(const s of seiten){rund(K,s>0?ROST:GRAU,.28,.28,.82,-2.2,1.56,s*.5,20);for(const y of[1.3,1.56,1.82])rund(K,STAHL,.29,.29,.03,-2.2,y,s*.5,20)}
 antenne(G,.95,2.36,-.7,1.1);wimpel(G,TF,.9,3.35,-.7,.55);fassen(G,[K]);G.userData={rohre:[],ladung:K};return G}
export function maschinist(_,feind){const{G,L,TF}=anfang(feind);lkw(G,L,TF);q(G,L,3.2,.12,2.3,-1.15,1.08,0);
 /* Werkstattkoffer mit offenen Fächern */form(G,L,[[.45,1.14,1.1],[.45,1.14,-1.1],[.45,2.1,1.1],[.45,2.1,-1.1],[.3,2.35,.95],[.3,2.35,-.95],[-1.0,2.35,.95],[-1.0,2.35,-.95],[-1.05,2.1,1.1],[-1.05,2.1,-1.1],[-1.05,1.14,1.1],[-1.05,1.14,-1.1]],.04);
 for(const s of seiten){for(const x of[-.05,-.68]){q(G,GRAU,.54,.6,.04,x,1.62,s*1.11);stab(G,STAHL,[x-.1,1.45,s*1.15],[x+.1,1.45,s*1.15],.016,6)}for(let i=0;i<9;i++)q(G,i%2?DUNKEL:WARN,.36,.13,.04,-2.5+i*.355,1.1,s*1.17,0,0,0,.008);q(G,L,1.4,.42,.44,-1.9,1.38,s*.88);for(const x of[-2.25,-1.6])q(G,STAHL,.07,.1,.03,x,1.45,s*1.115)}
 /* Schweißflaschen, Schlauchrolle, Ersatzkette */for(const[z,f]of[[.25,ROST],[-.05,GRAU]]){dreh(G,f,[[0,.14],[.8,.14],[.92,.07],[.98,.05]],-1.22,1.15,z,16,0,Math.PI/2)}setz(G,new THREE.TorusGeometry(.22,.06,8,20),DUNKEL,-1.2,1.75,-.5,0,Math.PI/2);
 for(let i=0;i<7;i++)q(G,STAHL,.17,.07,.42,-.95+i*.19,2.4,.5);kiste(G,-.3,2.36,-.45,.8,.3,.6);
 /* Kran */rund(G,STAHL,.3,.36,.18,-1.95,1.22,0,24);rund(G,WARN,.17,.22,1.35,-1.95,1.9,0,20);q(G,GRAU,.42,.36,.42,-1.95,2.6,0);form(G,WARN,[[-1.75,2.5,.13],[-1.75,2.5,-.13],[-1.75,2.8,.13],[-1.75,2.8,-.13],[-3.75,3.72,.08],[-3.75,3.72,-.08],[-3.75,3.88,.08],[-3.75,3.88,-.08]],.02);dreh(G,STAHL,[[0,.055],[1.15,.055]],-2.12,1.95,0,12,0,2.45);dreh(G,GRAU,[[0,.09],[.6,.09]],-2.12,1.95,0,14,0,2.45);
 stab(G,DUNKEL,[-3.7,3.75,0],[-3.7,2.5,0],.022,6);rund(G,WARN,.12,.12,.16,-3.7,2.45,0,14,Math.PI/2);setz(G,new THREE.TorusGeometry(.12,.035,8,14,4.4),STAHL,-3.7,2.22,0);
 for(const s of seiten){rund(G,DUNKEL,.12,.13,.07,1.1,2.4,s*.65,16);rund(G,BLINK,.09,.1,.2,1.1,2.53,s*.65,16)}lampe(G,L,.35,2.5,.75,.1);antenne(G,.95,2.36,0,1.2);fassen(G,[]);G.userData={rohre:[]};return G}

/* ---------- Geschütze: Panzerjäger und Artillerie ---------- */
function geschuetz(art,[k,p,m],feind){const{G,L,TF,U}=anfang(feind),T=new THREE.Group(),pak=art==='pak',rak=!pak&&k>2;G.add(T);let xh=2.4;
 if(m===0){T.position.set(.15,.86,0);for(const s of seiten){rad(G,L,.1,.55,s*1.0,s,.54,.28);form(G,L,[[.1,.5,s*.25],[.1,.5,s*.42],[.1,.72,s*.25],[.1,.72,s*.42],[-2.6,.1,s*1.0],[-2.6,.1,s*1.14],[-2.6,.26,s*1.0],[-2.6,.26,s*1.14]],.02);q(G,STAHL,.09,.5,.42,-2.62,.18,s*1.07,0,0,.25);stab(G,STAHL,[-2.1,.32,s*.92],[-2.35,.62,s*.98],.025,6)}stab(G,STAHL,[.1,.55,-.9],[.1,.55,.9],.09);q(G,L,.8,.24,.8,.05,.62,0);
  mann(G,{x:-1.1,z:.62,U,p,kniet:true,waffe:''});mann(G,{x:-1.55,z:-.55,U,p,kniet:true,waffe:'',w:.25});mann(G,{x:-2.15,z:.15,U,p,waffe:'granate'});kiste(G,-1.75,0,-1.35,.75,.32,.42,.3);kiste(G,-1.7,.33,-1.35,.7,.3,.4,.1,L);for(let i=0;i<4;i++)dreh(G,MESSING,[[0,.06],[.4,.06],[.42,.05],[.62,.01]],-1.2+i*.02,.07,-1.55-i*.13,10);streifen(T,TF,.4,.02,.42,1,.6,0);streifen(T,TF,.4,.02,.42,-1,.6,0)}
 else if(m===1){lkw(G,L,TF);const po=pak?.78:0;T.position.set(-1.25,1.15+po,0);if(po){q(G,L,1.5,po,1.3,-1.25,1.14+po/2,0,0,0,0,.05);for(const s of seiten)for(const x of[-1.6,-.9])q(G,GRAU,.55,.5,.04,x,1.5,s*.66);q(G,L,1.9,.08,2.1,-1.5,1.12+po,0)}q(G,L,3.2,.14,2.3,-1.15,1.08,0);for(const s of seiten){q(G,L,1.0,.36,.3,-.1,1.34,s*.96);stab(G,STAHL,[-2.6,1.05,s*1.0],[-2.75,.12,s*1.45],.06);rund(G,STAHL,.2,.2,.05,-2.75,.09,s*1.45,16)}if(p<3)mann(G,{x:-2.15,y:1.15+po,z:.55,U,p,kniet:true,waffe:''})}
 else{const lang=m>2,hl=lang?2.8:2.35,b=lang?1.6:1.32,yd=lang?1.55:1.38,zk=lang?1.3:1.08;xh=hl;for(const s of seiten){lang?raupe(G,L,0,zk,s,hl,.56,.35,7,.84,.3):raupe(G,L,0,zk,s,hl,.44,.34,5,.8,.27);lampe(G,L,hl-.32,yd-.1,s*(b-.35),.09);q(G,L,.8,.24,.32,-hl+.85,yd+.06,s*(b-.3));werkzeug(G,.55,yd+.02,s*(b-.2));streifen(G,TF,-hl+.75,yd-.14,b-.03,s,.8,.35);if(lang&&p<5)schuerzen(G,L,hl,b-.03,5,.74,1.22,.06)}
  wanne(G,L,{hl,w:zk-.3,b,y0:.42,ym:lang?1.18:1.06,yd,xg:hl-.75,schraeg:.12});haken(G,hl+.02,.86,.6);gitter(G,L,-hl+.75,yd,.8,1.5);q(G,L,.4,.06,.5,hl-.95,yd+.02,.55);q(G,GLAS,.06,.09,.26,hl-.72,yd+.05,.55);auspuff(G,-hl-.1,yd-.2,b-.45,.8);
  if(m>3)for(const s of seiten){rund(G,ROST,.26,.26,1.0,-hl-.26,yd+.18,s*.58,20,Math.PI/2);for(const e of[.2,.95])rund(G,STAHL,.27,.27,.04,-hl-.26,yd+.18,s*e,20,Math.PI/2)}if(m>4)for(const s of seiten){auspuff(G,-hl+.2,yd+.35,s*(b-.16),1.1);q(G,L,.6,.4,.5,-hl+.75,yd+.35,s*(b-.32));for(let i=0;i<4;i++)q(G,DUNKEL,.05,.28,.03,-hl+.55+i*.13,yd+.36,s*(b-.06),0,0,.2,.008)}
  if(p>2)kacheln(G,L,[hl-.06,yd-.26,b-.2],[hl-.06,yd-.26,-b+.2],[hl-.62,yd-.02,-b+.25],[hl-.62,yd-.02,b-.25],6,1,.08,.04,.02);if(p>4)for(const s of seiten)wand(G,L,-hl+.2,hl-.3,.72,1.22,b-.02,s,8,2,.11);T.position.set(lang?-.1:-.15,yd+.02,0)}
 /* Lafette */rund(T,STAHL,.52,.58,.14,0,.05,0,28);let R;const hoch=rak?1.0:.62;for(const s of seiten)form(T,L,[[-.35,.1,s*.3],[-.35,.1,s*.42],[.4,.1,s*.3],[.4,.1,s*.42],[.2,hoch+.12,s*.3],[.2,hoch+.12,s*.42],[-.12,hoch+.12,s*.3],[-.12,hoch+.12,s*.42]],.025);
 if(rak){R=new THREE.Group();R.position.set(0,hoch,0);R.rotation.z=.42;T.add(R);const rei=[0,0,0,2,3,4][k],a=.31,h=rei*a+.12,la=[0,0,0,2.3,2.5,2.7][k];q(R,L,la,h,5*a+.12,0,h/2-.05,0,0,0,0,.04);for(const x of[-.42,.1,.42])q(R,STAHL,.07,h+.07,5*a+.19,x*la,h/2-.05,0,0,0,0,.02);
  for(let i=0;i<rei;i++)for(let j=0;j<5;j++){const y=.17+i*a-.05,z=(j-2)*a;dreh(R,DUNKEL,[[la/2-.02,.135],[la/2+.05,.135],[la/2+.05,.11],[la/2-.04,.001]],0,y,z,14);dreh(R,ROT,[[la/2-.02,.085],[la/2+.06,.065],[la/2+.13,.001]],0,y,z,10);dreh(R,DUNKEL,[[-la/2-.03,.001],[-la/2-.03,.1]],0,y,z,10)}
  R.userData={x:0,ende:la/2+.2,hoch:h/2};for(const s of seiten)stab(T,STAHL,[.15,.15,s*.55],[.55,hoch+.15,s*.55],.05)}
 else{R=kanone(T,L,.25,hoch,0,(pak?[.72,.82,.92,1.02,1.1,1.14]:[.55,.68,.8])[k],(pak?[.42,.5,.58,.68,.78,.7]:[.62,.76,.92])[k]);if(!pak)R.rotation.z=.36;
  const c=Math.cos(R.rotation.z),n=Math.sin(R.rotation.z);if(pak&&k>4){R.position.z=.2;kanoneDazu(T,L,R)}q(T,L,.75,.36,pak&&k>4?.86:.5,.25-.45*c,hoch-.45*n,0,0,0,R.rotation.z,.05);q(T,STAHL,.24,.3,.36,.25-.95*c,hoch-.95*n,0,0,0,R.rotation.z);for(const s of seiten)dreh(T,STAHL,[[-.5,.06],[.9,.06],[.91,.035],[1.05,.035]],.25,hoch+.2,s*.13,12,0,R.rotation.z)}
 q(T,L,.2,.26,.2,.05,hoch+.32,.46);q(T,GLAS,.03,.12,.12,.16,hoch+.36,.46);rund(T,STAHL,.17,.17,.03,-.25,hoch-.1,.5,18,Math.PI/2);
 /* Schild */
 if(p){const d=p>2?.09:.055,h0=-.02,h1=p>1?1.28:.8,b=m>2?1.25:1.0,x=.62,l=.36;for(const s of seiten){form(T,L,[[x,h0,s*l],[x,h0,s*b],[x+d,h0,s*l],[x+d,h0,s*b],[x-.22,h1,s*l],[x-.22,h1,s*(b-.12)],[x-.22+d,h1,s*l],[x-.22+d,h1,s*(b-.12)]],.02);niete(T,[[x+d,h0+.12,s*(l+.1)],[x+d,h0+.12,s*(b-.1)]],.03);
   if(p>1&&!rak)form(T,L,[[x,h0,s*b],[x-.05,h0,s*b],[x-.75,h0+.1,s*(b+.22)],[x-.8,h0+.1,s*(b+.17)],[x-.22,h1,s*(b-.12)],[x-.27,h1,s*(b-.12)],[x-.8,h1-.15,s*(b+.05)],[x-.85,h1-.15,s*b]],.015);
   if(p>2){form(T,L,[[x+.04,h0,s*(b-.02)],[x+.04,h0,s*(b+.07)],[-1.15,h0,s*(b-.02)],[-1.15,h0,s*(b+.07)],[x-(rak?.1:.18),h1*(rak?.6:1),s*(b-.14)],[x-(rak?.1:.18),h1*(rak?.6:1),s*(b-.05)],[-1.05,h1*(rak?.6:.88),s*(b-.14)],[-1.05,h1*(rak?.6:.88),s*(b-.05)]],.02)}
   if(p>3){s>0?kacheln(T,L,[x+d,h0+.16,b-.06],[x+d,h0+.16,l+.04],[x+d-.2,h1-.08,l+.04],[x+d-.2,h1-.08,b-.16],2,3,.09,.04,.022):kacheln(T,L,[x+d,h0+.16,-l-.04],[x+d,h0+.16,-b+.06],[x+d-.2,h1-.08,-b+.16],[x+d-.2,h1-.08,-l-.04],2,3,.09,.04,.022)}
   if(p>4)wand(T,L,-1.0,.32,h0+.1,h1*.62,b+.05,s,3,2,.1)}
  if(p>2&&!rak){q(T,L,1.45,.08,2*b-.2,-.3,h1-.03,0,0,0,.09);q(T,L,.08,.4,.74,x-.2,h1-.2,0);luke(T,L,-.45,h1-.06,-.45,.24);nebel(T,L,.2,h1-.3,b-.05,1,2);nebel(T,L,.2,h1-.3,b-.05,-1,2)}}
 if(m){antenne(G,m>1?-xh+.4:.95,m>1?1.45:2.36,-.75,1.7);wimpel(G,TF,m>1?-xh+.3:.85,m>1?3.05:3.95,-.75,.62)}
 fassen(G,[T,R,...(R.userData.zwei?[R.userData.zwei]:[])]);const R2=R.userData.zwei;if(R2)delete R.userData.zwei;G.userData={turm:T,rohre:R2?[R,R2]:[R]};return G}
function kanoneDazu(T,L,R){const Z=kanone(T,L,.25,R.position.y,-.2,1.14,.7);R.userData.zwei=Z}
export const panzerjaeger=(st,f)=>geschuetz('pak',st,f),artillerie=(st,f)=>geschuetz('art',st,f);

/* ---------- Soldaten ---------- */
const kugel=(e,mat,r,x,y,z,sx=1,sy=1,sz=1,teil=Math.PI)=>{const m=setz(e,new THREE.SphereGeometry(r,r>.1?10:7,r>.1?7:5,0,6.2832,0,teil),mat,x,y,z);m.scale.set(sx,sy,sz);return m};
function glied(e,mat,a,b,c,r1,r2){stab(e,mat,a,b,r1,7);kugel(e,mat,r1*1.04,...b);stab(e,mat,b,c,r2,7)}
const k=(e,mat,a,b,c,x,y,z,rx=0,ry=0,rz=0)=>setz(e,new THREE.BoxGeometry(a,b,c),mat,x,y,z,rx,ry,rz);
/* Waffe: gewehr, mg, rohr (Panzerfaust), granate (trägt Munition), funk, '' (keine). oben: nur der Oberkörper, etwa im Luk */
export function mann(e,{x=0,y=0,z=0,w=0,kniet=false,waffe='gewehr',p=0,U,L=null,schild=false,oben=false}){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=w;e.add(g);const O=new THREE.Group();O.position.y=kniet?-.42:0;g.add(O);
 if(!oben){const B=kniet?[[[0,.55,.11],[.36,.52,.15],[.34,.1,.15]],[[0,.55,-.11],[-.04,.12,-.15],[-.45,.1,-.15]]]:[[[0,.97,.1],[.2,.54,.14],[.17,.1,.15]],[[0,.97,-.1],[-.06,.53,-.14],[-.32,.12,-.15]]];
  for(const[a,b,c]of B){glied(g,U,a,b,c,.108,.082);k(g,DUNKEL,.31,.13,.14,c[0]+.05,.075,c[2],0,0,0,.03);if(p>3)k(g,DUNKEL,.09,.16,.15,b[0]+.07,b[1],b[2],0,0,0,.02)}}
 q(O,U,.27,.3,.37,0,1.03,0,0,0,0,.07);q(O,U,.28,.48,.42,.02,1.32,0,0,0,-.08,.09);k(O,DUNKEL,.3,.06,.39,0,1.08,0,0,0,0,.015);
 if(p>1){k(O,PLANE,.36,.42,.45,.03,1.33,0,0,0,-.08,.05);for(const s of[-.14,0,.14])k(O,PLANE,.09,.15,.12,.22,1.2,s,0,0,-.08,.02)}else for(const s of[-.12,.12])k(O,PLANE,.1,.13,.12,.15,1.1,s,0,0,0,.02);
 if(p>2)q(O,U,.12,.3,.36,.2,1.38,0,0,0,-.08,.03);if(p>3)for(const s of seiten)kugel(O,DUNKEL,.13,0,1.5,s*.27,1,.7,.9);
 /* Rucksack */k(O,PLANE,.2,.44,.34,-.23,1.32,0,0,0,-.08,.06);rund(O,U,.08,.08,.4,-.24,1.59,0,10,Math.PI/2);if(waffe==='funk'){q(O,L||PLANE,.24,.5,.36,-.27,1.38,0,0,0,0,.03);stab(O,DUNKEL,[-.3,1.6,.12],[-.4,2.75,.14],.012,5)}
 /* Kopf */rund(O,HAUT,.06,.07,.12,.04,1.58,0,10);kugel(O,HAUT,.118,.07,1.72,0,1,1.12,.92);
 if(p>0){kugel(O,U,.165,.05,1.745,0,1.08,.95,1,1.75);q(O,U,.1,.03,.24,.2,1.735,0,0,0,-.15,.01);k(O,DUNKEL,.05,.07,.21,.185,p>3?1.72:1.8,0,0,0,-.1,.015)}else{kugel(O,U,.145,.05,1.76,0,1.02,.75,1,1.7);q(O,U,.14,.025,.2,.2,1.765,0,0,0,-.12,.008)}
 const arm=(s,el,ha)=>{glied(O,U,[0,1.49,s*.23],el,ha,.075,.06);kugel(O,HAUT,.058,...ha)};
 if(waffe==='rohr'){arm(-1,[.2,1.25,-.36],[.32,1.52,-.24]);arm(1,[.32,1.28,.2],[.5,1.52,-.14]);dreh(O,PLANE,[[-.75,.11],[-.68,.075],[.5,.075],[.52,.1],[.6,.1]],0,1.66,-.22,14);dreh(O,ROT,[[.58,.095],[.8,.075],[1.0,.005]],0,1.66,-.22,12);k(O,DUNKEL,.2,.12,.08,.2,1.78,-.18)}
 else if(waffe==='granate'){arm(-1,[.18,1.2,-.32],[.36,1.18,-.14]);arm(1,[.18,1.2,.32],[.36,1.18,.14]);dreh(O,MESSING,[[-.38,.075],[.1,.075],[.12,.065],[.4,.005]],.4,1.2,0,12,Math.PI/2)}
 else if(!waffe){arm(-1,[.16,1.2,-.32],[.45,1.24,-.16]);arm(1,[.16,1.2,.32],[.45,1.24,.16])}
 else{const M=waffe==='mg',d=M?1.25:1;arm(-1,[.1,1.2,-.34],[.27,1.38,-.08]);arm(1,[.34,1.2,.24],[.6,1.38,.0]);k(O,DUNKEL,.56*d,.1*d,.06*d,.42,1.44,-.05,0,0,0,.015);q(O,M?PLANE:DUNKEL,.24,.09,.05,.05,1.42,-.05,0,0,.1,.015);stab(O,STAHL,[.66,1.45,-.05],[M?1.35:1.05,1.45,-.05],M?.03:.02,7);k(O,DUNKEL,.08,.22,.05,.46,1.32,-.05,0,0,.2,.012);k(O,DUNKEL,.16,.06,.05,.4,1.53,-.05,0,0,0,.012);if(M){k(O,PLANE,.18,.2,.18,.42,1.3,-.16);for(const s of seiten)stab(O,STAHL,[1.1,1.43,-.05],[1.2,kniet?.75:1.18,-.05+s*.16],.014,5)}}
 if(schild&&L){const S=new THREE.Group();S.position.set(.92,0,.02);S.rotation.z=.08;g.add(S);form(S,L,[[0,.08,.36],[0,.08,-.36],[.06,.08,.36],[.06,.08,-.36],[0,1.2,.36],[0,1.2,-.36],[.06,1.2,.36],[.06,1.2,-.36]],.02);q(S,GLAS,.03,.14,.36,.06,.98,0);q(S,STAHL,.03,.04,.6,.06,.3,0);niete(S,[[.06,.15,.28],[.06,.15,-.28],[.06,1.1,.28],[.06,1.1,-.28]],.025)}
 return g}
export function infanterie([k,p,m],feind){const{G,L,TF,U}=anfang(feind),muend=[];
 const trupp=[['gewehr','gewehr','gewehr','gewehr','funk'],['mg','gewehr','gewehr','gewehr','gewehr','funk'],['mg','rohr','gewehr','gewehr','rohr','gewehr','funk'],['mg','rohr','gewehr','mg','rohr','gewehr','gewehr','funk'],['mg','rohr','gewehr','mg','rohr','gewehr','gewehr','funk'],['mg','rohr','mg','mg','rohr','gewehr','rohr','funk']][k];
 const platz=[[1.65,.55],[1.15,-.95],[.45,1.6],[.2,.1],[-.75,-1.35],[-.65,1.15],[-1.45,-.25],[-1.95,1.7]],dz=m?1.25:0,z0=m?.62:1;if(trupp.length<7)platz[trupp.length-1]=[-1.35,-.1];
 trupp.forEach((w,i)=>{const[x,z]=platz[i],kn=w==='mg'||p>2&&i===1||p>4&&i===2,sch=p>2&&i<2||p>4&&i<4,z1=z*z0+dz;mann(G,{x,z:z1,w:((i*37)%7-3)*.06,kniet:kn,waffe:w,p,U,L,schild:sch&&kn});if(w!=='funk')muend.push([x+(w==='rohr'?1:1.2),kn?1.03:1.45,z1])});
 if(k>3){/* Mörser */const x=-.35,z=dz-(m?-1.5:2.15);rund(G,STAHL,.3,.33,.07,x-.15,.05,z,20);stab(G,DUNKEL,[x-.15,.08,z],[x+.4,1.15,z],.085,14);for(const s of seiten)stab(G,STAHL,[x+.28,.85,z],[x+.6,.03,z+s*.3],.022,6);for(let i=0;i<3;i++)dreh(G,PLANE,[[0,.05],[.22,.055],[.32,.005]],x-.6,.06,z-.15+i*.14,10,0,Math.PI/2);mann(G,{x:x-.75,z:z+.15,U,p,kniet:true,waffe:'granate'});muend.push([x+.45,1.2,z])}
 if(k>4){/* Lenkrakete auf Dreibein */const x=.95,z=dz+(m?1.35:1.95);for(const w of[0,2.1,4.2])stab(G,STAHL,[x,.75,z],[x+Math.cos(w)*.5,.03,z+Math.sin(w)*.42],.025,6);q(G,DUNKEL,.3,.2,.22,x,.82,z);dreh(G,PLANE,[[-.65,.13],[-.6,.11],[.55,.11],[.6,.14],[.68,.14],[.66,.09]],x,1.02,z,16);dreh(G,ROT,[[.6,.09],[.74,.04],[.78,.001]],x,1.02,z,12);muend.push([x+.8,1.02,z])}
 {/* Fahne beim Funker */const f=platz[trupp.length-1],z=f[1]*z0+dz;stab(G,DUNKEL,[f[0]-.35,1.2,z-.12],[f[0]-.42,3.0,z-.12],.018,6);wimpel(G,TF,f[0]-.42,2.78,z-.12,.72)}
 let T=null;if(m){const F=new THREE.Group();F.position.set(-.1,0,-1.45);F.scale.setScalar(.9);G.add(F);if(m<3){lkw(F,L,TF);pritsche(F,L);if(m>1){/* Plane */const n=9,r=1.12;for(let i=0;i<n-1;i++){const a=i/(n-1)*Math.PI,b=(i+1)/(n-1)*Math.PI,y=c=>1.72+Math.sin(c)*.82,zc=c=>Math.cos(c)*r;form(F,U,[[.36,y(a),zc(a)],[.36,y(b),zc(b)],[-2.7,y(a),zc(a)],[-2.7,y(b),zc(b)],[.36,y(a)-.06,zc(a)*.95],[.36,y(b)-.06,zc(b)*.95],[-2.7,y(a)-.06,zc(a)*.95],[-2.7,y(b)-.06,zc(b)*.95]],.008)}}else for(let i=0;i<4;i++)mann(F,{x:-.35-Math.floor(i/2)*.95,y:.75,z:i%2?.5:-.5,U,p,kniet:true,waffe:''})}
  else{const{yd,ym}=radpanzer(F,L,p,m);for(const s of seiten)streifen(F,TF,-.75,ym+.36,1.13,s,.7,.52);T=new THREE.Group();T.position.set(-.1,yd,0);F.add(T);rund(T,STAHL,.42,.46,.08,0,.03,0,26);mann(T,{x:-.15,y:-1.0,U,p:Math.max(1,p),waffe:'',oben:true});mg(T,L,.2,.18,0);muend.push([1.2,yd*.9+.45,-1.45])}}
 fassen(G,T?[T]:[]);G.userData={turm:T,rohre:[],muend};return G}
export const TRUPPE={infanterie:{name:'Infanterie',bau:infanterie,ausbau:true},aufklaerer:{name:'Aufklärer',bau:aufklaerer,ausbau:true},panzerjaeger:{name:'Panzerjäger',bau:panzerjaeger,ausbau:true},artillerie:{name:'Artillerie',bau:artillerie,ausbau:true},laster:{name:'Lastwagen',bau:laster},maschinist:{name:'Maschinist',bau:maschinist}};
