/* Karte ohne Hexfelder: Fluss, Brücken, Straßen, Wege, Orte, Wald. Nur Lage und Höhe, kein Bild. */
import {KARTE} from './ablage.js';
/* drei Karten: Flusstal, Flugfeld, Waldgebirge. flugfeld2: das Flugfeld gehört jetzt dir. waldgebirge2: mit Gefangenenlager. */
const F2=KARTE.startsWith('flugfeld'),F3=KARTE.startsWith('waldgebirge'),TAUSCH=KARTE==='flugfeld2',LAGERK=KARTE==='waldgebirge2',/* Stadt: erst verteidigen, dann mit dem Hauptquartier im Osten */F4=KARTE.startsWith('stadt'),HQK=KARTE==='stadt2';
export const HX=125,HZ=80;
export const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
export const rausch=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
export const wolkig=(x,y)=>rausch(x,y)*.55+rausch(x*2.1+7,y*2.1)*.3+rausch(x*4.3,y*4.3+3)*.15;
export const weich=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
/* Alles doppelt, um die Mitte gedreht: beide Seiten haben dieselben Bedingungen */
const beide=l=>l.flatMap(e=>[e,[-e[0],-e[1],...e.slice(2)]]),gegen=l=>l.map(([x,z])=>[-x,-z]);
/* weiche Linie durch die Punkte */
function linie(p,n=6){const o=[];for(let i=0;i<p.length-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)];for(let k=0;k<n;k++){const t=k/n;o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}o.push(p[p.length-1]);return o}
const FO=[[0,0],[-5,18],[-15,36],[-19,50],[-15,68],[-20,95],[-34,140],[-40,230]];
const FO2=[[34,230],[26,120],[10,88],[-10,66],[-42,52],[-72,56],[-96,78],[-110,120],[-125,230]];/* Uferbereich, in dem Schilf wächst */const FO3=[[230,24],[160,48],[118,62],[84,88],[60,130],[40,230]];const FO4=[[-230,74],[-160,82],[-122,96],[-90,130],[-70,230]];export const BANK=F2||F3||F4?170:75;
export const FLUSS=linie(F4?FO4:F3?FO3:F2?FO2:[...gegen(FO).reverse().slice(0,-1),...FO]),FB=5.6;/* halbe Breite */
const HAUPT=[[-230,18],[-125,11],[-92,8],[-46,7],[-20,2],[0,0]],DORFW=[[-92,8],[-74,20],[-50,36],[-36,46],[-19,49],[2,44],[28,22],[46,-7]],SUED=[[-50,36],[-60,58],[-64,90],[-80,200]],NORD=[[-92,8],[-84,-18],[-66,-44],[-58,-90],[-70,-200]];
/* feste Straßen und einfache Feldwege */
const W2={strassen:[[[-230,16],[-125,11],[-92,8],[-55,2],[-20,4],[8,16],[34,27],[62,29],[95,22],[125,20],[230,24]],[[62,29],[60,21],[59,12]]],wege:[[[-55,2],[-42,20],[-38.8,32],[-42,52],[-45.2,72],[-50,100],[-60,210]],[[-55,2],[-46,-18],[-22,-34],[8,-42],[40,-40],[78,-32],[104,-10],[95,22]],[[8,-42],[14,-64],[8,-100],[0,-210]]]};
const W3={strassen:[[[-230,10],[-125,9],[-90,10],[-60,14],[-35,12],[-10,8],[12,6],[36,2],[60,-4],[84,-4],[125,2],[230,-6]]],wege:[[[-60,14],[-50,-8],[-28,-24],[5,-28],[32,-36],[56,-44],[74,-44],[90,-26],[84,-4]],[[-35,12],[-26,34],[-4,50],[12,51],[34,46],[54,24],[60,-4]],[[-50,-8],[-62,-50],[-54,-90],[-66,-220]]]};
const W4={strassen:[[[-230,8],[-125,6],[-80,4],[-42,2],[0,2],[40,1],[78,-1],[125,-4],[230,-8]],[[-42,-36],[0,-37],[40,-36],[78,-37]],[[-42,38],[0,39],[40,38],[74,40]],...[-42,0,40,78].map(x=>[[x,x===78?-37:-36.5],[x,-18],[x,x>39?0:2],...(x===78?[]:[[x,20],[x,38.5]])])],wege:[[[0,-37],[5,-80],[0,-210]],[[40,38],[36,80],[44,210]],[[-42,-36],[-62,-20],[-80,4],[-66,26],[-42,38]],[[78,-37],[104,-38],[125,-30],[230,-34]]]};
export const STRASSEN=F4?W4.strassen.map(w=>linie(w)):F3?W3.strassen.map(w=>linie(w)):F2?W2.strassen.map(w=>linie(w)):[linie([...HAUPT,...gegen(HAUPT).reverse().slice(1)]),linie(DORFW.slice(0,5)),linie(gegen(DORFW.slice(0,5)))];
export const WEGE=F4?W4.wege.map(w=>linie(w)):F3?W3.wege.map(w=>linie(w)):F2?W2.wege.map(w=>linie(w)):[linie(DORFW.slice(4)),linie(gegen(DORFW.slice(4))),...[SUED,NORD].flatMap(w=>[linie(w),linie(gegen(w))])];
/* Abstand zu Linien. Beginnt mit dem Stück, das zuletzt am nächsten war, und überspringt alles, was sicher weiter weg ist: gleiches Ergebnis, viel schneller */
const strecke=l=>{const s=[];for(const w of l)for(let i=1;i<w.length;i++){const[a,c]=w[i-1],[d,e]=w[i],p=d-a,q=e-c;s.push(a,c,p,q,p*p+q*q||1,Math.min(a,d),Math.max(a,d),Math.min(c,e),Math.max(c,e))}
 const S=new Float64Array(s),n=S.length;let nah=0;const h=(o,x,z)=>{const a=S[o],c=S[o+1],p=S[o+2],q=S[o+3],t=Math.min(1,Math.max(0,((x-a)*p+(z-c)*q)/S[o+4])),u=x-a-p*t,v=z-c-q*t;return u*u+v*v};
 return(x,z)=>{let b=h(nah,x,z);for(let o=0;o<n;o+=9){const u=x<S[o+5]?S[o+5]-x:x>S[o+6]?x-S[o+6]:0,v=z<S[o+7]?S[o+7]-z:z>S[o+8]?z-S[o+8]:0;if(u*u+v*v>b+1e-6)continue;const e=h(o,x,z);if(e<b){b=e;nah=o}}return Math.sqrt(b)}};
/* Abstände einmal im Raster ausrechnen, danach nur noch nachsehen */
const AX=236,AZ=236,feld=f=>{const w=2*AX+1,h=2*AZ+1,d=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)d[j*w+i]=f(i-AX,j-AZ);return(x,z)=>{const a=Math.min(w-1.01,Math.max(0,x+AX)),b=Math.min(h-1.01,Math.max(0,z+AZ)),i=a|0,j=b|0,u=a-i,v=b-j,k=j*w+i;return(d[k]*(1-u)+d[k+1]*u)*(1-v)+(d[k+w]*(1-u)+d[k+w+1]*u)*v}};
export const flussAbst=feld(strecke([FLUSS])),strasseAbst=feld(strecke(STRASSEN)),pfadAbst=feld(strecke(WEGE)),wegAbst=(x,z)=>Math.min(strasseAbst(x,z),pfadAbst(x,z)),seeAbst=(x,z)=>flussAbst(x,z)/FB;
export const WASSER=-1.15;
/* Brücken: x, z, Richtung der Fahrbahn, halbe Länge, halbe Breite */
/* Felsrücken teilen das Waldgebirge, drei Durchgänge bleiben frei */
const GRATE=[[[4,-82],[8,-62],[2,-48],[6,-41]],[[8,-16],[14,-11],[17,-8]],[[14,20],[9,31],[12,39]],[[10,63],[16,82]],[[46,-24],[58,-19],[70,-22]],[[-64,-34],[-50,-38]],[[44,33],[54,40]],[[-52,40],[-46,52]]];
export const FELSEN=F3?GRATE.flatMap(g=>linie(g,4)).filter(([x,z])=>wegAbst(x,z)>6).map(([x,z],i)=>[x+(hash(i,1)-.5)*1.6,z+(hash(i,2)-.5)*1.6,2.6+hash(i,3)*1.6]):[],felsAbst=F3?feld((x,z)=>{let b=99;for(const f of FELSEN)b=Math.min(b,Math.hypot(x-f[0],z-f[1]));return b}):()=>99;
export const BRUECKEN=F3||F4?[]:F2?[[-42,52,1.41,10.5,3.9]]:[[0,0,Math.atan2(2,20),10.5,3.9],[-19,49,Math.atan2(-1,19)*.6,10.5,3.9],[19,-49,Math.atan2(-1,19)*.6,10.5,3.9]];
export function aufBruecke(x,z,rand=0){for(const[a,b,w,l,h,flach]of BRUECKEN){const c=Math.cos(w),s=Math.sin(w),u=(x-a)*c-(z-b)*s,v=(x-a)*s+(z-b)*c;if(Math.abs(u)<l&&Math.abs(v)<h-rand)return flach?WASSER+.72:.28+.75*(1-(u/l)**2)}return null}
/* Flugfelder hinter den Startplätzen: ebenes Rechteck mit Rollbahn und vier Standplätzen */
const WESTF={x:-105,z:-24,k:1},OSTF=F2?{x:58,z:4,k:1,gross:true}:{x:105,z:24,k:-1};export const FLUGFELD=TAUSCH?{ich:OSTF,feind:WESTF}:{ich:WESTF,feind:OSTF},FELD_A=18,FELD_B=11.5,feldAbst=(s,x,z)=>Math.max(Math.abs(x-FLUGFELD[s].x)-FELD_A,Math.abs(z-FLUGFELD[s].z)-FELD_B),flugAbst=(x,z)=>Math.min(feldAbst('ich',x,z),feldAbst('feind',x,z));
export const parkplatz=(s,i)=>{const f=FLUGFELD[s];return{x:f.x+f.k*(-13.5+9*i),z:f.z+f.k*5}};
/* große Flugzeughalle und Turm neben dem Flugfeld: Mitte, halbe Breite, halbe Tiefe */
export const HALLE=F2?{x:58,z:-13,a:17,b:5}:null,TURM=F2?[35,-14.5]:null,hallenAbst=(x,z)=>HALLE?Math.max(Math.abs(x-HALLE.x)-HALLE.a,Math.abs(z-HALLE.z)-HALLE.b):99;
const HALLP=[];if(HALLE){for(let i=-5;i<6;i++)for(let j=-1;j<2;j++)HALLP.push([HALLE.x+i*3,HALLE.z+j*2.8]);for(const i of[-1.2,1.2])for(const j of[-1.2,1.2])HALLP.push([TURM[0]+i,TURM[1]+j])}
/* Platz der Flugfeld-Modelle samt Rollbahn und Hangar: dort ist der Boden eben und nichts wächst */
const kasten=(x,z,a,b,X,Z)=>Math.max(Math.abs(X-x)-a,Math.abs(Z-z)-b),platzAbst1=(f,x,z)=>Math.min(kasten(f.x,f.z,FELD_A,FELD_B,x,z),kasten(f.x,f.z-6.4*f.k,23.4,4.8,x,z),f.gross?kasten(f.x,f.z-16.7*f.k,18,6,x,z):kasten(f.x+11.6*f.k,f.z-18*f.k,8,4.8,x,z));
export const platzAbst=(x,z)=>Math.min(platzAbst1(FLUGFELD.ich,x,z),platzAbst1(FLUGFELD.feind,x,z));
/* Gefangenenlager: Mitte, halbe Breite, halbe Tiefe; Baracken [x, z] quer, Wachtürme */
export const LAGER=LAGERK?{x:74,z:-46,a:17,b:14,baracken:[[64,-53],[74,-55],[84,-53]],tuerme:[[58.5,-58.5],[89.5,-58.5],[89.5,-33.5]]}:null;if(LAGER){for(const[x,z]of LAGER.baracken)for(const d of[-2.8,0,2.8])HALLP.push([x+d,z]);HALLP.push(...LAGER.tuerme)}for(const f of FELSEN)HALLP.push(f);
/* Kirche am Marktplatz und das große Haus im Osten: Mitte, halbe Breite, halbe Tiefe */
export const STADT=F4?{hq:HQK,kirche:{x:12,z:-11,a:6.5,b:3},amt:{x:91,z:-15,a:7.5,b:4}}:null,inStadt=(x,z)=>F4&&x>-52&&x<98&&Math.abs(z)<49;if(STADT)for(const g of[STADT.kirche,STADT.amt])for(let i=-g.a+1.5;i<g.a;i+=2.4)for(const j of g.b>3.5?[-2,2]:[0])HALLP.push([g.x+i,g.z+j]);
/* Sperrpunkte: Hangars der Flugfelder, große Halle, Lager, Kirche und Palais */
export const HUETTEN=['ich','feind'].flatMap(s=>{const f=FLUGFELD[s];return f.gross?[]:[7,10,13,16].flatMap(a=>[16.4,19.6].map(b=>[f.x+f.k*a,f.z-f.k*b]))}).concat(HALLP);
export const ORTE=F4?[{name:'Marktplatz',x:0,z:2},...(HQK?[{name:'Kirchviertel',x:40,z:-36},{name:'Hauptquartier',x:78,z:-1}]:[{name:'Nordviertel',x:0,z:-37},{name:'Südviertel',x:0,z:39}])]:F3?[{name:'Talheim',x:-35,z:12},{name:'Passhöhe',x:12,z:6},LAGERK?{name:'Lager',x:74,z:-43}:{name:'Hinterberg',x:84,z:-4}]:F2?[{name:'Mühlbach',x:-27,z:3},{name:'Flugfeld',x:58,z:4},{name:'Hochried',x:12,z:-43}]:[{name:'Westdorf',x:-50,z:36},{name:'Brückstadt',x:0,z:0},{name:'Ostdorf',x:50,z:-36}],ORT_R=13;
/* Häuser rund um die Orte, mit Abstand zu Straße und Fluss */
const HALB=[];for(const[ox,oz,n]of F4?[]:F3?[[-35,12,7],[84,-4,LAGERK?4:7]]:F2?[[-27,3,8],[12,-43,7],[92,-4,3]]:[[-50,36,7],[0,0,5]])for(let i=0,k=0;i<400&&k<n;i++){const a=hash(i,ox)*6.283,r=7+hash(i,3)*15,x=ox+Math.cos(a)*r*(ox?1:1.5),z=oz+Math.sin(a)*r;if(!ox&&x>-11||wegAbst(x,z)<5.3||(F2||F3)&&flugAbst(x,z)<6||felsAbst(x,z)<8||flussAbst(x,z)<11||HALB.some(h=>Math.hypot(h[0]-x,h[1]-z)<8))continue;HALB.push([x,z,(hash(i,9)-.5)*.5+(hash(i,4)>.5?Math.PI/2:0),1.1+hash(i,5)*.4,.9+hash(i,6)*.15,1+(hash(i,7)>.65?.65:0)]);k++}
/* Stadt: Häuserzeilen an den Straßen. Leute kommen zwischen den Häusern durch, Fahrzeuge nicht. */
if(F4)STRASSEN.forEach((w,n)=>{let weg=3;for(let i=1;i<w.length;i++){const[a,b]=w[i-1],[c,d]=w[i],l=Math.hypot(c-a,d-b);while(weg<l){const t=weg/l,X=a+(c-a)*t,Z=b+(d-b)*t,k=HALB.length+n*50;weg+=7.3;for(const q of[1,-1]){const x=X-(d-b)/l*q*6.9,z=Z+(c-a)/l*q*6.9;if(!inStadt(x,z)||wegAbst(x,z)<6||flugAbst(x,z)<7||hash(k,q*7+i)<.16||HALLP.some(p=>Math.hypot(p[0]-x,p[1]-z)<6.5)||Math.hypot(x,z-2)<13||Math.hypot(x-78,z+1)<11||HALB.some(h=>Math.hypot(h[0]-x,h[1]-z)<6.8))continue;HALB.push([x,z,Math.atan2(-(d-b),c-a),1.25+hash(k,q+2)*.3,1+hash(k,q+4)*.15,[.95,.95,1.9,1.9][Math.floor(hash(k,q+6)*4)]])}}weg-=l}});
export const HAEUSER=F2||F3||F4?HALB:beide(HALB);
/* Große Bauwerke außerhalb der Hausplätze: [Modell, x, z, Drehung (0 = Vorderseite nach Osten), Maßstab, halbe Tiefe, halbe Breite]. Sie sperren wie Häuser. */
const S=-Math.PI/2;export const BAUTEN=F4?[['kleine_kirche',12,-11,S,.56,5.1,4.4],['palais',91,-15,S,.48,6,7.3],['friedhof',25,-17,Math.PI,.5,5.1,4.7],['jugendstilvilla',60,-18,S,.5,4.3,4.7]]:F3?[['jagdschloss',42,-53,S,.5,2.7,4.4],['kleine_burgruine',7,-66,Math.PI,.45,5.3,6.7],['kleiner_aussichtsturm',13,73,S,.6,2.1,2.1],['holzkohlemeiler',-20,-40,0,.55,3,3],['torfgraeben',70,32,0,.5,2.5,2.7]]:F2?[['bauerngehoeft',-60,26,0,.42,5,4.8]]:[];
for(const[,x,z,w,,a,b]of BAUTEN){const c=Math.cos(w),s=Math.sin(w),reihe=h=>{const r=Math.max(0,h-2),n=Math.ceil(r/1.4);return n?Array.from({length:n+1},(_,i)=>-r+2*r*i/n):[0]};for(const u of reihe(a))for(const v of reihe(b))HUETTEN.push([x+u*c+v*s,z-u*s+v*c])}
const WAELDER=F4?[[-76,-62,17],[-66,62,16],[-98,44,14],[-68,-2,7],[110,-62,15],[106,60,14],[-24,-66,12],[18,66,13],[62,-66,13],[70,66,11],[-21,-17,9],[-21,20,9],[20,20,9],[21,-24,6],[59,19,8],[59,-18,8],[-108,-60,13]]:F3?[[-70,-26,15],[-30,-50,16],[-12,-9,9],[-14,28,10],[-64,46,17],[-34,64,15],[-95,40,15],[-100,-60,17],[28,-60,16],[32,-16,11],[32,22,11],[30,68,15],[64,56,17],[108,-34,15],[106,-64,15],[56,-68,12],[-6,-64,11],[-6,72,12],[66,14,10],[44,-10,7],[-4,-40,8],[-76,72,15],[52,-32,8],[100,-14,8],[24,34,7]]:F2?[[-60,-34,15],[-30,-56,14],[-4,-20,10],[30,-18,8],[-6,36,13],[24,50,15],[92,-48,18],[52,-60,17],[-74,30,10],[-110,42,13],[-94,-62,17],[60,60,14],[100,52,15],[-14,-70,11],[-66,74,10],[112,0,9]]:beide([[-60,-24,14],[-36,-50,17],[-22,-30,9],[-27,26,8],[-84,56,15],[-108,-52,16],[-38,66,11],[-112,34,9],[-34,-12,7]]);
/* Felder: x, z, Breite, Tiefe, Drehung, Sorte (0 Getreide, .6 Rüben, 1 gepflügt) */
export const FELDER=F4?[[-100,20,20,12,.05,0],[-66,-52,14,12,.3,.6],[-84,-48,14,16,-.1,1],[-88,62,18,14,.2,0],[40,-64,18,14,0,.6],[-10,64,18,12,.1,0]]:F3?[[-76,-4,18,9,.05,0],[-84,24,20,12,.1,.6],[-52,-20,12,10,.5,1],[104,12,16,9,.1,0],[-20,42,13,10,.4,.6]]:F2?[[24,2,24,17,.35,0],[-78,-8,22,14,.05,.6],[-30,24,20,14,-.2,0],[36,-54,16,12,.1,1],[88,38,24,13,-.1,0],[72,-46,18,12,.2,.6],[-66,-58,18,14,0,0]]:beide([[-70,-5,30,13,-.03,0],[-44,17,20,13,-.35,.6],[-104,58,18,20,.1,1],[-88,36,18,16,.6,0],[-84,-62,24,20,.1,0],[-52,-66,14,16,0,.6]]);
const blob=(l,x,z,k)=>{let b=9;for(const[a,c,r]of l){const d=Math.hypot(x-a,z-c)/r;if(d<b)b=d}return b+(b<2?(wolkig(x/8+k,z/8+k)-.5)*.55:0)};
export const imWald=(x,z)=>Math.abs(x)<HX&&Math.abs(z)<HZ&&blob(WAELDER,x,z,0)<1&&wegAbst(x,z)>4&&flussAbst(x,z)>9&&flugAbst(x,z)>4&&hallenAbst(x,z)>5&&felsAbst(x,z)>2.8&&!(LAGER&&Math.abs(x-LAGER.x)<LAGER.a+4&&Math.abs(z-LAGER.z)<LAGER.b+4);
export function feldBei(x,z){for(let i=0;i<FELDER.length;i++){const[a,b,w,h,d]=FELDER[i],c=Math.cos(d),s=Math.sin(d),u=(x-a)*c+(z-b)*s,v=-(x-a)*s+(z-b)*c,r=Math.min(w/2-Math.abs(u),h/2-Math.abs(v));if(r>0)return[i,r]}return null}
const EBEN=[];
export function hoehe(x,z){const e=Math.max(Math.abs(x)-HX-8,Math.abs(z)-HZ-8,0),t=Math.min(1,e/120),f=flussAbst(x,z);let h=(rausch(x/42+5,z/42+9)*.7+rausch(x/19+2,z/19)*.3-(F3?.3:.42))*(F3?4.6:2.8)+t*t*(3-2*t)*(wolkig(x/80+2,z/80)*(F3?74:36)-5)*weich(12,70,f);
 if(f<20){h*=weich(8,20,f);h-=2.9*weich(FB+2.6,FB-2.4,f)}const q=platzAbst(x,z);if(q<8){const w=weich(1,8,q);h=h*w+.15*(1-w)}if(F3){const g=felsAbst(x,z);if(g<8)h+=3.6*weich(7.5,1,g)}for(const[a,b,c,d,y]of EBEN){const q=kasten(a,b,c,d,x,z);if(q<4)h=y+(h-y)*weich(0,4,q)}return h}
/* ebener Grund unter großen Bauwerken und den Baracken: Mitte, halbe Breite, halbe Tiefe, Höhe */
{const l=BAUTEN.map(([,x,z,w,,a,b])=>Math.abs(Math.sin(w))>.7?[x,z,b,a]:[x,z,a,b]);if(LAGER)l.push([74,-54,18,6]);EBEN.push(...l.map(e=>[...e,hoehe(e[0],e[1])]))}
/* Punkt auf der Flussmitte, der (x, z) am nächsten liegt, und die Richtung quer dazu */
export function flussMitte(x,z){let b=1e9,o=null;for(let i=1;i<FLUSS.length;i++){const[a,c]=FLUSS[i-1],[d,e]=FLUSS[i],p=d-a,q=e-c,t=Math.min(1,Math.max(0,((x-a)*p+(z-c)*q)/(p*p+q*q||1))),X=a+p*t,Z=c+q*t,h=(x-X)**2+(z-Z)**2;if(h<b){b=h;const l=Math.hypot(p,q);let nx=-q/l,nz=p/l;if(nx<0){nx=-nx;nz=-nz}o=[X,Z,Math.atan2(-nz,nx)]}}return o}
/* Standhöhe einer Einheit, auch auf Brücken */
export const stand=(x,z)=>{const b=flussAbst(x,z)<13?aufBruecke(x,z):null;return b===null?hoehe(x,z):Math.max(b+.12,hoehe(x,z))};
