/* Welches Gebäude auf welchem Hausplatz steht. Die Plätze selbst (karte.js) und damit alle Regeln bleiben unverändert. Bisher nur das Flusstal, die anderen Karten nutzen die Dorfhäuser aus haeuser.js. */
import {KARTE} from './ablage.js';
import {HAEUSER,ORTE,wegAbst,flussAbst} from './karte.js';
/* gr: Maßstab, vorn: Seite der Haustür im Modell (Bogenmaß, 0 = +x) */
export const ALPEN={alpenhaus_1stoeckig:{gr:.46},alpenhaus_2stoeckig:{gr:.46},alpenhaus_klein_mit_zaun:{gr:.39},kleine_kirche:{gr:.38},gaststube_schenke:{gr:.42,vorn:-Math.PI/2},dorfschule:{gr:.5,vorn:Math.PI},alter_holzstadel:{gr:.46,vorn:Math.PI/2},alter_kornspeicher:{gr:.45},kleine_kapelle:{gr:.62},stockhaus_krueppelwalm:{gr:.74},
 dorfbrunnen:{gr:.6},bildstock:{gr:.62,vorn:-Math.PI/2},holzstoss_kurz:{gr:.62},strohschober:{gr:.55},handwagen:{gr:.62},taubenschlag:{gr:.55},wassermuehle:{gr:.52}};
const[E,Z,G,K,W,S,H,O,P,M]=Object.keys(ALPEN);
/* Westdorf gerade, Ostdorf ungerade Nummern bis 13, ab 14 Brückstadt. Kirche, Wirtshaus, Schule und Kapelle gibt es nur einmal. */
const PLAETZE=[H,G, K,P, Z,M, O,Z, G,H, E,E, Z,Z, W,S, H,O, E,Z, M,E, E,G];
export const AN=KARTE==='flusstal'&&HAEUSER.length===PLAETZE.length;
export const HAUSART=AN?PLAETZE:[];
/* Kleine Sachen am Rand: [Modell, x, z, Drehung, freier Umkreis]. Sie sind nur Schmuck und sperren nichts. */
export const DEKO=[];
if(AN){const frei=(x,z,weg,r)=>wegAbst(x,z)>weg&&flussAbst(x,z)>10&&!HAEUSER.some(h=>Math.hypot(h[0]-x,h[1]-z)<3.7+r)&&!DEKO.some(d=>Math.hypot(d[1]-x,d[2]-z)<d[4]+2.2);
 const setz=(art,x,z,weg,r,dreh)=>{for(let q=0;q<14;q+=.5)for(let i=0;i<16;i++){const a=i/16*6.283+q,X=x+Math.cos(a)*q,Y=z+Math.sin(a)*q;if(frei(X,Y,weg,r)){DEKO.push([art,X,Y,dreh??a,r]);return}}};
 const[west,bruck,ost]=ORTE;setz('dorfbrunnen',west.x,west.z,4,2.2);setz('dorfbrunnen',ost.x,ost.z,4,2.2);setz('taubenschlag',-22,1,4.2,1.1);setz('bildstock',-40,8,3.4,.9);setz('bildstock',40,-8,3.4,.9);setz('handwagen',-57,31,3.8,1.2,.7);setz('handwagen',28,9,3.8,1.2,2.2);
 for(const n of[0,9,10,17,20])setz('holzstoss_kurz',HAEUSER[n][0]-3.4,HAEUSER[n][1]-3.8,4,1.2);
 for(const[x,z]of[[-72,-5],[72,5],[-68,0],[-104,52]])setz('strohschober',x,z,4,1.8);
 /* Mühle am Ufer südlich von Westdorf, knapp außerhalb des Spielfelds: das Rad schaut zum Fluss */
 DEKO.push(['wassermuehle',-26.6,86.5,-Math.PI/2-.2,6])}
