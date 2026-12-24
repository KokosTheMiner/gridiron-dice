/* Regeln: Einheiten, Fahren, Ausweichen, Zielwahl, Schießen, Beute und einfacher Gegner. Kommt ohne Bild aus (melde() reicht Ereignisse weiter). */
import {EINHEIT,rangErf} from './einheiten.js';
import {denke,neuerDenker} from './gegner.js';
import {HX,HZ,frei,naechsteFreie,suche,sicht,zelle,WALD,WEG,HAEUSER,sperren,baugrund} from './karte.js';
export const RAENGE=['Rekrut','Kampferprobt','Veteran','Elite','Held'];
/* reich: Schussweite, lade: Sekunden je Schuss, tempo: Meter je Sekunde, dreh: Drehung je Sekunde, turm: schießt im Fahren */
export const ART={
 infanterie:{reich:18,lade:1.1,tempo:4.6,dreh:6,r:2.1,flug:95,salve:1},
 panzer:{reich:24,lade:2.8,tempo:7.5,dreh:1.7,r:2.5,flug:80,turm:true},
 panzerjaeger:{reich:32,lade:3.4,tempo:5.2,dreh:1.5,r:2.5,flug:95},
 artillerie:{reich:58,min:15,lade:6.5,tempo:4.6,dreh:1.2,r:2.5,flug:26,bogen:true},
 aufklaerer:{reich:19,lade:.9,tempo:12,dreh:2.6,r:2.2,flug:95,turm:true,salve:1},
 laster:{reich:0,lade:9,tempo:8.5,dreh:2.4,r:2,flug:1},
 maschinist:{reich:0,lade:9,tempo:8,dreh:2.4,r:2.1,flug:1},
 turm:{reich:31,lade:1.5,tempo:0,dreh:2,r:2.7,flug:95,turm:true}};
/* Panzer haben statt einzelner Verbesserungen eine gemeinsame Stufe. siege: so viele braucht es bis zur nächsten, r: Platzbedarf, bild: Größe im Bild */
export const KLASSEN=[
 {name:'Leichter Panzer',angriff:4,schutz:3,tempo:8.4,dreh:1.9,r:2.3,bild:.92,siege:1,kraft:1},
 {name:'Mittlerer Panzer',angriff:5.5,schutz:4.6,tempo:7.5,dreh:1.7,r:2.5,bild:.92,siege:2,kraft:1.25},
 {name:'Schwerer Panzer',angriff:7,schutz:6.6,tempo:6.7,dreh:1.5,r:2.6,bild:.9,siege:3,kraft:1.6},
 {name:'Sturmpanzer',angriff:9,schutz:8.2,tempo:6,dreh:1.35,r:2.75,bild:.88,siege:4,kraft:2},
 {name:'Mammutpanzer',angriff:12,schutz:10.5,tempo:5.2,dreh:1.2,r:2.95,bild:.86,siege:0,kraft:2.6}];
export const klasse=u=>u.art==='panzer'?KLASSEN[u.klasse]:null;
export const radius=u=>u.art==='panzer'?KLASSEN[u.klasse].r:ART[u.art].r,drehung=u=>u.art==='panzer'?KLASSEN[u.klasse].dreh:ART[u.art].dreh*(1+.08*u.stufen[2]);
export const nenne=u=>klasse(u)?.name||NAME[u.art];
/* wer gegen wen gut ist */
export const VORTEIL={panzer:{panzer:1,infanterie:1.1,panzerjaeger:1.1,artillerie:1.4,aufklaerer:1.4},infanterie:{panzer:.45,infanterie:1,panzerjaeger:1.6,artillerie:1.6,aufklaerer:.9},
 panzerjaeger:{panzer:1.7,infanterie:.4,panzerjaeger:1,artillerie:.8,aufklaerer:1.4},artillerie:{panzer:.8,infanterie:1.6,panzerjaeger:1.4,artillerie:1.3,aufklaerer:.8},aufklaerer:{panzer:.4,infanterie:1.1,panzerjaeger:1.2,artillerie:1.7,aufklaerer:1},turm:{panzer:1,infanterie:1,panzerjaeger:1.1,artillerie:1.2,aufklaerer:1.2}};
for(const a in VORTEIL)VORTEIL[a].laster=VORTEIL[a].maschinist=1.3;const GEGENBAU={panzer:1,infanterie:.6,panzerjaeger:.8,artillerie:2.4,aufklaerer:.35,turm:.5};
export const BEUTE={artillerie:[0,'Geschützteile'],panzerjaeger:[0,'Geschützteile'],panzer:[1,'Stahlplatten'],infanterie:[1,'Stahlplatten'],aufklaerer:[2,'Motorteile'],laster:[2,'Motorteile'],maschinist:[2,'Motorteile']};
export const unbewaffnet=u=>u.art==='laster'||u.art==='maschinist';
const WERTE={};for(const a in EINHEIT)WERTE[a]=EINHEIT[a].zweige.map(z=>[0,1,2,3,4,5].map(s=>{const w=s=>+z.wert(s).match(/\d+/)[0];/* halbe Zuwächse, sonst räumt eine einzige Einheit alles ab */return w(0)+(w(s)-w(0))*.5}));
WERTE.laster=[[0,0,0,0,0,0],[2,2,2,2,2,2],[5,5,5,5,5,5]];WERTE.maschinist=WERTE.laster;WERTE.turm=[[9,9,9,9,9,9],[5,5,5,5,5,5],[0,0,0,0,0,0]];
export const wert=(u,i)=>(u.art==='panzer'?i?KLASSEN[u.klasse].schutz:KLASSEN[u.klasse].angriff:WERTE[u.art][i][u.stufen[i]])*(i<2?1+.04*(u.erf-1):1);
export const rang=u=>rangErf(u.erf);
export const zuFuss=u=>u.art==='infanterie'&&!u.stufen[2];
export const tempo=u=>u.art==='panzer'?KLASSEN[u.klasse].tempo:ART[u.art].tempo*(1+.11*u.stufen[2])*(u.art==='infanterie'&&u.stufen[2]?1.25:1);
export const reichweite=u=>ART[u.art].reich*(1+.03*(u.art==='panzer'?u.klasse:u.stufen[0]));
export const deckung=u=>zuFuss(u)&&(WALD[zelle(u.x,u.z)]||HAEUSER.some(h=>Math.hypot(u.x-h[0],u.z-h[1])<5.5));
const P2=Math.PI*2,winkelDiff=(a,b)=>{let d=(b-a)%P2;if(d>Math.PI)d-=P2;if(d<-Math.PI)d+=P2;return d},dreheZu=(a,b,m)=>{const d=winkelDiff(a,b);return a+Math.max(-m,Math.min(m,d))};
/* Abstand; bei Gebäuden bis zum Rand */
export const randAbst=(b,x,z)=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.hw),Math.max(0,Math.abs(z-b.z)-b.hd));
const abst=(a,b)=>b.istBau&&!a.istBau?randAbst(b,a.x,a.z):Math.hypot(a.x-b.x,a.z-b.z);
export const S={einheiten:[],bauten:[],quellen:[],geld:{ich:0,feind:0},geschosse:[],zeit:0,ende:null,verlust:{ich:0,feind:0},gegner:true,melde(){}};
let melde=()=>{},nummer=0;export const lausche=f=>melde=S.melde=f;
export function neueEinheit(seite,art,x,z,stufen=[0,0,0],erf=1,kl=0){[x,z]=naechsteFreie(x,z,art==='infanterie'&&!stufen[2],(a,b)=>S.einheiten.some(e=>Math.hypot(e.x-a,e.z-b)<4.6));const w=seite==='ich'?0:Math.PI,u={id:++nummer,seite,art,x,z,w,turm:w,v:0,hp:100,stufen:[...stufen],klasse:kl,fort:0,erf,punkte:0,siege:0,befehl:'halt',ziel:null,schuss:null,weg:[],lade:Math.random()*2,denk:Math.random()*.4,fest:0,mx:x,mz:z,mt:0,ruhe:99,ladung:0,wartet:0};if(art==='laster')u.befehl='holen';S.einheiten.push(u);melde('neu',u);return u}

/* ---- Befehle ---- */
/* Befehle, die am Ende einer Strecke weiterlaufen */
const bleibt=new Set(['angriff','holen','flicken','werkstatt']);
const planen=(u,x,z)=>{u.weg=suche(u.x,u.z,x,z,zuFuss(u));u.ende=[x,z];u.fest=0;u.mt=0;u.mx=u.x;u.mz=u.z};
export function halt(l){for(const u of l){u.befehl='halt';u.weg=[];u.ziel=u.danach=u.patient=null}}
export function greifAn(l,z){for(const u of l){u.befehl='angriff';u.ziel=z;u.weg=[];u.neu=0}}
/* Gruppe fahren lassen: Plätze in Reihen quer zur Fahrtrichtung, jeder nimmt den nächsten freien */
export function fahre(l,x,z,vor=false){if(!l.length)return;const mx=l.reduce((a,u)=>a+u.x,0)/l.length,mz=l.reduce((a,u)=>a+u.z,0)/l.length;let dx=x-mx,dz=z-mz,d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;const n=l.length,br=Math.min(n,Math.max(2,Math.ceil(Math.sqrt(n*1.7)))),ab=6.2,plaetze=[],drauf=new Map();
 const vorn={panzer:0,aufklaerer:1,infanterie:2,panzerjaeger:3,artillerie:4,maschinist:5,laster:6},sort=[...l].sort((a,b)=>vorn[a.art]-vorn[b.art]);
 for(let i=0;i<n;i++){const r=Math.floor(i/br),inR=Math.min(br,n-r*br),q=(i%br-(inR-1)/2)*ab,t=-r*ab,wx=x+dx*t-dz*q,wz=z+dz*t+dx*q;plaetze.push([wx,wz,r])}
 /* innerhalb jeder Reihe nach Seite ordnen, damit sich Wege nicht kreuzen */
 for(let r=0;r*br<n;r++){const teil=sort.slice(r*br,r*br+br).sort((a,b)=>(-dz*a.x+dx*a.z)-(-dz*b.x+dx*b.z));teil.forEach((u,i)=>drauf.set(u,plaetze[r*br+i]))}
 const belegt=[];for(const u of sort){const p=drauf.get(u),[a,b]=n===1?[x,z]:p,f=naechsteFreie(a,b,zuFuss(u),(X,Z)=>belegt.some(q=>Math.hypot(q[0]-X,q[1]-Z)<4.4));belegt.push(f);u.befehl=vor?'vor':'fahr';u.ziel=u.danach=u.patient=null;planen(u,...f)}}

/* ---- Fahren ---- */
function fahren(u,dt,steh){const A=ART[u.art];let soll=0;
 if(u.weg.length&&!steh){let[tx,tz]=u.weg[0],dx=tx-u.x,dz=tz-u.z,d=Math.hypot(dx,dz);if(d<(u.weg.length>1?.95:.7)||u.weg.length>1&&d<8&&sicht(u.x,u.z,...u.weg[1],zuFuss(u))){u.weg.shift();if(!u.weg.length){if(!bleibt.has(u.befehl))u.befehl='halt';u.v*=.3;return}[tx,tz]=u.weg[0];dx=tx-u.x;dz=tz-u.z;d=Math.hypot(dx,dz)}
  dx/=d;dz/=d;let qx=0,qz=0,brems=1;
  for(const o of S.einheiten){if(o===u||u.art==='laster'&&o.art==='laster')continue;const ex=o.x-u.x,ez=o.z-u.z,R=radius(u)+radius(o),e=Math.hypot(ex,ez);if(e>R+5||e<.01)continue;const vorn=(ex*dx+ez*dz)/e;if(vorn<.35)continue;const gleich=Math.cos(o.w-u.w)>.6&&o.v>1;if(gleich){if(e<R+2&&o.v<u.v)brems=Math.min(brems,.7);continue}if(e>d+1&&u.weg.length<2)continue;
   const seit=dx*ez-dz*ex,s=seit>.4?-1:seit<-.4?1:(u.id%2?1:-1),k=(1-(e-R)/5)*1.1*vorn;qx+=-dz*s*k;qz+=dx*s*k}
  let zx=dx+qx,zz=dz+qz;const l=Math.hypot(zx,zz)||1;if((qx||qz)&&!frei(u.x+zx/l*3,u.z+zz/l*3,zuFuss(u))){zx=dx;zz=dz}
  const wz=Math.atan2(-zz,zx),df=winkelDiff(u.w,wz),c=zelle(u.x,u.z);u.w=dreheZu(u.w,wz,drehung(u)*dt);
  soll=tempo(u)*(WALD[c]?.55:WEG[c]?1.12:1)*brems*Math.max(0,Math.abs(df)>1.1?0:Math.cos(df))*(u.weg.length===1?Math.min(1,.25+d/5):1);
  /* nah am Wegpunkt langsamer lenken, sonst kreist man darum herum */
  if(Math.abs(df)>.35)soll=Math.min(soll,Math.max(.8,d*drehung(u)*.45))}
 u.v+=Math.max(-14*dt,Math.min((u.art==='infanterie'?12:5)*dt,soll-u.v));if(u.v<.02)u.v=0;
 if(u.v){const f=zuFuss(u),nx=u.x+Math.cos(u.w)*u.v*dt,nz=u.z-Math.sin(u.w)*u.v*dt;if(frei(nx,nz,f)||!frei(u.x,u.z,f)){u.x=nx;u.z=nz}else if(frei(nx,u.z,f))u.x=nx;else if(frei(u.x,nz,f))u.z=nz;else u.v*=.5}
 /* Wer länger festsitzt, wird sanft Richtung Weg geschoben */
 if(u.fest>1&&u.weg.length&&!steh){const[a,b]=u.weg[0],d=Math.hypot(a-u.x,b-u.z)||1;schieb(u,(a-u.x)/d*1.6*dt,(b-u.z)/d*1.6*dt)}
 /* Hängt jemand fest, neu planen; ist das Ziel fast erreicht, dort bleiben */
 if(u.weg.length&&!steh){u.mt+=dt;if(u.mt>1){const w=Math.hypot(u.x-u.mx,u.z-u.mz);u.mt=0;u.mx=u.x;u.mz=u.z;if(w<.7){u.fest++;const[ex,ez]=u.weg[u.weg.length-1];if(u.fest>1&&Math.hypot(ex-u.x,ez-u.z)<7||u.fest>8){u.weg=[];if(!bleibt.has(u.befehl))u.befehl='halt'}else if(u.fest>1){const f=u.fest;planen(u,ex,ez);u.fest=f}}else u.fest=Math.max(0,u.fest-1)}}else u.mt=0}
function abstandHalten(){const l=S.einheiten;for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=l[i],b=l[j];if(a.art==='laster'&&b.art==='laster'&&a.seite===b.seite)continue;const dx=b.x-a.x,dz=b.z-a.z,R=radius(a)+radius(b);if(Math.abs(dx)>R||Math.abs(dz)>R)continue;let d=Math.hypot(dx,dz);if(d>=R)continue;const ux=d>.01?dx/d:1,uz=d>.01?dz/d:0,t=(R-d)*.28,fa=a.weg.length?1:0,fb=b.weg.length?1:0,k=a.seite!==b.seite||fa===fb?.5:fa?.2:.8;schieb(a,-ux*t*k,-uz*t*k);schieb(b,ux*t*(1-k),uz*t*(1-k))}}
function schieb(u,x,z){const f=zuFuss(u);if(frei(u.x+x,u.z+z,f)){u.x+=x;u.z+=z}else if(frei(u.x+x,u.z,f))u.x+=x;else if(frei(u.x,u.z+z,f))u.z+=z};

/* ---- Kämpfen ---- */
/* Schaden je Schuss: Trefferwirkung je Sekunde mal Ladezeit; 100 ist eine volle Einheit */
export function schaden(a,b){if(b.istBau){const A=wert(a,0)*GEGENBAU[a.art];return 5*A/(A+5)*ART[a.art].lade*(.55+.45*a.hp/(a.max||100))*(b.fertig?1:1.6)}let v=VORTEIL[a.art][b.art];if(a.art==='infanterie'&&b.art==='panzer'&&a.stufen[0]>1)v=1;const A=wert(a,0)*v,D=wert(b,1),st=.55+.45*a.hp/(a.max||100);let s=5*A/(A+D)*ART[a.art].lade*st;if(a.art==='artillerie')s*=.62;if(deckung(b))s*=a.art==='artillerie'?.75:.5;return s}
const inReich=(u,z,k=1)=>{const d=abst(u,z);return d<=reichweite(u)*k&&d>=(ART[u.art].min||0)};
function zielwahl(u){let best=null,bw=0;for(const z of S.einheiten){if(z.seite===u.seite||!inReich(u,z))continue;const w=VORTEIL[u.art][z.art]*(1.4-abst(u,z)/reichweite(u))*(1.5-z.hp/200)*(z===u.schuss?1.25:1);if(w>bw){bw=w;best=z}}
 if(!u.istBau)for(const z of S.bauten){if(z.seite===u.seite||!inReich(u,z))continue;const w=(z.art==='turm'&&z.fertig?.95:.3)*GEGENBAU[u.art]*(1.4-abst(u,z)/reichweite(u));if(w>bw){bw=w;best=z}}return best}
function feuern(u,z){const A=ART[u.art];u.lade=A.lade*(.9+Math.random()*.2)*(u.erf>9?.75:1);const d=abst(u,z),t=Math.max(.06,A.bogen?1.1+d/45:d/A.flug);let tx=z.x,tz=z.z;if(A.bogen){const s=d*.03;tx+=Math.cos(z.w)*z.v*t*.8+(Math.random()-.5)*s*2;tz+=-Math.sin(z.w)*z.v*t*.8+(Math.random()-.5)*s*2}
 const g={von:u,seite:u.seite,ziel:A.bogen?null:z,sx:u.x,sz:u.z,tx,tz,t:0,dauer:t,art:u.art,hoch:z.istBau?2.4:1.1,bogen:A.bogen?Math.min(16,d*.28):0,schaden:A.bogen?null:schaden(u,z)};if(z.istBau&&!A.bogen){g.tx=Math.max(z.x-z.hw,Math.min(z.x+z.hw,u.x));g.tz=Math.max(z.z-z.hd,Math.min(z.z+z.hd,u.z))}S.geschosse.push(g);melde('schuss',u,g)}
function treffen(z,n,von){if(z.hp<=0)return;z.hp-=n;z.ruhe=0;z.angreifer=von;if(z.istBau){melde('treffer',z,n);if(z.hp<=0)einsturz(z,von);return}if(S.einheiten.includes(von)){von.punkte+=n;if(von.punkte>=130){von.punkte-=130;erfahren(von,1)}}melde('treffer',z,n);if(z.hp<=0)gefallen(z,von)}
function erfahren(u,n){const r=rang(u),alt=u.erf;u.erf=Math.min(10,u.erf+n);if(u.erf!==alt)melde('erfahrung',u,rang(u)>r)}
/* Panzer sammeln Siege und werden dann zur nächsten Stufe umgebaut */
function fortschritt(u){const K=KLASSEN[u.klasse];if(!K.siege)return;if(++u.fort>=K.siege){u.klasse++;u.fort=0;melde('aufstieg',u)}}
function gefallen(z,von){S.einheiten.splice(S.einheiten.indexOf(z),1);S.verlust[z.seite]++;melde('gefallen',z);for(const u of S.einheiten)if(u.ziel===z||u.schuss===z){if(u.ziel===z){u.ziel=null;u.befehl='halt';u.weg=[]}u.schuss=null}
 if(!S.einheiten.includes(von))return;von.siege++;von.hp=Math.min(100,von.hp+10);if(von.art==='panzer'){von.erf=Math.min(10,von.erf+1);melde('erfahrung',von,false);fortschritt(von);return}const[i,name]=BEUTE[z.art],r=rang(von);von.erf=Math.min(10,von.erf+1);if(von.stufen[i]<5){von.stufen[i]++;melde('beute',von,name,i)}else melde('erfahrung',von,rang(von)>r)}
function kaempfen(u,dt){const A=ART[u.art];if(u.befehl==='werkstatt'&&zurWerkstatt(u,dt))return true;if(u.art==='laster'&&u.befehl!=='werkstatt'){u.ruhe+=dt;return holen(u,dt)}if(u.art==='maschinist'){u.ruhe+=dt;if(u.befehl!=='werkstatt')return flicken(u,dt)}u.lade-=dt;u.denk-=dt;u.ruhe+=dt;if(u.ruhe>12&&u.hp<100&&rang(u)>1)u.hp=Math.min(100,u.hp+1.4*dt);
 if(unbewaffnet(u))return false;let steh=false;if(u.denk<=0){u.denk=.35+Math.random()*.15;u.schuss=u.befehl==='angriff'&&u.ziel&&inReich(u,u.ziel)?u.ziel:zielwahl(u);
  if(u.befehl==='angriff'&&u.ziel&&!inReich(u,u.ziel,u.weg.length?.9:1)){const d=abst(u,u.ziel);if(d<(A.min||0)){const k=(A.min+6)/Math.max(1,d);if(!u.weg.length)planen(u,u.ziel.x+(u.x-u.ziel.x)*k,u.ziel.z+(u.z-u.ziel.z)*k)}else if(!u.weg.length||Math.hypot(u.zx-u.ziel.x,u.zz-u.ziel.z)>5){u.zx=u.ziel.x;u.zz=u.ziel.z;planen(u,u.ziel.x,u.ziel.z)}}
  else if(u.befehl==='angriff'&&u.ziel)u.weg=[]}
 const z=u.schuss;if(z&&z.hp<=0)u.schuss=null;
 if(u.befehl==='vor'&&u.schuss)steh=true;
 if(z&&z.hp>0){const wz=Math.atan2(-(z.z-u.z),z.x-u.x);if(A.turm){u.turm=dreheZu(u.turm,wz,2.6*dt);if(u.lade<=0&&Math.abs(winkelDiff(u.turm,wz))<.09&&inReich(u,z,1.03))feuern(u,z)}
  else if(!u.weg.length||steh){u.w=dreheZu(u.w,wz,A.dreh*dt);if(u.v<.5&&u.lade<=0&&Math.abs(winkelDiff(u.w,wz))<.12&&inReich(u,z,1.03))feuern(u,z)}}
 else if(A.turm)u.turm=dreheZu(u.turm,u.w,1.5*dt);if(!A.turm)u.turm=u.w;return steh}
function fliegen(dt){for(let i=S.geschosse.length-1;i>=0;i--){const g=S.geschosse[i];g.t+=dt;if(g.ziel&&!g.ziel.istBau){g.tx=g.ziel.x;g.tz=g.ziel.z}if(g.t<g.dauer)continue;S.geschosse.splice(i,1);melde('einschlag',g);if(g.zier)continue;/* nur fürs Auge */
  if(g.ziel)treffen(g.ziel,g.schaden*(.8+Math.random()*.4),g.von);else for(const z of[...S.einheiten]){if(z.seite===g.seite)continue;const d=Math.hypot(z.x-g.tx,z.z-g.tz);if(d<6.5)treffen(z,schaden(g.von,z)*(1.25-d/6.5),g.von)}
  if(!g.ziel)for(const b of[...S.bauten]){if(b.seite===g.seite)continue;const d=randAbst(b,g.tx,g.tz);if(d<5)treffen(b,schaden(g.von,b)*(1.1-d/6),g.von)}}}

/* ---- Ein Zeitschritt ---- */
export function schritt(dt){if(S.ende)dt*=.6;S.zeit+=dt;
 for(const u of[...S.einheiten])if(u.hp>0)fahren(u,dt,kaempfen(u,dt));for(const b of[...S.bauten])if(b.hp>0)betrieb(b,dt);abstandHalten();fliegen(dt);
 if(!S.ende){if(S.gegner)denke(S.ki,dt);if(S.ki2)denke(S.ki2,dt)}}

/* ================= Basis ================= */
/* hw, hd: halbe Grundfläche. strom: liefert (plus) oder braucht (minus). zeit: Bauzeit in Sekunden */
export const BAU={
 zentrale:{name:'Hauptquartier',hw:7,hd:6,hp:1500,strom:3,preis:0,zeit:0,text:'Fällt es, ist die Schlacht verloren. Liefert immer ein wenig Material.'},
 kraftwerk:{name:'Kraftwerk',hw:6,hd:5,hp:450,strom:8,preis:300,zeit:14,text:'Liefert Strom für die anderen Gebäude.'},
 lager:{name:'Nachschublager',hw:6.5,hd:5,hp:500,strom:-1,preis:400,zeit:16,text:'Lastwagen bringen Material hierher. Der erste ist dabei.',baut:['laster']},
 kaserne:{name:'Kaserne',hw:6,hd:4.5,hp:500,strom:-2,preis:300,zeit:14,text:'Bildet Infanterie aus.',baut:['infanterie']},
 halle:{name:'Maschinenhalle',hw:8,hd:6.25,hp:700,strom:-4,preis:600,zeit:22,text:'Baut Panzer, Aufklärer und Geschütze.',baut:['aufklaerer','panzer','panzerjaeger','artillerie','maschinist']},
 turm:{name:'Geschützturm',hw:2.7,hd:2.7,hp:380,strom:-2,preis:250,zeit:10,text:'Schießt selbst auf Gegner in der Nähe. Braucht Strom.'},
 werkstatt:{name:'Reparaturplatz',hw:6.5,hd:5.5,hp:450,strom:-2,preis:350,zeit:14,offen:true,text:'Repariert bis zu vier Fahrzeuge zugleich. Beschädigte Fahrzeuge auswählen und mit Rechtsklick hierher schicken.'}};
export const PRODUKT={laster:{preis:150,zeit:10},infanterie:{preis:120,zeit:9},aufklaerer:{preis:200,zeit:12},panzer:{preis:350,zeit:18},panzerjaeger:{preis:300,zeit:16},artillerie:{preis:400,zeit:20},maschinist:{preis:250,zeit:14}};
export const NAME={laster:'Lastwagen',maschinist:'Maschinist'};for(const a in EINHEIT)NAME[a]=EINHEIT[a].name;for(const a in BAU)NAME[a]=BAU[a].name;
export const MAXE=40,LADUNG=60,GRUND=120,BAUWEIT=30;let nummerB=0;
export const strom=seite=>{let da=0,weg=0;for(const b of S.bauten)if(b.seite===seite&&b.fertig){const s=BAU[b.art].strom;if(s>0)da+=s;else weg-=s}return{da,weg,ok:da>=weg}};
const sperrenNeu=()=>sperren([...S.bauten.filter(b=>!BAU[b.art].offen).map(b=>[b.x,b.z,b.hw,b.hd]),...S.quellen.filter(q=>q.menge>0).map(q=>[q.x,q.z,2.4,2.4])]);
/* Darf hier gebaut werden? Gibt null oder den Grund zurück */
export function hindernis(seite,art,x,z){const B=BAU[art];if(!baugrund(x,z,B.hw+.5,B.hd+.5))return'Hier ist kein Platz.';
 const ab=art==="turm"?4:6;if(S.bauten.some(b=>Math.abs(b.x-x)<b.hw+B.hw+ab&&Math.abs(b.z-z)<b.hd+B.hd+ab))return'Zu nah an einem anderen Gebäude.';if(S.quellen.some(q=>q.menge>0&&Math.abs(q.x-x)<B.hw+8&&Math.abs(q.z-z)<B.hd+8))return'Zu nah an der Fundstelle.';
 if(!S.bauten.some(b=>b.seite===seite&&b.fertig&&randAbst(b,x,z)<BAUWEIT))return'Zu weit weg von deiner Basis.';if(S.einheiten.some(u=>u.seite!==seite&&Math.abs(u.x-x)<B.hw+3&&Math.abs(u.z-z)<B.hd+3))return'Hier steht ein Gegner.';return null}
function setze(seite,art,x,z,fertig){const B=BAU[art],w=seite==='ich'?0:Math.PI,b={id:'b'+(++nummerB),istBau:true,seite,art,x,z,w,turm:w,v:0,hw:B.hw,hd:B.hd,max:B.hp,hp:fertig?B.hp:B.hp*.1,bau:fertig?1:0,fertig,schlange:[],sammel:null,stufen:[0,0,0],erf:1,lade:1,denk:Math.random()*.4,ruhe:99,schuss:null};S.bauten.push(b);sperrenNeu();
 /* wer im Weg steht, fährt zur Seite */
 for(const u of S.einheiten)if(Math.abs(u.x-x)<b.hw+2&&Math.abs(u.z-z)<b.hd+2){if(u.befehl==='holen')u.weg=[];else{const p=naechsteFreie(u.x,u.z,zuFuss(u),(a,c)=>randAbst(b,a,c)<2.4||S.einheiten.some(o=>o!==u&&Math.hypot((o.weg.length?o.ende[0]:o.x)-a,(o.weg.length?o.ende[1]:o.z)-c)<4.4));u.befehl='fahr';planen(u,...p)}}
 melde('bau',b);return b}
export function baue(seite,art,x,z){if(S.geld[seite]<BAU[art].preis)return'Nicht genug Material.';const g=hindernis(seite,art,x,z);if(g)return g;S.geld[seite]-=BAU[art].preis;setze(seite,art,x,z,false);return null}
export function abreissen(b){if(b.art==='zentrale')return;S.geld[b.seite]+=Math.round(BAU[b.art].preis*.5*(b.fertig?1:2)*b.hp/(b.fertig?b.max:b.max*(.1+.9*b.bau)));for(const p of b.schlange)S.geld[b.seite]+=PRODUKT[p.art].preis;b.hp=0;S.bauten.splice(S.bauten.indexOf(b),1);vergiss(b);sperrenNeu();melde('bauWeg',b,false)}
const vergiss=b=>{for(const u of[...S.einheiten,...S.bauten]){if(u.ziel===b){u.ziel=null;u.befehl='halt';u.weg=[]}if(u.schuss===b)u.schuss=null}};
function einsturz(b,von){if(!S.bauten.includes(b))return;S.bauten.splice(S.bauten.indexOf(b),1);vergiss(b);sperrenNeu();melde('bauWeg',b,true);if(S.einheiten.includes(von)){von.siege++;erfahren(von,1);if(von.art==='panzer')fortschritt(von)}if(b.art==='zentrale'&&!S.ende){S.ende=b.seite==='feind'?'sieg':'niederlage';melde('ende',S.ende)}}
/* Bestellen: wird sofort bezahlt, beim Abbestellen gibt es alles zurück */
export function bestelle(b,art){if(!b.fertig)return'Das Gebäude ist noch nicht fertig.';if(b.schlange.length>=6)return'Die Warteschlange ist voll.';if(S.geld[b.seite]<PRODUKT[art].preis)return'Nicht genug Material.';if(S.einheiten.filter(u=>u.seite===b.seite).length+S.bauten.reduce((a,c)=>a+(c.seite===b.seite?c.schlange.length:0),0)>=MAXE)return'Mehr als '+MAXE+' Einheiten gehen nicht.';S.geld[b.seite]-=PRODUKT[art].preis;b.schlange.push({art,t:0});return null}
export function abbestelle(b,art){for(let i=b.schlange.length-1;i>=0;i--)if(b.schlange[i].art===art){S.geld[b.seite]+=PRODUKT[art].preis;b.schlange.splice(i,1);return}}
const vorTor=b=>[b.x+Math.cos(b.w)*(b.hw+3.5),b.z];
export function liefere(b,art,stufen,erf){const u=neueEinheit(b.seite,art,...vorTor(b),stufen,erf);u.w=u.turm=b.w;if(art!=='laster'){const[x,z]=b.sammel||[b.x+Math.cos(b.w)*(b.hw+13),b.z],p=naechsteFreie(x,z,zuFuss(u),(a,c)=>S.einheiten.some(o=>o!==u&&Math.hypot((o.weg.length?o.ende[0]:o.x)-a,(o.weg.length?o.ende[1]:o.z)-c)<4.6));u.befehl='fahr';planen(u,...p)}else if(b.quelle)u.quelle=b.quelle;return u}
function betrieb(b,dt){const B=BAU[b.art];b.ruhe+=dt;if(!b.fertig){const d=Math.min(1-b.bau,dt/B.zeit);b.bau+=d;b.hp=Math.min(b.max,b.hp+b.max*.9*d);if(b.bau>=.9999){b.bau=1;b.fertig=true;melde('bauFertig',b);if(b.art==='lager')liefere(b,'laster')}return}
 if(b.ruhe>15&&b.hp<b.max)b.hp=Math.min(b.max,b.hp+b.max*.006*dt);
 /* kleines Grundeinkommen, damit niemand ohne Lastwagen endgültig festsitzt */
 if(b.art==='zentrale')S.geld[b.seite]+=GRUND/60*dt;const an=strom(b.seite).ok;if(b.schlange.length){const p=b.schlange[0];p.t+=dt*(an?1:.4)/PRODUKT[p.art].zeit;if(p.t>=1){b.schlange.shift();melde('geliefert',b,liefere(b,p.art))}}
 if(b.art==='werkstatt'){let n=0;for(const u of S.einheiten){if(u.seite!==b.seite||!kaputt(u)||randAbst(b,u.x,u.z)>1)continue;if(n++>=4)break;heile(b,u,WERKRATE*(an?1:.4)*dt,dt)}}
 if(b.art==='turm'){b.lade-=dt;b.denk-=dt;if(!an){b.schuss=null;return}if(b.denk<=0){b.denk=.4;b.schuss=zielwahl(b)}const z=b.schuss;if(z&&z.hp>0){const w=Math.atan2(-(z.z-b.z),z.x-b.x);b.turm=dreheZu(b.turm,w,2.4*dt);if(b.lade<=0&&Math.abs(winkelDiff(b.turm,w))<.09&&inReich(b,z,1.03))feuern(b,z)}}}
/* ================= Reparatur ================= */
/* Zustand je Sekunde: Reparaturplatz und Maschinist; unter Beschuss geht es beim Maschinisten langsamer */
const WERKRATE=8,FLICKRATE=5;
export const kaputt=u=>u.hp>0&&u.hp<99.5&&!zuFuss(u);
function heile(von,u,n,dt){u.hp=Math.min(100,u.hp+n);if(u.hp>99.5)u.hp=100;u.funk=(u.funk||0)-dt;if(u.funk<=0){u.funk=.22+Math.random()*.2;melde('flicken',u,von)}if(u.hp===100)melde('repariert',u)}
/* Beschädigte Fahrzeuge zum Reparaturplatz schicken; gibt zurück, wie viele fahren */
export function schickeWerkstatt(l,b){const k=l.filter(kaputt);for(const u of k){u.befehl='werkstatt';u.ziel=b;u.platz=null;u.weg=[];u.denk=0;u.patient=u.danach=null}return k.length}
const stand=(b,i)=>[b.x+(i<2?1:-1)*2.7+.4,b.z+(i%2?1:-1)*2.5];
function zurWerkstatt(u,dt){const b=u.ziel;u.ruhe+=dt;u.denk-=dt;if(!b||b.hp<=0){u.befehl=u.art==='laster'?'holen':'halt';u.weg=[];return false}
 if(u.hp>=99.5){u.platz=null;u.ziel=null;u.weg=[];if(u.art==='laster'){u.befehl='holen';return false}const v=Math.cos(b.w)||1,p=naechsteFreie(b.x+v*(b.hw+9),b.z,zuFuss(u),(x,z)=>randAbst(b,x,z)<3||S.einheiten.some(o=>o!==u&&Math.hypot((o.weg.length?o.ende[0]:o.x)-x,(o.weg.length?o.ende[1]:o.z)-z)<4.6));u.befehl='fahr';planen(u,...p);return false}
 const andere=S.einheiten.filter(o=>o!==u&&o.befehl==='werkstatt'&&o.ziel===b);
 if(u.platz===null&&u.denk<=0){u.denk=.8;const frei=[0,1,2,3].filter(i=>!andere.some(o=>o.platz===i)).sort((i,j)=>Math.hypot(stand(b,i)[0]-u.x,stand(b,i)[1]-u.z)-Math.hypot(stand(b,j)[0]-u.x,stand(b,j)[1]-u.z));
  if(b.fertig&&frei.length){u.platz=frei[0];planen(u,...stand(b,u.platz))}else if(!u.weg.length&&randAbst(b,u.x,u.z)>14){const p=naechsteFreie(b.x+(Math.cos(b.w)||1)*(b.hw+8),b.z,false,(x,z)=>S.einheiten.some(o=>o!==u&&Math.hypot((o.weg.length?o.ende[0]:o.x)-x,(o.weg.length?o.ende[1]:o.z)-z)<4.6));planen(u,...p)}}
 if(u.platz!==null){const[x,z]=stand(b,u.platz);if(!u.weg.length&&Math.hypot(u.x-x,u.z-z)>1.8&&u.denk<=0){u.denk=1.2;planen(u,x,z)}}return false}
/* Maschinist: sucht im Umkreis selbst nach beschädigten Fahrzeugen, beim Vorrücken nur ganz in der Nähe */
export function schickeFlicken(l,p){for(const u of l)if(u!==p){u.befehl='flicken';u.patient=p;u.weg=[];u.denk=0;u.ziel=u.danach=null;u.selbst=false}}
function sucheKaputt(u,weit){let best=null,bw=1e9;for(const o of S.einheiten){if(o===u||o.seite!==u.seite||!kaputt(o)||o.befehl==='werkstatt'||o.hp>94)continue;const d=Math.hypot(o.x-u.x,o.z-u.z);if(d>weit)continue;const w=d+o.hp*.25+(S.einheiten.some(m=>m!==u&&m.patient===o)?25:0)+(o.art==='maschinist'?8:0);if(w<bw){bw=w;best=o}}return best}
function flicken(u,dt){u.denk-=dt;
 if((u.befehl==='halt'||u.befehl==='vor')&&u.denk<=0){u.denk=.7;const p=sucheKaputt(u,u.befehl==='vor'?20:36);if(p){u.danach=u.befehl==='vor'?u.ende:null;u.befehl='flicken';u.patient=p;u.selbst=true;u.weg=[];u.denk=0}}
 if(u.befehl!=='flicken')return false;const p=u.patient,d=p?Math.hypot(p.x-u.x,p.z-u.z):0;
 if(!p||!kaputt(p)||p.befehl==='werkstatt'||u.selbst&&d>50){u.weg=[];u.patient=sucheKaputt(u,24);u.selbst=true;u.denk=0;if(!u.patient){if(u.danach){u.befehl='vor';planen(u,...u.danach);u.danach=null}else u.befehl='halt'}return false}
 if(d<6.6){u.weg=[];u.w=dreheZu(u.w,Math.atan2(-(p.z-u.z),p.x-u.x)+Math.PI,1.6*dt);if(u.v<1)heile(u,p,FLICKRATE*(p.ruhe<4?.45:1)*dt,dt);return true}
 if(u.denk<=0&&(!u.weg.length||Math.hypot(u.px-p.x,u.pz-p.z)>4)){u.denk=.8;u.px=p.x;u.pz=p.z;planen(u,p.x+(u.x-p.x)/d*5.2,p.z+(u.z-p.z)/d*5.2)}return false}

/* ---- Nachschub: Lastwagen pendeln von selbst zwischen Fundstelle und Lager ---- */
export function schickeHolen(l,q){for(const u of l){u.befehl='holen';u.quelle=q;u.weg=[];u.wartet=0}}
function holen(u,dt){if(u.befehl!=='holen')return false;u.denk-=dt;const voll=u.ladung>0;let ziel;
 if(voll){ziel=u.hin;if(!ziel||ziel.hp<=0||!ziel.fertig){ziel=u.hin=S.bauten.filter(b=>b.seite===u.seite&&b.fertig&&(b.art==='lager'||b.art==='zentrale')).sort((a,b)=>randAbst(a,u.x,u.z)-randAbst(b,u.x,u.z))[0];u.weg=[]}}
 else{ziel=u.quelle;if(!ziel||ziel.menge<=0){ziel=u.quelle=S.quellen.filter(q=>q.menge>0).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];u.weg=[]}}
 if(!ziel)return true;const d=voll?randAbst(ziel,u.x,u.z):Math.hypot(ziel.x-u.x,ziel.z-u.z);
 if(d<(voll?4.2:7.2)){u.weg=[];u.wartet+=dt;if(u.wartet>(voll?1.4:3.5)){u.wartet=0;if(voll){S.geld[u.seite]+=u.ladung;S.geholt[u.seite]+=u.ladung;melde('geld',u,u.ladung);u.ladung=0;u.hin=null}else{u.ladung=Math.min(LADUNG,ziel.menge);ziel.menge-=u.ladung;melde('quelle',ziel);if(ziel.menge<=0)sperrenNeu()}}return true}
 if(!u.weg.length&&u.denk<=0){u.denk=.6;const dx=u.x-ziel.x,dz=u.z-ziel.z,l=Math.hypot(dx,dz)||1,s=((u.id%5)-2)*1.1;let x,z;if(voll){const vx=Math.abs(dx)/ziel.hw>Math.abs(dz)/ziel.hd;x=vx?ziel.x+Math.sign(dx)*(ziel.hw+3):Math.max(ziel.x-ziel.hw,Math.min(ziel.x+ziel.hw,u.x));z=vx?Math.max(ziel.z-ziel.hd,Math.min(ziel.z+ziel.hd,u.z)):ziel.z+Math.sign(dz)*(ziel.hd+3)}else{x=ziel.x+dx/l*5.2-dz/l*s;z=ziel.z+dz/l*5.2+dx/l*s}planen(u,x,z)}
 return false}

/* ki2: nur zum Testen, führt auch die rote Seite */
export function neueSchlacht(stufe='mittel',stufe2=null){Object.assign(S,{einheiten:[],bauten:[],geschosse:[],zeit:0,ende:null,verlust:{ich:0,feind:0},geld:{ich:1500,feind:1500},geholt:{ich:0,feind:0},stufe,ki:neuerDenker('feind',stufe),ki2:stufe2?neuerDenker('ich',stufe2):null});
 S.quellen=[[-108,-30,14000],[108,30,14000],[-100,34,12000],[100,-34,12000],[-14,30,12000],[14,-30,12000]].map(([x,z,m])=>({x,z,menge:m,voll:m}));
 setze('ich','zentrale',-106,2,true);setze('feind','zentrale',106,-2,true);S.bauten.forEach(b=>melde('bauFertig',b,true));
 for(const[a,x,z]of[['panzer',-88,-4],['panzer',-88,4],['infanterie',-84,-10],['infanterie',-84,10],['aufklaerer',-82,0],['laster',-100,-14],['laster',-94,-14]])neueEinheit('ich',a,x,z);
 for(const u of[...S.einheiten])neueEinheit('feind',u.art,-u.x,-u.z)}