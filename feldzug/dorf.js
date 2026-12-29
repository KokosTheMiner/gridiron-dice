/* Welches Gebäude auf welchem Hausplatz steht. Die Plätze selbst (karte.js) und damit alle Regeln bleiben unverändert. Alle Modelle sind vom Spielbesitzer, volle Fassung, eine Datei je Modell (Baukasten D:\Trellis\werkzeug\haeuser2\voll). */
import {KARTE} from './ablage.js';
import {HAEUSER,ORTE,STRASSEN,WEGE,BAUTEN,FLUGFELD,LAGER,TURM,FELDER,wegAbst,flussAbst,platzAbst,inStadt,hash,HX,HZ} from './karte.js';
/* gr: Maßstab, vorn: Seite der Haustür im Modell (Bogenmaß, 0 = +x) */
export const ALPEN={alpenhaus_1stoeckig:{gr:.46},alpenhaus_2stoeckig:{gr:.46},alpenhaus_klein_mit_zaun:{gr:.39},kleine_kirche:{gr:.36},gaststube_schenke:{gr:.42},dorfschule:{gr:.5},alter_holzstadel:{gr:.46},alter_kornspeicher:{gr:.45},kleine_kapelle:{gr:.62},stockhaus_krueppelwalm:{gr:.74},
 fachwerk_stockhaus:{gr:.72},stockhaus1:{gr:.72},stockhaus2_balkon:{gr:.72},landhaus_einfach:{gr:.78},reihenhaus_3x:{gr:.46},
 stadthaus_2stoeckig_schmal:{gr:.54},stadthaus_3stoeckig:{gr:.45},stadthaus_4stoeckig:{gr:.47},stadthaus_4stoeckig_breite1:{gr:.47},stadthaus_4stoeckig_breite2:{gr:.47},stadthaus_4stoeckig_stuck:{gr:.47},
 palais:{gr:1},friedhof:{gr:1},jugendstilvilla:{gr:1},jagdschloss:{gr:1},kleine_burgruine:{gr:1},kleiner_aussichtsturm:{gr:1},holzkohlemeiler:{gr:1},torfgraeben:{gr:1},bauerngehoeft:{gr:1},
 stadttor:{gr:.5},stadtmauer_zwischenturm:{gr:1},flugfeldtower:{gr:.7,vorn:Math.PI},flutlichtmast:{gr:.5},lagerbaracke1:{gr:.62,datei:'gefangenenlager_baracken'},lagerbaracke2:{gr:.62,datei:'gefangenenlager_baracken'},lagerwachturm:{gr:.62},
 jagdhochsitz:{gr:.62},verfallene_steinmauer:{gr:.35},holzstoss_lang:{gr:.62},grabhuegel:{gr:.45},kukuruzraeusche:{gr:.6},strohballenhaufen:{gr:.62},
 dorfbrunnen:{gr:.6},bildstock:{gr:.62},holzstoss_kurz:{gr:.62},strohschober:{gr:.55},handwagen:{gr:.62},taubenschlag:{gr:.55},wassermuehle:{gr:.52}};
const[E,Z,G,K,W,S,H,O,P,M,F,A,B,L,R]=Object.keys(ALPEN);
/* Westdorf gerade, Ostdorf ungerade Nummern bis 13, ab 14 Brückstadt. Kirche, Wirtshaus, Schule und Kapelle gibt es nur einmal. */
const FLUSS=KARTE==='flusstal',FF=KARTE.startsWith('flugfeld'),WALD=KARTE.startsWith('waldgebirge'),STADT=KARTE.startsWith('stadt');
/* Stadt: hohe und niedrige Häuser gemischt, nie zweimal dasselbe nebeneinander */
const HOCH=['stadthaus_4stoeckig','stadthaus_4stoeckig_stuck','stadthaus_4stoeckig_breite2','stadthaus_4stoeckig_breite1'],NIEDER=['stadthaus_3stoeckig','stadthaus_2stoeckig_schmal','stadthaus_3stoeckig','stadthaus_4stoeckig_breite1'];
const stadtHaus=()=>{const l=[];HAEUSER.forEach((h,i)=>{const w=h[5]>1.2?HOCH:NIEDER;let n=Math.floor(hash(i,61)*4);for(let k=0;k<4;k++,n++){const a=w[n%4];if(!l.some((b,j)=>b===a&&Math.hypot(HAEUSER[j][0]-h[0],HAEUSER[j][1]-h[1])<9))break}l.push(w[n%4])});return l};
/* Flugfeld: Mühlbach (0–7), Hochried (8–14), Höfe hinter dem Flugplatz. Waldgebirge: Talheim (0–6), Hinterberg. */
export const HAUSART=FLUSS?[H,G, K,P, Z,M, O,Z, G,H, E,E, Z,Z, W,S, H,O, E,Z, M,E, E,G]:FF?[F,L,W,B,P,G,A,F, H,Z,M,E,S,O,R, A,L,F]:WALD?[E,Z,P,M,G,O,W, H,Z,E,M,G,E,O]:stadtHaus();
/* Kleine Sachen am Rand: [Modell, x, z, Drehung, freier Umkreis]. Sie sind nur Schmuck und sperren nichts. */
export const DEKO=[],LATERNEN=[];
/* Wandlaternen neben der Haustür: [x, y, z, Blickrichtung] im Modell */
export const WAND={alpenhaus_2stoeckig:[[4.32,1.95,1.36,0]],stockhaus_krueppelwalm:[[2.66,1.9,.2,0]]};
/* Laternen, die schon am Modell hängen: Mitte des Glases */
export const LAMPE={gaststube_schenke:[[5,2.62,1.58],[5,2.62,-1.25],[-5,2.48,-1.6],[-5,2.48,1.25]],dorfschule:[[5.02,3.23,.07]],jugendstilvilla:[[1.93,2.98,-7.61]]};
/* große Bauwerke aus karte.js */
for(const[art,x,z,w,k,a,b]of BAUTEN)DEKO.push([art,x,z,w,Math.max(a,b)+.8,k/ALPEN[art].gr]);
const frei=(x,z,weg,r)=>platzAbst(x,z)>r+1&&wegAbst(x,z)>weg&&flussAbst(x,z)>10&&!HAEUSER.some(h=>Math.hypot(h[0]-x,h[1]-z)<3.7+r)&&!DEKO.some(d=>Math.hypot(d[1]-x,d[2]-z)<d[4]+2.2);
 const setz=(art,x,z,weg,r,dreh)=>{for(let q=0;q<14;q+=.5)for(let i=0;i<16;i++){const a=i/16*6.283+q,X=x+Math.cos(a)*q,Y=z+Math.sin(a)*q;if(frei(X,Y,weg,r)){DEKO.push([art,X,Y,dreh??a,r]);return}}};
 if(FLUSS){const[west,bruck,ost]=ORTE;setz('dorfbrunnen',west.x,west.z,4,2.2);setz('dorfbrunnen',ost.x,ost.z,4,2.2);setz('taubenschlag',-22,1,4.2,1.1);setz('bildstock',-40,8,3.4,.9);setz('bildstock',40,-8,3.4,.9);setz('handwagen',-57,31,3.8,1.2,.7);setz('handwagen',28,9,3.8,1.2,2.2);
 for(const n of[0,9,10,17,20])setz('holzstoss_kurz',HAEUSER[n][0]-3.4,HAEUSER[n][1]-3.8,4,1.2);
 for(const[x,z]of[[-72,-5],[72,5],[-68,0],[-104,52]])setz('strohschober',x,z,4,1.8);
 /* Mühle am Ufer südlich von Westdorf, knapp außerhalb des Spielfelds: das Rad schaut zum Fluss */
 DEKO.push(['wassermuehle',-26.6,86.5,-Math.PI/2-.2,6])}
 if(FF){const[dorf,,alm]=ORTE;DEKO.push(['flugfeldtower',...TURM,-Math.PI/2,5]);setz('dorfbrunnen',dorf.x,dorf.z,4,2.2);setz('dorfbrunnen',alm.x,alm.z,4,2.2);setz('taubenschlag',-52,16,4.2,1.1);setz('bildstock',-8,8,3.4,.9);setz('bildstock',26,-38,3.4,.9);setz('grabhuegel',-98,58,6,4);
  for(const[x,z]of[[34,8],[16,12],[-86,-14],[96,42],[80,38]])setz('strohballenhaufen',x,z,3.6,1.6);setz('kukuruzraeusche',-50,34,4,2,0);setz('kukuruzraeusche',26,-58,4,2,1);setz('strohschober',38,-50,4,1.8);setz('handwagen',-66,18,3.8,1.2,.7);setz('handwagen',-14,4,3.8,1.2,2);for(const n of[1,9,11,15])setz('holzstoss_lang',HAEUSER[n][0]-3.4,HAEUSER[n][1]-3.8,4,1.9)}
 if(WALD){setz('dorfbrunnen',ORTE[0].x,ORTE[0].z,4,2.2);for(const[x,z]of[[-64,-14],[-10,38],[22,-24],[96,18]])setz('jagdhochsitz',x,z,4.5,1.8);for(const n of[1,3,5,8,10])setz('holzstoss_lang',HAEUSER[n][0]-3.4,HAEUSER[n][1]-3.8,4,1.9);setz('holzstoss_kurz',-27,-41,4,1.2);setz('holzstoss_kurz',-22,-47,4,1.2);
  setz('bildstock',-54,8,3.4,.9);setz('bildstock',14,-1,3.4,.9);setz('strohschober',-72,-4,4,1.8);setz('strohschober',-84,20,4,1.8);setz('handwagen',-40,18,3.8,1.2,1);DEKO.push(['verfallene_steinmauer',30,84,Math.PI/2,2]);
  if(LAGER){LAGER.baracken.forEach(([x,z],i)=>DEKO.push([i%2?'lagerbaracke2':'lagerbaracke1',x,z,0,4.5]));LAGER.tuerme.forEach(([x,z],i)=>DEKO.push(['lagerwachturm',x,z,i*1.57,2.6]))}}
 if(STADT){DEKO.push(['dorfbrunnen',-7.2,-5.4,.78,2.6,.8]);/* Stadtmauer mit Tor am Ostrand, knapp außerhalb des Spielfelds; am Feldweg im Norden bleibt eine Lücke */
  const X=131.5,T=-4.6;DEKO.push(['stadttor',X,T,Math.PI,5]);for(const[z,k]of[[T-13.4,.43],[-45.5,.5],[-65.5,.5],[T+14.6,.5],[T+34.7,.5],[T+54.8,.5],[T+74.9,.5]])DEKO.push(['stadtmauer_zwischenturm',X,z,Math.PI,3,k])}
 /* Flutlicht an den Flugfeldern, zum Platz gedreht */
 for(const s of['ich','feind']){const f=FLUGFELD[s];for(const[a,b]of f.gross?[[-20.5,13],[20.5,13],[20.5,-9]]:[[-20.5,12],[20.5,12]]){const x=f.x+f.k*a,z=f.z+f.k*b;if(wegAbst(x,z)>3&&!HAEUSER.some(h=>Math.hypot(h[0]-x,h[1]-z)<4.5))DEKO.push(['flutlichtmast',x,z,Math.atan2(-(f.z-z),f.x-x),1.2])}}
 /* Straßenlaternen: dreifache an Kirche, Wirtshaus und Schule (der Brunnen leuchtet selbst), einfache in den Orten abwechselnd links und rechts am Randstein */
 const weitWeg=(x,z,r)=>!LATERNEN.some(l=>Math.hypot(l[1]-x,l[2]-z)<r)&&flussAbst(x,z)>11.5&&!HAEUSER.some(h=>Math.hypot(h[0]-x,h[1]-z)<3.5)&&!DEKO.some(d=>Math.hypot(d[1]-x,d[2]-z)<(d[0]==='dorfbrunnen'?6:d[4]+.7)),
  dreifach=(x,z)=>{for(let q=2.4;q<9;q+=.5)for(let i=0;i<16;i++){const a=i/16*6.283+q,X=x+Math.cos(a)*q,Y=z+Math.sin(a)*q,b=wegAbst(X,Y);if(b>2.95&&b<5.5&&weitWeg(X,Y,7)){LATERNEN.push(['laterne3',X,Y,a]);return}}};
 for(const n of FLUSS?[2,14,15]:FF?[2,4,12]:WALD?[2,6]:[])dreifach(HAEUSER[n][0],HAEUSER[n][1]);
 let seite=1;for(const l of FF||WALD?[...STRASSEN,...WEGE]:STRASSEN){let weg=3;for(let i=1;i<l.length;i++){const[a,b]=l[i-1],[c,d]=l[i],L=Math.hypot(c-a,d-b)||1;for(;weg<L;weg+=1){const t=weg/L,x=a+(c-a)*t,z=b+(d-b)*t;if(STADT?!inStadt(x,z):!ORTE.some(o=>!['Passhöhe','Lager'].includes(o.name)&&Math.hypot(o.x-x,o.z-z)<19)||platzAbst(x,z)<3)continue;for(const q of[seite,-seite]){const X=x-(d-b)/L*q*3,Z=z+(c-a)/L*q*3;if(wegAbst(X,Z)>2.85&&weitWeg(X,Z,STADT?11:8.5)){LATERNEN.push(['laterne1',X,Z,Math.atan2(-(d-b),c-a)]);seite=-q;break}}}weg-=L}}
