/* Welches Gebäude auf welchem Hausplatz steht. Die Plätze selbst (karte.js) und damit alle Regeln bleiben unverändert. Bisher nur das Flusstal, die anderen Karten nutzen die Dorfhäuser aus haeuser.js. */
import {KARTE} from './ablage.js';
import {HAEUSER,ORTE,STRASSEN,wegAbst,flussAbst} from './karte.js';
/* gr: Maßstab, vorn: Seite der Haustür im Modell (Bogenmaß, 0 = +x) */
export const ALPEN={alpenhaus_1stoeckig:{gr:.46},alpenhaus_2stoeckig:{gr:.46},alpenhaus_klein_mit_zaun:{gr:.39},kleine_kirche:{gr:.38},gaststube_schenke:{gr:.42,vorn:-Math.PI/2},dorfschule:{gr:.5,vorn:Math.PI},alter_holzstadel:{gr:.46,vorn:Math.PI/2},alter_kornspeicher:{gr:.45},kleine_kapelle:{gr:.62},stockhaus_krueppelwalm:{gr:.74},
 dorfbrunnen:{gr:.6},bildstock:{gr:.62,vorn:-Math.PI/2},holzstoss_kurz:{gr:.62},strohschober:{gr:.55},handwagen:{gr:.62},taubenschlag:{gr:.55},wassermuehle:{gr:.52}};
const[E,Z,G,K,W,S,H,O,P,M]=Object.keys(ALPEN);
/* Westdorf gerade, Ostdorf ungerade Nummern bis 13, ab 14 Brückstadt. Kirche, Wirtshaus, Schule und Kapelle gibt es nur einmal. */
const PLAETZE=[H,G, K,P, Z,M, O,Z, G,H, E,E, Z,Z, W,S, H,O, E,Z, M,E, E,G];
export const AN=KARTE==='flusstal'&&HAEUSER.length===PLAETZE.length;
export const HAUSART=AN?PLAETZE:[];
/* Kleine Sachen am Rand: [Modell, x, z, Drehung, freier Umkreis]. Sie sind nur Schmuck und sperren nichts. */
export const DEKO=[],LATERNEN=[];
/* Wandlaternen neben der Haustür: [x, y, z, Blickrichtung] im Modell */
export const WAND={gaststube_schenke:[[1.36,2.2,4.97,-Math.PI/2],[-1.36,2.2,4.97,-Math.PI/2]],dorfschule:[[-4.5,2.3,1.3,Math.PI],[-4.5,2.3,-1.3,Math.PI]],alpenhaus_2stoeckig:[[4.32,1.95,1.36,0]],stockhaus_krueppelwalm:[[2.91,1.9,-.05,0]]};
if(AN){const frei=(x,z,weg,r)=>wegAbst(x,z)>weg&&flussAbst(x,z)>10&&!HAEUSER.some(h=>Math.hypot(h[0]-x,h[1]-z)<3.7+r)&&!DEKO.some(d=>Math.hypot(d[1]-x,d[2]-z)<d[4]+2.2);
 const setz=(art,x,z,weg,r,dreh)=>{for(let q=0;q<14;q+=.5)for(let i=0;i<16;i++){const a=i/16*6.283+q,X=x+Math.cos(a)*q,Y=z+Math.sin(a)*q;if(frei(X,Y,weg,r)){DEKO.push([art,X,Y,dreh??a,r]);return}}};
 const[west,bruck,ost]=ORTE;setz('dorfbrunnen',west.x,west.z,4,2.2);setz('dorfbrunnen',ost.x,ost.z,4,2.2);setz('taubenschlag',-22,1,4.2,1.1);setz('bildstock',-40,8,3.4,.9);setz('bildstock',40,-8,3.4,.9);setz('handwagen',-57,31,3.8,1.2,.7);setz('handwagen',28,9,3.8,1.2,2.2);
 for(const n of[0,9,10,17,20])setz('holzstoss_kurz',HAEUSER[n][0]-3.4,HAEUSER[n][1]-3.8,4,1.2);
 for(const[x,z]of[[-72,-5],[72,5],[-68,0],[-104,52]])setz('strohschober',x,z,4,1.8);
 /* Mühle am Ufer südlich von Westdorf, knapp außerhalb des Spielfelds: das Rad schaut zum Fluss */
 DEKO.push(['wassermuehle',-26.6,86.5,-Math.PI/2-.2,6])
 /* Straßenlaternen: dreifache an Brunnen, Kirche, Wirtshaus und Schule, einfache in den Orten abwechselnd links und rechts am Randstein */
 const weitWeg=(x,z,r)=>!LATERNEN.some(l=>Math.hypot(l[1]-x,l[2]-z)<r)&&flussAbst(x,z)>11.5&&!HAEUSER.some(h=>Math.hypot(h[0]-x,h[1]-z)<3.5)&&!DEKO.some(d=>Math.hypot(d[1]-x,d[2]-z)<d[4]+.7),
  dreifach=(x,z)=>{for(let q=2.4;q<9;q+=.5)for(let i=0;i<16;i++){const a=i/16*6.283+q,X=x+Math.cos(a)*q,Y=z+Math.sin(a)*q,b=wegAbst(X,Y);if(b>2.95&&b<5.5&&weitWeg(X,Y,7)){LATERNEN.push(['laterne3',X,Y,a]);return}}};
 for(const d of DEKO)if(d[0]==='dorfbrunnen')dreifach(d[1],d[2]);for(const n of[2,14,15])dreifach(HAEUSER[n][0],HAEUSER[n][1]);
 let seite=1;for(const l of STRASSEN){let weg=3;for(let i=1;i<l.length;i++){const[a,b]=l[i-1],[c,d]=l[i],L=Math.hypot(c-a,d-b)||1;for(;weg<L;weg+=1){const t=weg/L,x=a+(c-a)*t,z=b+(d-b)*t;if(!ORTE.some(o=>Math.hypot(o.x-x,o.z-z)<19))continue;for(const q of[seite,-seite]){const X=x-(d-b)/L*q*3,Z=z+(c-a)/L*q*3;if(wegAbst(X,Z)>2.85&&weitWeg(X,Z,8.5)){LATERNEN.push(['laterne1',X,Z,Math.atan2(-(d-b),c-a)]);seite=-q;break}}}weg-=L}}}
