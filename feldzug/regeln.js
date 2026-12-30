/* Regeln des Rundenspiels ohne Hexfelder: Bewegungsbereich, Sicht, Kampf, Computergegner. Kein Bild. */
import {EINHEIT,rangErf} from './einheiten.js';
import {HX,HZ,flussAbst,strasseAbst,pfadAbst,imWald,feldBei,HAEUSER,ORTE,ORT_R,aufBruecke,BRUECKEN,flussMitte,FLUGFELD,feldAbst,flugAbst,parkplatz,HUETTEN,HALLE,hallenAbst,felsAbst} from './karte.js';
export const NX=2*HX,NZ=2*HZ,N=NX*NZ,mx=i=>i%NX+.5-HX,mz=i=>(i/NX|0)+.5-HZ,zelle=(x,z)=>Math.min(NZ-1,Math.max(0,Math.floor(z+HZ)))*NX+Math.min(NX-1,Math.max(0,Math.floor(x+HX)));
/* ---- Untergrund: 0 Wiese, 1 Feld, 2 Wald, 3 Straße, 4 Feldweg, 5 Wasser, 6 Haus ---- */
export const LAND=new Uint8Array(N),LANDNAME=['Wiese','Feld','Wald','Straße','Feldweg','Fluss','Haus','Flugfeld','Fels'];
const HP=new Float64Array([...HAEUSER,...HUETTEN].flatMap(h=>[h[0],h[1]])),hausAbst=(x,z)=>{let b=9801;for(let i=0;i<HP.length;i+=2){const u=x-HP[i],v=z-HP[i+1],d=u*u+v*v;if(d<b)b=d}return Math.sqrt(b)};
function landBei(i){const x=mx(i),z=mz(i);LAND[i]=aufBruecke(x,z,.4)!==null?3:flussAbst(x,z)<6?5:felsAbst(x,z)<2.6?8:hausAbst(x,z)<2.4?6:flugAbst(x,z)<0?7:strasseAbst(x,z)<2.6?3:pfadAbst(x,z)<2.2?4:imWald(x,z)?2:feldBei(x,z)?1:0}
/* Wegkosten je Meter; Räder profitieren am meisten von Straßen */
const KOSTEN={rad:[1.15,1.5,3.4,.5,.68],kette:[1,1.12,2.1,.8,.88],fuss:[1,1.08,1.35,.9,.92]};
/* bei Regen wird der Boden weich: Räder bleiben fast stecken, nur feste Straßen helfen */
const KOSTEN_NASS={rad:[1.75,2.3,4.2,.62,1.5],kette:[1.15,1.35,2.4,.84,1.05],fuss:[1.06,1.2,1.42,.92,1]},/* Bergführer: Wald und Acker wie Wiese, Regen zählt nicht */
 KOSTEN_BERG=Object.fromEntries(Object.entries(KOSTEN).map(([k,[w,,,s,p]])=>[k,[w,w,w,s,p]])),kosten=u=>(kann(u,'berg')?KOSTEN_BERG:nass()?KOSTEN_NASS:KOSTEN)[fahrart(u)];
export const nass=()=>S.wetter==='regen'||S.wetter==='starkregen';
/* luft: so stark wirken Angriffe aus der Luft */
export const WETTER={sonne:{name:'Sonne',sicht:1,luft:1,text:'Gute Sicht, trockene Wege.'},nacht:{name:'Klare Nacht',sicht:.8,luft:1,text:'Im Dunkeln sehen alle ein Fünftel kürzer, die Wege sind trocken.'},regen:{name:'Regen',sicht:.8,luft:.75,text:'Räder kommen abseits fester Straßen kaum voran, alle sehen etwas kürzer, Flugzeuge treffen schlechter.'},starkregen:{name:'Starkregen',sicht:.65,luft:.5,text:'Flugzeuge können weder starten noch angreifen, nur heimfliegen und landen. Alle sehen ein Drittel kürzer, Räder kommen kaum voran.'},nebel:{name:'Bodennebel',sicht:.55,luft:.75,text:'Alle sehen nur etwa halb so weit, Flugzeuge treffen schlechter.'}};
export const startGrund=u=>luft(u)&&!u.oben&&!u.notland&&S.wetter==='starkregen'?'Bei Starkregen kann kein Flugzeug starten.':'';
/* Bei Starkregen greift auch niemand an, der schon in der Luft ist; gilt für beide Seiten */
export const luftSperre=u=>luft(u)&&S.wetter==='starkregen';
/* was das Wetter für genau diese Einheit bedeutet */
export function wetterFolge(u){const w=WETTER[S.wetter];if(!w||w.sicht===1||u.art==='bunker')return'';const p=v=>Math.round((1-v)*100)+' %',sicht='sieht '+p(w.sicht)+' kürzer';if(luft(u))return w.name+': '+(startGrund(u)?'kann nicht starten.':luftSperre(u)?'kein Angriff, nur heimfliegen und landen.':'trifft '+p(w.luft)+' schwächer.');if(!nass())return w.name+': '+sicht+'.';if(kann(u,'berg'))return w.name+': '+sicht+', der weiche Boden bremst nicht.';const f=fahrart(u),k=i=>p(KOSTEN[f][i]/KOSTEN_NASS[f][i]);return w.name+': kommt auf Wiesen '+k(0)+' weniger weit, auf festen Straßen '+k(3)+', und '+sicht+'.'}
/* Wetterfolge je Gefecht; das erste beginnt immer sonnig */
/* Längerer Regen wird ab dem zweiten Tag zum Starkregen, höchstens zwei Tage am Stück, danach wechseln Regen und Starkregen ab */
const guss=(tag,dauer)=>dauer<3||tag===1||tag>3&&tag%2===0?'regen':'starkregen';
export function wetterBei(nr,runde,plan){const w=wetterRoh(nr,runde,plan);if(w.art!=='regen')return w;const tag=w.dauer-w.noch+1,art=guss(tag,w.dauer);let t=tag+1;while(t<=w.dauer&&guss(t,w.dauer)===art)t++;return{art,noch:t-tag,dann:t>w.dauer?w.dann:guss(t,w.dauer)}}
function wetterRoh(nr,runde,plan){if(plan){let r=runde;for(let i=0;;i++){const[art,d]=plan[i%plan.length];if(r<=d)return{art,dauer:d,noch:d-r+1,dann:plan[(i+1)%plan.length][0]};r-=d}}const F=['sonne','regen','sonne','nebel'];let r=runde;for(let i=0;;i++){const d=3+(nr*7+i*5)%3;if(r<=d)return{art:F[(i+nr-1)%4],dauer:d,noch:d-r+1,dann:F[(i+nr)%4]};r-=d}}
/* Platz für Fahrzeuge und für Leute zu Fuß: 1 frei, 0 gesperrt */
const PLATZ={},FURT={},MASSE=[['breit',2.6],['weit',1.9],['eng',.7]];for(const[k]of MASSE){PLATZ[k]=new Uint8Array(N);FURT[k]=new Uint8Array(N)}
function platzBei(i){const x=mx(i),z=mz(i),haus=hausAbst(x,z);for(const[k,r]of MASSE){const p=PLATZ[k][i]=Math.abs(x)>HX-2||Math.abs(z)>HZ-2?0:aufBruecke(x,z,r)!==null?1:flussAbst(x,z)>6+r&&haus>2.5+r?1:0;/* Furten: Wasser und Ufer frei */FURT[k][i]=p||(aufBruecke(x,z,-r)===null&&Math.abs(x)<HX-2&&Math.abs(z)<HZ-2&&flussAbst(x,z)<7+r&&haus>2.5+r?1:0)}}
for(let i=0;i<N;i++){landBei(i);platzBei(i)}
/* ---- Einheiten ---- */
/* weg: Reichweite je Zug auf Wiese; sicht; von/bis: Schussweite; r: Platzbedarf */
/* luftBis: Schussweite gegen fliegende Flugzeuge; tank: Treibstoff in Metern */
export const ART={
 laster:{weg:17,sicht:16,von:0,bis:0,r:2.6},
 flak:{weg:26,sicht:34,von:0,bis:16,luftBis:44,r:2.6,turm:true,salve:true},jaeger:{weg:155,sicht:44,von:0,bis:22,luftBis:30,r:3,luft:true,salve:true,tank:620},erdkampf:{weg:120,sicht:36,von:0,bis:16,luftBis:18,r:3.4,luft:true,salve:true,tank:600},bomber:{weg:145,sicht:34,von:0,bis:14,luftBis:0,r:4.3,luft:true,tank:900,teppich:12},
 panzer:{weg:40,sicht:32,von:0,bis:24,r:2.6,turm:true},infanterie:{weg:22,sicht:34,von:0,bis:15,r:2.3,salve:true},
 pionier:{weg:34,sicht:30,von:0,bis:14,r:2.6,salve:true},bunker:{weg:0,sicht:26,von:18,bis:62,r:3.6,turm:true,bogen:true},
 panzerjaeger:{weg:27,sicht:30,von:0,bis:31,r:2.6},artillerie:{weg:25,sicht:22,von:26,bis:84,r:2.6,bogen:true},aufklaerer:{weg:46,sicht:54,von:0,bis:18,r:2.3,turm:true,salve:true}};
export const KLASSEN=[{name:'Leichter Panzer',angriff:4,schutz:3,weg:42,siege:1,bild:.92},{name:'Mittlerer Panzer',angriff:5.5,schutz:4.6,weg:40,siege:2,bild:.92},{name:'Schwerer Panzer',angriff:7,schutz:6.6,weg:37,siege:3,bild:.9},{name:'Sturmpanzer',angriff:9,schutz:8.2,weg:34,siege:4,bild:.88},{name:'Mammutpanzer',angriff:12,schutz:10.5,weg:31,siege:0,bild:.86}];
export const NAME={infanterie:'Infanterie',panzerjaeger:'Panzerjäger',artillerie:'Artillerie',aufklaerer:'Aufklärer',pionier:'Pioniere',bunker:'Artillerie-Bunker',flak:'Flak',jaeger:'Luftkampfjet',erdkampf:'Erdkampfjet',bomber:'Strategischer Bomber',laster:'Lastwagen'},luft=u=>!!ART[u.art].luft,klassig=u=>u.art==='panzer'&&!u.alt,nenne=u=>klassig(u)?KLASSEN[u.klasse].name:u.art==='panzer'?'Umbaupanzer':NAME[u.art];
/* klassig: neue Kampfpanzer mit fünf Klassen; alle anderen werden Teil für Teil ausgebaut. alt: frühere Bauart */
const teile=u=>u.stufen[0]+u.stufen[1]+u.stufen[2];
/* Modelle wachsen mit dem Ausbau, Panzer etwa auf die doppelte Länge */
export const groesse=u=>u.art==='bunker'?1:luft(u)?1.24+teile(u)*.012:klassig(u)?[.86,.92,.98,1.06,1.14][u.klasse]:u.art==='infanterie'?.9+teile(u)*.007:u.art==='panzer'?.88+teile(u)*.01:(.84+teile(u)*.026)*(gespann(u)?.9:1),/* S-LKW mit angehängtem Geschütz */gespann=u=>['panzerjaeger','artillerie','flak'].includes(u.art)&&u.stufen[2]===1,/* Raketenwerfer auf Rädern, höchste Stufe der Artillerie */rakwerfer=u=>u.art==='artillerie'&&u.stufen[2]===5,radius=u=>u.art==='bunker'?3.8:luft(u)?ART[u.art].r:klassig(u)?[2.5,2.9,3.4,3.9,4.4][u.klasse]:u.art==='panzer'?2.5+teile(u)*.1:u.art==='laster'||u.art==='pionier'?3.3:gespann(u)||rakwerfer(u)?4:['panzerjaeger','artillerie','flak'].includes(u.art)&&!u.stufen[2]?3:2.35+teile(u)*.08;

export const VORTEIL={panzer:{panzer:1,infanterie:1.2,panzerjaeger:1.1,artillerie:1.4,aufklaerer:1.35},infanterie:{panzer:.6,infanterie:1,panzerjaeger:1.5,artillerie:1.5,aufklaerer:.9},
 panzerjaeger:{panzer:1.6,infanterie:.45,panzerjaeger:1,artillerie:.8,aufklaerer:1.4},artillerie:{panzer:.75,infanterie:1.4,panzerjaeger:1.3,artillerie:1.2,aufklaerer:.8},aufklaerer:{panzer:.5,infanterie:1,panzerjaeger:1,artillerie:1.7,aufklaerer:1}};
for(const a in VORTEIL)Object.assign(VORTEIL[a],{pionier:VORTEIL[a].aufklaerer,bunker:{panzer:.8,infanterie:1.1,panzerjaeger:.9,artillerie:.7,aufklaerer:.4}[a]});VORTEIL.pionier={panzer:.6,infanterie:.9,panzerjaeger:1.1,artillerie:1.4,aufklaerer:.9,pionier:1,bunker:1.8};VORTEIL.bunker={...VORTEIL.artillerie};
/* Flugzeuge und Flak; gegen am Boden stehende Flugzeuge sind alle stark */
for(const a in VORTEIL)Object.assign(VORTEIL[a],{flak:{panzer:1.3,infanterie:1.4,panzerjaeger:1,artillerie:1.4,aufklaerer:1.2,pionier:1.1,bunker:1.4}[a],jaeger:1.7,erdkampf:1.7,bomber:1.7});
VORTEIL.flak={panzer:.4,infanterie:.9,panzerjaeger:.7,artillerie:.9,aufklaerer:1,pionier:1,flak:.8,bunker:.3,jaeger:1.35,erdkampf:1.2,bomber:1.5};
VORTEIL.jaeger={panzer:.45,infanterie:.9,panzerjaeger:.9,artillerie:1.2,aufklaerer:1.2,pionier:1.1,flak:.7,bunker:.25,jaeger:1.2,erdkampf:1.7,bomber:2};
VORTEIL.erdkampf={panzer:1.6,infanterie:1,panzerjaeger:1.6,artillerie:2,aufklaerer:1.5,pionier:1.3,flak:1,bunker:1,jaeger:.6,erdkampf:.7,bomber:.8};
VORTEIL.bomber={panzer:1.1,infanterie:1.2,panzerjaeger:1.3,artillerie:2.2,aufklaerer:1.1,pionier:1.3,flak:1.2,bunker:2.6,jaeger:1.7,erdkampf:1.7,bomber:1.7};

for(const a in VORTEIL)VORTEIL[a].laster=a==='flak'?1.1:1.5;VORTEIL.laster={};for(const a in VORTEIL)VORTEIL.laster[a]=.1;
export const BEUTE={laster:[2,'Motorteile'],flak:[0,'Geschützteile'],jaeger:[2,'Motorteile'],erdkampf:[2,'Motorteile'],bomber:[2,'Motorteile'],pionier:[2,'Motorteile'],bunker:[1,'Stahlplatten'],artillerie:[0,'Geschützteile'],panzerjaeger:[0,'Geschützteile'],panzer:[1,'Stahlplatten'],infanterie:[1,'Stahlplatten'],aufklaerer:[2,'Motorteile']};
/* Generäle: eine Fähigkeit und 1 bis 3 zusätzliche Stärkepunkte für die zugeteilte Einheit */
export const KOENNEN={furten:['Furten','Durchquert den Fluss ohne Brücke. Kostet den Schuss dieses Zuges.'],sturm:['Sturmangriff','25 % mehr Angriff.'],spaeher:['Späherblick','Sieht 15 m weiter.'],bollwerk:['Bollwerk','25 % mehr Schutz.'],eile:['Eilmarsch','Kommt 25 % weiter.'],scharf:['Scharfschütze','Schießt 20 % weiter.'],arzt:['Feldscher','Erholt sich um 5 statt um 2.'],kalt:['Kaltblütig','Schlägt 25 % stärker zurück, wenn auf sie geschossen wird.'],trommel:['Trommelfeuer','Nur mit Artillerie: schießt 15 % weiter und trifft auf jede Entfernung immer voll.'],zucht:['Eiserne Disziplin','Alle eigenen Bodeneinheiten im Umkreis von 15 m, auch seine, nehmen 25 % weniger Schaden.'],wecken:['Wiederkehr','Einmal je Gefecht steht eine eigene Bodeneinheit, die im Umkreis von 30 m vernichtet wird, mit 4 Stärke wieder auf.'],schule:['Alte Schule','Einheiten dürfen schon ab Erfahrung 5 statt 7 einen General bekommen.'],granat:['Volle Ladung','Deine Artillerie hat 20 % mehr Angriff. Bunker und geliehene Geschütze nicht.'],stahl:['Stahlwerk','Größere Panzerklassen kosten im Depot 25 % weniger.'],ko:['K.-o.-Schlag','Aus höchstens 14 m Entfernung 50 % mehr Angriff. Wen er dabei trifft, der kommt in der nächsten Runde nur halb so weit.'],ass:['Fliegerass','Nur für Flugzeuge: 50 % mehr Angriff gegen andere Flugzeuge. Flak und Flugzeuge treffen ihn nur halb so stark. Nach einem Abschuss schießt er sicher noch einmal.'],finanz:['Finanzgenie','Nach jedem Gefecht 25 % mehr Geld, auch nach einer Niederlage. Arbeitet im Büro und kann nicht fallen.'],zaeh:['Unbeugsam','Überlebt einmal je Gefecht den vernichtenden Treffer mit 2 Stärke. Danach 50 % mehr Angriff.'],werk:['Werkstatt','Repariert zu Beginn jeder Runde alle eigenen Fahrzeuge im Umkreis von 15 m um 2, auch unter Beschuss.'],tarn:['Tarnung','Im Wald oder hinter einem Haus erst aus nächster Nähe zu entdecken. Ohne vorher zu fahren, verrät ihn dort auch kein Schuss.'],landung:['Luftlandung','Nur mit Infanterie: Ein Hubschrauber bringt sie einmal je Gefecht bis zu 90 m weit.'],berg:['Bergführer','Kommt mit Muli Resi durch Wald, Acker und Regen so leicht wie über eine trockene Wiese.'],haft:['Verhaftung','Nimmt Anführer schon bei höchstens 6 Stärke gefangen, mit jeder Bodeneinheit.'],spion:['Spion','Verrät dir beim Aufstellen und in Runde 1, wo alle Gegner stehen.'],schatten:['Schattenmann','Wird erst aus halber Entfernung entdeckt.']};
export const kann=(u,k)=>u.general?.koennen===k&&(u.general.herz??3)>1,bis=u=>ART[u.art].bis*(kann(u,'scharf')?1.2:1)*(ART[u.art].bogen&&kann(u,'trommel')?1.15:1),NACHSCHUSS=[.5,.6,.7,.8,.9],ass=u=>luft(u)&&kann(u,'ass'),nachschuss=(u,z)=>ass(u)&&luft(z)?1:NACHSCHUSS[rang(u)];
/* Ausbauzweige aller Arten */
const reihe=(a,b)=>s=>'Wert '+(a+b*s);export const AUSBAU={...EINHEIT,pionier:{zweige:[{name:'Bewaffnung',wert:reihe(2,2)},{name:'Panzerung',wert:reihe(3,2)},{name:'Motor',wert:reihe(1,1)}]},laster:{zweige:[{name:'Waffe',wert:reihe(1,0)},{name:'Plane',wert:reihe(2,0)},{name:'Motor',wert:reihe(1,0)}]},bunker:{zweige:[{name:'Geschütz',wert:reihe(7,0)},{name:'Beton',wert:reihe(11,0)},{name:'Fundament',wert:reihe(1,0)}]}};
const WERTE={};for(const a of[...Object.keys(NAME),'panzer'])WERTE[a]=AUSBAU[a].zweige.map(z=>[0,1,2,3,4,5].map(s=>{const w=s=>+z.wert(s).match(/\d+/)[0];return w(0)+(w(s)-w(0))*.6}));
export const wert=(u,i)=>(klassig(u)?(i?KLASSEN[u.klasse].schutz:KLASSEN[u.klasse].angriff):WERTE[u.art][i][u.stufen[i]])*(1+.04*(u.erf-1))*(kann(u,i?'bollwerk':'sturm')?1.25:1)*(u.wut&&!i?1.5:1)*(u.granat&&!i?1.2:1);
/* Eiserne Disziplin: p ist der Platz, an dem u steht oder stehen wird */
export const ZUCHT_R=15,inZucht=(u,p=u)=>!u.oben&&S.einheiten.some(e=>e.seite===u.seite&&kann(e,'zucht')&&(e===u||Math.hypot(e.x-p.x,e.z-p.z)<=ZUCHT_R));
/* Wiederkehr: weckt die Einheit und meldet, wer sie geweckt hat */
export const WECK_R=30,wecke=u=>{if(u.st>0||luft(u)||u.art==='bunker'||u.art==='laster')return null;const v=S.einheiten.find(e=>e!==u&&e.seite===u.seite&&e.st>0&&!e.geweckt&&kann(e,'wecken')&&Math.hypot(e.x-u.x,e.z-u.z)<=WECK_R);if(v){v.geweckt=true;u.st=4}return v||null};
/* Unbeugsam: rettet die Einheit einmal je Gefecht, danach ist sie wütend. Meldet, ob es geschehen ist */
export const zaehRest=2,trotzt=u=>kann(u,'zaeh')&&!u.wut,trotze=u=>{if(u.st>0||!trotzt(u))return false;u.st=zaehRest;return u.wut=true};
export const fahrart=u=>luft(u)?'luft':u.art==='panzer'?'kette':u.art==='infanterie'?(u.stufen[2]>3?'kette':u.stufen[2]?'rad':'fuss'):u.art==='aufklaerer'||rakwerfer(u)?'rad':u.stufen[2]>(u.art==='flak'?2:1)?'kette':'rad',FAHRNAME={rad:'Räder',kette:'Ketten',fuss:'zu Fuß',luft:'Flugzeug'};
export const wegLaenge=u=>(klassig(u)?KLASSEN[u.klasse].weg:u.art==='panzer'?36*(1+.05*u.stufen[2]):ART[u.art].weg*(1+(luft(u)?.04:.08)*u.stufen[2])*(u.art==='infanterie'&&u.stufen[2]?1.4:1))*(kann(u,'eile')?1.25:1)*(u.matt===2?.5:1);
export const sichtWeite=u=>Math.round((ART[u.art].sicht+(kann(u,'spaeher')?15:0))*(WETTER[S.wetter]?.sicht||1)),rang=u=>rangErf(u.erf);
/* Würfel mit merkbarem Stand: gleicher Stand, gleiches Ergebnis */
let saat=(Math.random()*4294967296)>>>0;export const wuerfelStand=n=>n===undefined?saat:saat=n>>>0;export function wuerfel(){saat=(saat+0x6D2B79F5)>>>0;let t=saat;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
export const S={minen:[],einheiten:[],orte:[],runde:1,vorbei:false};
export const abst=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),andere=s=>s==='ich'?'feind':'ich';
let nummer=0;export const nummerStand=n=>n===undefined?nummer:nummer=n;export function neueEinheit(seite,art,x,z,mehr={}){const w=seite==='ich'?0:Math.PI,u={id:++nummer,seite,art,x,z,w,turm:w,st:10,stufen:[0,0,0],klasse:0,fort:0,erf:1,siege:0,punkte:0,rest:0,geschossen:false,bewegt:false,verraten:0,...mehr};u.max=10+(u.general?.staerke||0);u.st=u.max;u.rest=wegLaenge(u);u.oben=false;u.tank=tankMax(u);S.einheiten.push(u);return u}

/* ================= Sicht ================= */
/* Strahlen von jeder Einheit; Wald und Häuser verbrauchen Sicht. Ergebnis: Raster 0/1 */
const WEITE=new Float32Array(N);for(let i=0;i<N;i++)WEITE[i]=LAND[i]===2?1:LAND[i]===6||LAND[i]===8?3.5:0;
export function strahlen(u,feld){const R=sichtWeite(u),n=Math.ceil(R*7.5);feld[zelle(u.x,u.z)]=1;for(let k=0;k<n;k++){const a=k/n*6.2832,c=Math.cos(a),s=Math.sin(a);let zu=0;for(let d=1;d<=R;d+=.9){const x=u.x+c*d,z=u.z+s*d;if(Math.abs(x)>=HX||Math.abs(z)>=HZ)break;const i=zelle(x,z);feld[i]=1;zu+=u.oben?0:WEITE[i]*.9;if(zu>8)break}}return feld}
export const FELD={ich:new Uint8Array(N),feind:new Uint8Array(N)};
/* zuletzt gesehen: je Seite Einheit → Ort */
export const SPUR={ich:new Map(),feind:new Map()};
/* Ab dieser Nähe wird jemand im Wald entdeckt: Infanterie versteckt sich gut, große Panzer schlecht */
const NAHE={infanterie:8,pionier:10,panzerjaeger:10,aufklaerer:11,artillerie:12,flak:12,bunker:14,panzer:14,laster:14},LUFTSICHT=60;
const entdeckNorm=e=>NAHE[e.art]+(klassig(e)?e.klasse:0)-(e.graben?2:0),entdeckAb=e=>kann(e,'tarn')?Math.min(entdeckNorm(e),radius(e)+4):entdeckNorm(e);
/* Schattenmann: nur wer auf die halbe Sichtweite heran ist, kann ihn überhaupt entdecken */
const imSchatten=(e,seite,p=e)=>kann(e,'schatten')&&!S.einheiten.some(u=>u.seite===seite&&abst(u,p)<=sichtWeite(u)/2);
/* Haus neben jedem Platz (Nummer + 1). Von der Hausseite her fällt man erst aus der Nähe auf, von der offenen Seite sofort. */
const HAUSNR=new Uint8Array(N),ALLEHAUS=[...HAEUSER,...HUETTEN];for(let i=0;i<N;i++){let bd=7.5;ALLEHAUS.forEach((h,k)=>{const d=Math.hypot(mx(i)-h[0],mz(i)-h[1]);if(d<bd){bd=d;HAUSNR[i]=k+1}})}
/* Erkennt der Beobachter v die Einheit e am Ort p, freie Sicht vorausgesetzt? */
function erkennt(v,e,p,ort=v){const i=zelle(p.x,p.z),d=abst(ort,p);if(LAND[i]===2||HAUSNR[i]&&kann(e,'tarn'))return d<entdeckAb(e);const h=HAUSNR[i]&&ALLEHAUS[HAUSNR[i]-1];if(!h||v.oben)return true;if(d<entdeckAb(e)+3)return true;const l=Math.hypot(h[0]-p.x,h[1]-p.z)||1;return d<=sichtWeite(v)&&((ort.x-p.x)*(h[0]-p.x)+(ort.z-p.z)*(h[1]-p.z))/(d*l)<.2}
/* Spion: in der ersten Runde kennt seine Seite alle Plätze */
const spion=seite=>S.runde===1&&S.einheiten.some(u=>u.seite===seite&&kann(u,'spion'));
export function siehtMan(seite,e){if(e.verraten>0||spion(seite))return true;if(e.oben)return S.einheiten.some(u=>u.seite===seite&&abst(u,e)<LUFTSICHT*(e.art==='bomber'?.6:1)*(WETTER[S.wetter]?.sicht||1));const i=zelle(e.x,e.z);if(!FELD[seite][i]||imSchatten(e,seite))return false;return LAND[i]!==2&&!HAUSNR[i]||S.einheiten.some(u=>u.seite===seite&&erkennt(u,e,e))}
/* Wie wahrscheinlich ein Schuss die Einheit verrät. Wer ohnehin gesehen wird, fällt immer auf; weit entfernte Artillerie nie. */
const AUFFALL={infanterie:.2,pionier:.35,panzerjaeger:.35,aufklaerer:.4,artillerie:.4,flak:.5,bunker:.5,panzer:.65},FERNSCHUSS=45;
export const DECK=new Uint8Array(N);for(let i=0;i<N;i++)if(LAND[i]===2||LAND[i]===6||LAND[i]===8)kreis(mx(i),mz(i),6,j=>{DECK[j]=1});
export const deckung=p=>!!DECK[zelle(p.x,p.z)];
for(let i=0;i<N;i++)if(LAND[i]===6||LAND[i]===8)kreis(mx(i),mz(i),6,j=>{DECK[j]=LAND[i]===8?3:2});
/* Was die bekannten Gegner überblicken: für die Anzeige, ob ein Platz ein Versteck ist (verrät keine unbekannten Gegner) */
export const BLICK=new Uint8Array(N);
export function blickNeu(seite='ich'){BLICK.fill(0);for(const[e,p]of SPUR[seite])if(p.jetzt)strahlen(e,BLICK)}
export function versteck(u,p=u){const i=zelle(p.x,p.z),d=DECK[i];if(!d||luft(u))return{art:'',frei:false};const art=LAND[i]===2?'im Wald':d===3?'hinter einem Felsen':d===2?'hinter einem Haus':'am Waldrand';if(!BLICK[i])return{art,frei:true};if(LAND[i]!==2&&!HAUSNR[i])return{art,frei:false};for(const[e,q]of SPUR[u.seite])if(q.jetzt&&erkennt(e,u,p))return{art,frei:false};return{art,frei:true}}
/* Hinterhalt: wer aus einem Versteck heraus auf Vorbeifahrende schießt. Im Wald gelingt das immer, solange man unentdeckt ist; hinter einem Haus taucht man im selben Augenblick auf, dann entscheidet das Glück. */
export const HINTERHALT=18,lauertBis=e=>luft(e)||ART[e.art].bogen?0:Math.min(HINTERHALT,bis(e)),ueberrascht=e=>1-(klassig(e)?.55+.07*e.klasse:AUFFALL[e.art]);
export function lauerer(u,neu=[]){if(luft(u)||STELL.ohneFalle)return null;let b=null,bd=1e9;for(const e of S.einheiten){if(e.seite===u.seite||e.lauer||!deckung(e)||e.st<1)continue;const d=abst(e,u);if(d>lauertBis(e)||d>=bd||!bekannt(e.seite,u))continue;if(bekannt(u.seite,e)&&!(neu.includes(e)&&wuerfel()<ueberrascht(e)))continue;b=e;bd=d}return b}

export function verratChance(u,p=u){if(STELL.offen)return 1;if(luft(u)||u.verraten>0)return 1;const g=andere(u.seite);{const i=zelle(p.x,p.z);if(FELD[g][i]&&!imSchatten(u,g,p)){if(LAND[i]!==2&&!HAUSNR[i])return 1;const q=u.graben&&p!==u?{...u,graben:false}:u;for(const e of S.einheiten)if(e.seite===g&&erkennt(e,q,p))return 1}}
 if(ART[u.art].bogen&&!S.einheiten.some(e=>e.seite===g&&abst(e,p)<FERNSCHUSS))return 0;
 /* Tarnung: im Versteck stehen geblieben, dann verrät kein Schuss */if(kann(u,'tarn')&&!u.bewegt&&abst(u,p)<.1&&(LAND[zelle(p.x,p.z)]===2||HAUSNR[zelle(p.x,p.z)]))return 0;
 let w=klassig(u)?.55+.07*u.klasse:AUFFALL[u.art];if(u.graben&&p===u)w-=.1;return Math.min(.95,Math.max(.05,deckung(p)?w:w*1.6))}

const OHNE={wer:null,feld:new Uint8Array(N)};
/* Sicht einer Seite neu rechnen; meldet neu entdeckte Gegner. nur: allein diese Einheit hat sich bewegt */
export function sehen(seite,nur=null){const F=FELD[seite];
 if(nur){if(OHNE.wer!==nur){OHNE.wer=nur;OHNE.feld.fill(0);for(const u of S.einheiten)if(u.seite===seite&&u!==nur)strahlen(u,OHNE.feld)}F.set(OHNE.feld);strahlen(nur,F)}else{OHNE.wer=null;F.fill(0);for(const u of S.einheiten)if(u.seite===seite)strahlen(u,F)}
 return merken(seite)}
export function merken(seite){const neu=[],m=SPUR[seite];for(const e of S.einheiten){if(e.seite===seite)continue;const s=siehtMan(seite,e),alt=m.get(e);if(s){if(!alt?.jetzt)neu.push(e);m.set(e,{x:e.x,z:e.z,jetzt:true})}else if(alt){alt.jetzt=false;const i=zelle(alt.x,alt.z);if(luft(e)||FELD[seite][i]&&LAND[i]!==2&&!HAUSNR[i])m.delete(e)}}for(const e of m.keys())if(!S.einheiten.includes(e))m.delete(e);return neu}
export const bekannt=(seite,e)=>!!SPUR[seite].get(e)?.jetzt;

/* ================= Bewegungsbereich ================= */
const NACH=[];for(let a=-2;a<3;a++)for(let b=-2;b<3;b++)if((a||b)&&!(a%2===0&&b%2===0))NACH.push([a,b,Math.hypot(a,b)]);
const FERN=1e9,NAH=10;/* so nah am Gegner kostet jeder Meter doppelt */
/* kürzeste Wege von s aus; faktor: Zusatzkosten je Zelle (0 gesperrt) */
function ausbreiten(s,max,P,K,faktor){const D=new Float32Array(N).fill(FERN),V=new Int32Array(N).fill(-1),E=[[s]];D[s]=0;const sx=s%NX,sz=s/NX|0;
 const kost=i=>{const f=faktor?faktor[i]:1;if(!f)return 0;if(P[i])return K[LAND[i]>4?0:LAND[i]]*f;return LAND[i]!==5&&Math.abs(i%NX-sx)<5&&Math.abs((i/NX|0)-sz)<5?3:0};
 for(let e=0;e<E.length;e++){const l=E[e];if(!l)continue;for(let q=0;q<l.length;q++){const i=l[q];if((D[i]*2|0)<e)continue;const x=i%NX,z=i/NX|0,ki=kost(i)||1;
  for(const[a,b,d]of NACH){const X=x+a,Z=z+b;if(X<0||Z<0||X>=NX||Z>=NZ)continue;const j=Z*NX+X,kj=kost(j);if(!kj)continue;let k;
   if(a&&b){/* Zwischenzellen müssen frei sein, damit keine Ecke geschnitten wird */const A=Math.sign(a),C=Math.sign(b),lang=Math.abs(a)+Math.abs(b)===3,m1=lang?(Math.abs(a)===2?z*NX+x+A:(z+C)*NX+x):z*NX+x+A,m2=lang?(z+C)*NX+x+A:(z+C)*NX+x,k1=kost(m1),k2=kost(m2);if(!k1||!k2)continue;k=(ki+kj+k1+k2)/4}else k=(ki+kj)/2;
   const n=D[i]+d*k;if(n<D[j]-1e-3&&n<=max){D[j]=n;V[j]=i;(E[n*2|0]??=[]).push(j)}}}}return{D,V}}
const platz=u=>(kann(u,'furten')&&!u.geschossen?FURT:PLATZ)[fahrart(u)==='fuss'?'eng':radius(u)>3.3?'breit':'weit'],eng=(a,b)=>(radius(a)+radius(b))*.92;
/* nächster freie Aufstellungsplatz um einen Punkt */
export const frei=(x,z,p=1)=>!!PLATZ[p>1?'breit':'weit'][zelle(x,z)];
/* Lauerplatz: im Wald, zwei bis fünf Meter hinter dem Rand, mit Blick nach Osten */
export function lauerPlatz(x,z,belegt,r,weit=13){let b=null,bd=weit*weit;for(let i=0;i<N;i++){if(LAND[i]!==2||!PLATZ.breit[i])continue;const X=mx(i),Z=mz(i),d=(X-x)**2+(Z-z)**2;if(d>=bd||LAND[zelle(X+2,Z)]!==2||LAND[zelle(X+5,Z)]===2||LAND[zelle(X+8,Z)]===2||belegt.some(p=>Math.hypot(p[0]-X,p[1]-Z)<r*2))continue;bd=d;b=[X,Z]}return b}
export function freiBei(x,z,belegt,r=3,wald=false){let b=null,bd=1e9;for(let i=0;i<N;i++){if(!PLATZ.breit[i]||LAND[i]===2&&!wald||LAND[i]===7)continue;const X=mx(i),Z=mz(i),d=(X-x)**2+(Z-z)**2;if(d<bd&&!belegt.some(p=>Math.hypot(p[0]-X,p[1]-Z)<r*2)){bd=d;b=[X,Z]}}return b}
export function bereich(u){if(luft(u))return flugBereich(u);const f=new Float32Array(N).fill(1);for(const e of S.einheiten)if(e.seite!==u.seite&&!e.oben&&bekannt(u.seite,e)){const r=eng(u,e);kreis(e.x,e.z,NAH,(i,d)=>{f[i]=d<r?0:f[i]?2:0})}if(u.art!=='pionier')for(const m of S.minen)if(m.seite!==u.seite&&m.bekannt)kreis(m.x,m.z,MINE_R+1.5,i=>{f[i]*=6});if(kann(u,'furten'))for(let i=0;i<N;i++)if(LAND[i]===5)f[i]*=2;const s=zelle(u.x,u.z);if(!f[s])f[s]=2;
 const B=ausbreiten(s,u.rest*1.25,platz(u),kosten(u),f);B.rest=u.rest;B.u=u;B.zu=new Uint8Array(N);if(kann(u,'furten')){const P=PLATZ[fahrart(u)==='fuss'?'eng':radius(u)>3.3?'breit':'weit'];for(let i=0;i<N;i++)if(!P[i]&&flussAbst(mx(i),mz(i))<9.6)B.zu[i]=1}for(const e of S.einheiten)if(e!==u&&e.seite===u.seite&&!e.oben)kreis(e.x,e.z,eng(u,e),i=>{B.zu[i]=1});return B}
/* Flugzeuge fliegen überall geradeaus, so weit Zug und Treibstoff reichen */
function flugBereich(u){const D=new Float32Array(N),zu=new Uint8Array(N);for(let i=0;i<N;i++)D[i]=Math.hypot(mx(i)-u.x,mz(i)-u.z);for(const e of S.einheiten)if(e!==u&&e.oben&&(e.seite===u.seite||bekannt(u.seite,e)))kreis(e.x,e.z,eng(u,e),i=>{zu[i]=1});return{D,zu,V:null,rest:startGrund(u)?0:Math.min(u.rest,u.tank),u,luft:true}}
function kreis(x,z,r,f){for(let b=Math.max(0,Math.floor(z-r+HZ));b<=Math.min(NZ-1,z+r+HZ);b++)for(let a=Math.max(0,Math.floor(x-r+HX));a<=Math.min(NX-1,x+r+HX);a++){const d=Math.hypot(a+.5-HX-x,b+.5-HZ-z);if(d<=r)f(b*NX+a,d)}}
export const geht=(B,x,z)=>{if(Math.abs(x)>=HX||Math.abs(z)>=HZ)return false;const i=zelle(x,z);return B.D[i]<=B.rest&&!B.zu[i]&&B.rest>.5};
/* Weg als weiche Linie: Liste aus [x, z, Kosten bis hierher] */
export function strecke(B,x,z){if(B.luft){const u=B.u,L=Math.hypot(x-u.x,z-u.z),n=Math.max(1,Math.ceil(L/4));return Array.from({length:n+1},(_,i)=>[u.x+(x-u.x)*i/n,u.z+(z-u.z)*i/n,L*i/n])}const l=[];for(let i=zelle(x,z);i>=0;i=B.V[i])l.push([mx(i),mz(i),B.D[i]]);l.reverse();l[0]=[B.u.x,B.u.z,0];if(l.length>1){l[l.length-1][0]=x;l[l.length-1][1]=z}
 const P=platz(B.u);for(let r=0;r<8;r++)for(let j=1;j<l.length-1;j++){const a=(l[j-1][0]+2*l[j][0]+l[j+1][0])/4,b=(l[j-1][1]+2*l[j][1]+l[j+1][1])/4;if(P[zelle(a,b)]){l[j][0]=a;l[j][1]=b}}return l}

/* ================= Kampf ================= */
export const bisGegen=(u,z)=>z.oben?(ART[u.art].luftBis||0)*(kann(u,'scharf')?1.2:1):bis(u),trifft=(u,z)=>!luftSperre(u)&&(!z.oben||u.art==='flak'||u.art==='jaeger');
export const inWeite=(u,p,z)=>{const d=abst(p,z);return trifft(u,z)&&d<=bisGegen(u,z)&&d>=ART[u.art].von};

export const ziele=(u,p=u)=>u.geschossen||luft(u)&&!u.oben&&p===u?[]:S.einheiten.filter(e=>e.seite!==u.seite&&bekannt(u.seite,e)&&inWeite(u,p,e));
export const ortBei=p=>S.orte.find(o=>abst(o,p)<ORT_R);
/* wucht: Schaden je Treffer; vorsicht: wie sehr der Computer Plätze im feindlichen Schussfeld meidet */
export const GRABEN=[4,3];/* Zusatzschutz eingegrabener Infanterie und Geschütze */
export const STELL={ueberfall:1.5,deckung:.9,wucht:.48,vorsicht:.6};
const imBaum=p=>LAND[zelle(p.x,p.z)]===2;
/* K.-o.-Schlag: matt 1 = wirkt im nächsten eigenen Zug, 2 = wirkt gerade */
export const KO_R=14,zaehltAn=(a,z)=>{if(!kann(a,'ko')||z.st<=0||z.oben||z.art==='bunker'||abst(a,z)>KO_R)return false;z.matt=1;return true};
function schaden(st,a,pa,b,pb){let v=VORTEIL[a.art][b.art];const wald=!b.oben&&imBaum(pb),ort=!b.oben&&!!ortBei(pb),d=abst(pa,pb);if(a.art==='infanterie'&&b.art==='panzer'){if(a.stufen[0]>1)v=1;if(d<12&&(wald||ort||imBaum(pa)))v*=1.5}if(a.art==='panzer'&&b.art==='infanterie'&&(wald||ort))v=.7;
 let D=wert(b,1);if(b.graben&&Math.abs(pb.x-b.x)+Math.abs(pb.z-b.z)<1)D+=GRABEN[b.art==='infanterie'?0:1];if(wald||ort){let s=b.art==='infanterie'?(ort?4:3):1;if(ART[a.art].bogen)s/=2;D+=s}
 /* auf weite Entfernung etwas schwächer */
 if(!ART[a.art].bogen)v*=1.12-.3*d/bisGegen(a,b);if(ART[a.art].bogen&&b.markiert===a.seite)v*=1.25;if(ass(a)&&luft(b))v*=1.5;if(kann(a,'ko')&&!b.oben&&d<=KO_R)v*=1.5;const A=wert(a,0)*v;return (luft(a)?WETTER[S.wetter]?.luft??1:1)*st*STELL.wucht*A/(A+D)*(ass(b)&&(a.art==='flak'||luft(a))?.5:1)*(inZucht(b,pb)?.75:1)}
/* Artillerie: am genauesten zwischen 30 und 70 % ihrer Reichweite, am äußersten Rand trifft nur jeder zweite Schuss voll. Einschläge treffen auch Nachbarn, Freund wie Feind. */
const FEHL=.35;
export const guete=(u,d)=>{if(STELL.ohneStreu||!ART[u.art].bogen||kann(u,'trommel'))return 1;const t=d/bis(u);return t>.7?Math.max(.5,1-(t-.7)/.3*.5):t<.3?Math.max(.5,1-(.3-t)/.3*.5):1},streuR=(u,d,z)=>7.5+(1-(z?.markiert===u.seite?1:guete(u,d)))*8,/* markierte Ziele trifft Artillerie immer voll */tref=(u,p,z)=>z.markiert===u.seite?1:guete(u,abst(p,z));
/* Bombenteppich: trifft alles am Boden rund ums Ziel, auch eigene Leute */
function teppich(a,p,b,wurf){const r=ART[a.art].teppich,l=[];for(const u of S.einheiten){if(u===a||u===b||u.oben)continue;const d=abst(u,b);if(d<r)l.push({u,d:Math.min(u.st,(x=>wurf===fest?x:Math.max(0,Math.round(x)))(schaden(a.st,a,p,u,u)*.6*(1-.5*d/r)*wurf()))})}return l}
export function streu(a,p,b,wurf=fest,voll){if(ART[a.art].teppich)return teppich(a,p,b,wurf);if(STELL.ohneStreu||!ART[a.art].bogen)return[];const D=abst(p,b),g=tref(a,p,b),r=streuR(a,D,b),f=voll===undefined?g*.4+(1-g)*.6:voll?.4:.6,l=[];for(const u of S.einheiten){if(u===a||u===b||u.oben)continue;const d=abst(u,b);if(d>=r)continue;const w=schaden(a.st,a,p,u,u)*f*(1-.4*d/r)*wurf();l.push({u,d:Math.min(u.st,wurf===fest?w:Math.max(0,Math.round(w)))})}return l}
/* eigene Artillerie in der Nähe schießt mit, wenn jemand angegriffen wird */
export const SCHUTZ=20;
/* Flak in der Nähe schützt ebenso vor Flugzeugen */
const SCHUTZ_FLAK=24;
export const schuetzer=(a,pa,b)=>ART[a.art].bogen?null:a.oben?S.einheiten.find(u=>u!==b&&u.seite===b.seite&&u.art==='flak'&&abst(u,b)<SCHUTZ_FLAK&&abst(u,pa)<=bisGegen(u,a)):b.oben?null:S.einheiten.find(u=>u!==b&&u.seite===b.seite&&ART[u.art].bogen&&abst(u,b)<SCHUTZ&&inWeite(u,u,pa));
export const fest=()=>1,zufall=()=>.8+wuerfel()*.4;
/* wer zurückschießen kann; heimlich: der Schütze bleibt unentdeckt, dann gibt es keine Gegenwehr */
const wehrt=(b,a)=>b.oben?!!a.oben&&!ART[b.art].teppich:a.oben?b.art==='flak':!luft(b)&&!ART[a.art].bogen&&!ART[b.art].bogen;
export function kampf(a,p,b,wurf=fest,heimlich=false,voll){const gt=tref(a,p,b),fg=voll===undefined?gt+(1-gt)*FEHL:voll?1:FEHL,R=x=>wurf===fest?x:Math.max(0,Math.round(x)),s=heimlich?null:schuetzer(a,p,b),v0=s?Math.min(a.st,R(schaden(s.st,s,s,a,p)*.45*wurf())):0,sa=a.st-v0,d=sa>0?Math.min(b.st,R(schaden(sa,a,p,b,b)*fg*wurf())):0,sb=b.st-d;
 const db=abst(b,p),konter=!heimlich&&wehrt(b,a)&&db<=bisGegen(b,a)&&db>=ART[b.art].von&&sa>0&&sb>.4,c=konter?Math.min(sa,R(schaden(sb,b,b,a,p)*.75*(kann(b,'kalt')?1.25:1)*wurf())):0;return{schuetzer:s,v0,d,c,konter}}

/* ================= Orte, Runden ================= */
export function orteNeu(){const l=[];for(const o of S.orte){const da=new Set(S.einheiten.filter(u=>u.art!=='bunker'&&u.art!=='laster'&&!luft(u)&&abst(u,o)<ORT_R).map(u=>u.seite));if(da.size===1){const s=[...da][0];if(o.besitzer!==s){o.besitzer=s;l.push(o)}}}return l}
export const HALTEN=5,mehrheit=()=>['ich','feind'].find(s=>S.orte.filter(o=>o.besitzer===s).length>1)||null;
/* Werkstatt: Fahrzeuge der eigenen Seite im Umkreis, auch das eigene; p ist der Platz der Werkstatt */
export const WERK_R=15,WERK_PLUS=2,werkstatt=(u,p=u)=>S.einheiten.filter(e=>e.seite===u.seite&&e.art!=='infanterie'&&e.art!=='bunker'&&!e.oben&&!e.notland&&(e===u||abst(e,p)<=WERK_R));
export function zugStart(seite){const heil=[];for(const u of S.einheiten)u.markiert=null;for(const u of S.einheiten){if(u.seite===seite){if(luft(u)&&!u.oben&&!u.notland&&feldFrei(seite))u.tank=tankMax(u);if(!u.oben&&!u.bewegt&&!u.geschossen&&!u.grub&&u.st<u.max&&!S.einheiten.some(e=>e.seite!==seite&&!e.oben&&abst(e,u)<26)){const n=Math.min(kann(u,'arzt')?5:2,u.max-u.st);u.st+=n;heil.push([u,n])}if(u.st<u.max&&S.einheiten.some(w=>w.seite===seite&&kann(w,'werk')&&werkstatt(w).includes(u))){const n=Math.min(WERK_PLUS,u.max-u.st);u.st+=n;const h=heil.find(h=>h[0]===u);if(h)h[1]+=n;else heil.push([u,n,true])}if(u.matt)u.matt=u.matt===1?2:0;u.rest=wegLaenge(u);u.geschossen=u.bewegt=u.furt=u.lauer=u.halb=u.grub=u.ueber=u.wacht=false;if(u.notland){u.rest=0;u.geschossen=true}}if(u.verraten>0&&u.seite!==andere(seite))u.verraten=0}return heil}
export const fertig=u=>!!startGrund(u)||u.rest<2&&(u.geschossen||!ziele(u).length);
/* Nach dem ersten Schuss bleibt die halbe Strecke; wer sich in diesem Zug eingegraben hat, bleibt stehen */
export function nachSchuss(u){u.geschossen=true;if(u.grub)u.rest=0;else if(!u.halb)/* Flugzeuge dürfen nach dem Schuss den ganzen übrigen Weg heimfliegen */u.rest=Math.max(luft(u)?u.rest:0,wegLaenge(u)/2);u.halb=true}
/* Feuerschutz: statt selbst zu schießen auf den ersten Gegner warten, der sich in Schussweite bewegt */
export const kannWachen=u=>u.art!=='laster'&&!luft(u)&&!ART[u.art].bogen,wachtGrund=u=>u.wacht?'Hält schon Feuerschutz.':u.geschossen||u.halb?'Geht nur anstelle eines Schusses.':'';
export function wache(u){u.wacht=u.geschossen=u.halb=true;u.rest=0}
export const waechter=u=>S.einheiten.filter(e=>e.seite!==u.seite&&e.wacht&&e.st>0&&bekannt(e.seite,u)&&inWeite(e,e,u));
/* Minen: 2 Felder je Pioniereinheit; Gegner lösen sie aus, feindliche Pioniere räumen sie */
export const MINE_R=4.2,mineBei=u=>S.minen.find(m=>m.seite!==u.seite&&abst(m,u)<MINE_R),minenSchaden=u=>Math.min(u.st,(u.art==='infanterie'?1:2)+Math.floor(wuerfel()*3));
export function minenPlan(u,x,z){const d=Math.hypot(x-u.x,z-u.z);let grund='';if(!u.minen)grund='Keine Minen mehr.';else if(u.geschossen||u.halb||u.grub)grund='Geht nur vor dem Schießen und Eingraben.';else if(d>14)grund='Zu weit weg von den Pionieren.';else if(aufBruecke(x,z,-3)!==null)grund='Auf Brücken geht das nicht.';else if(!PLATZ.eng[zelle(x,z)]||flugAbst(x,z)<1)grund='Hier ist kein Platz.';else if(S.minen.some(m=>m.seite===u.seite&&Math.hypot(m.x-x,m.z-z)<8))grund='Zu nah an einem anderen Minenfeld.';else if(S.einheiten.some(e=>!e.oben&&bekanntOderEigen(u.seite,e)&&Math.hypot(e.x-x,e.z-z)<radius(e)+3))grund='Zu nah an einer Einheit.';return{art:'minen',x,z,grund}}
const bekanntOderEigen=(s,e)=>e.seite===s||bekannt(s,e);
export function minenIdee(u){if(u.art!=='pionier'||!u.minen||u.geschossen||u.halb||u.grub)return null;const g=[...SPUR[u.seite].values()].filter(p=>p.jetzt),d=Math.min(99,...g.map(p=>abst(p,u)));if(d<20||d>75)return null;let b=null,bd=1e9;for(let i=0;i<N;i++){if(LAND[i]!==3&&LAND[i]!==4)continue;const x=mx(i),z=mz(i),w=Math.hypot(x-u.x,z-u.z);if(w<5||w>13)continue;const k=Math.min(...g.map(p=>Math.hypot(p.x-x,p.z-z)));if(k<bd&&!minenPlan(u,x,z).grund){bd=k;b=minenPlan(u,x,z)}}return b}
/* Verdeckte Minen fallen Pionieren und Aufklärern rechtzeitig auf */
export const MINENBLICK={pionier:17,aufklaerer:11},minenEntdeckt=u=>MINENBLICK[u.art]?S.minen.filter(m=>m.seite!==u.seite&&!m.bekannt&&abst(m,u)<MINENBLICK[u.art]):[];
/* Ziel markieren: Aufklärer weisen die eigene Artillerie ein */
export const markGrund=u=>u.geschossen||u.halb?'Geht nur anstelle eines Schusses.':'',markZiele=u=>u.art!=='aufklaerer'||markGrund(u)?[]:S.einheiten.filter(z=>z.seite!==u.seite&&!z.oben&&!z.markiert&&bekannt(u.seite,z)&&abst(u,z)<=sichtWeite(u));
/* lohnt sich nur, wenn eigene Artillerie das Ziel in diesem Zug noch erreicht */
export function markBestes(u){const a=S.einheiten.filter(e=>e.seite===u.seite&&ART[e.art].bogen&&!e.geschossen);let b=null,bw=0;for(const z of markZiele(u))for(const e of a){const d=abst(e,z);if(d<ART[e.art].von||d>bis(e)+e.rest*.6)continue;const w=kampf(e,e,z).d+(z.art==='artillerie'?1:0);if(w>bw){bw=w;b=z}}return b}
/* Überrennen: Panzer walzen stark geschwächte Gegner nieder und haben danach ihren vollen Zug noch vor sich */
export const schwachBis=(u,z)=>3+(klassig(u)&&u.klasse>1?1:0)-(z.graben?1:0);
export function rennGrund(u){return u.art!=='panzer'?'Können nur Panzer.':u.ueber?'Nur einmal je Runde.':u.geschossen||u.halb?'Geht nur vor dem Schießen.':''}
/* Ziele mit dem Platz, von dem aus der Panzer auffährt */
export function rennZiele(u,B=null){if(rennGrund(u))return[];const l=S.einheiten.filter(z=>z.seite!==u.seite&&!z.oben&&z.art!=='bunker'&&z.st<=schwachBis(u,z)&&bekannt(u.seite,z)&&abst(u,z)<u.rest*2+8);if(!l.length)return[];B??=bereich(u);const o=[];for(const z of l){let b=null,bk=1e9;kreis(z.x,z.z,eng(u,z)+2.2,i=>{if(B.D[i]<=B.rest&&!B.zu[i]&&B.D[i]<bk){bk=B.D[i];b=i}});if(abst(u,z)<eng(u,z)+2.6)o.push({z,x:u.x,zz:u.z,B});else if(b!==null)o.push({z,x:mx(b),zz:mz(b),B})}return o}


/* ================= Bauen ================= */
export const EINGRABBAR=['flak','infanterie','artillerie','panzerjaeger','pionier'],BUNKER_PREIS=300;
export function grabenGrund(u){if(!EINGRABBAR.includes(u.art))return'Kann diese Einheit nicht.';if(u.graben)return'Ist schon eingegraben.';if(u.bewegt&&(u.geschossen||u.halb))return'Nach dem Bewegen geht nur Schießen oder Eingraben.';if(aufBruecke(u.x,u.z)!==null||LAND[zelle(u.x,u.z)]===5)return'Auf einer Brücke geht das nicht.';return''}
/* Reparatur im Feld: halbe Höchststärke zurück, kostet ebenfalls den ganzen Zug */
export const reparaturPlus=u=>Math.min(Math.round(u.max*.5),u.max-u.st);
export function reparaturGrund(u){if(u.notland)return'Wird erst im Depot repariert.';if(u.oben)return'Nur am Boden möglich.';if(u.st>=u.max)return'Volle Stärke.';if(u.bewegt||u.geschossen||u.grub)return'Geht nur, bevor die Einheit etwas anderes tut.';return''}
export function repariere(u){const n=reparaturPlus(u);u.st+=n;u.geschossen=u.bewegt=true;u.rest=0;return n}
/* ohne Bewegung bleibt der Schuss erhalten, nach einer Bewegung nicht */
export function grabe(u){u.graben=u.grub=true;if(u.bewegt)u.geschossen=true;u.rest=0}
/* Pontonbrücke quer über den Fluss, so nah wie möglich an (x, z) */
export function pontonPlan(u,x,z){const[X,Z,w]=flussMitte(x,z),b=[X,Z,w,10,3.6,true],c=Math.cos(w),s=Math.sin(w),e=[-11.5,11.5].map(k=>[X+k*c,Z-k*s]),d=Math.min(...e.map(p=>Math.hypot(p[0]-u.x,p[1]-u.z)));let grund='';if(!u.pontons)grund='Kein Brückenmaterial mehr.';else if(u.geschossen||u.halb||u.grub)grund='Geht nur vor dem Schießen und Eingraben.';else if(d>14)grund='Zu weit weg: Die Pioniere müssen näher ans Ufer.';else if(e.some(p=>!PLATZ.weit[zelle(...p)]||Math.abs(p[0])>HX-4||Math.abs(p[1])>HZ-4))grund='Das Ufer ist hier nicht frei.';else if(BRUECKEN.some(p=>Math.hypot(p[0]-X,p[1]-Z)<14))grund='Zu nah an einer anderen Brücke.';return{art:'ponton',x:X,z:Z,b,enden:e,grund}}
export function bunkerPlan(u,x,z,geld){const d=Math.hypot(x-u.x,z-u.z);let grund='';if(S.bunkerGebaut)grund='In jedem Gefecht ist nur ein Bunker möglich.';else if(u.geschossen||u.halb||u.grub)grund='Geht nur vor dem Schießen und Eingraben.';else if(geld<BUNKER_PREIS)grund='Zu wenig Geld: Ein Bunker kostet '+BUNKER_PREIS+'.';else if(d>15)grund='Zu weit weg von den Pionieren.';else if(!PLATZ.breit[zelle(x,z)]||LAND[zelle(x,z)]===2||flugAbst(x,z)<4||aufBruecke(x,z,-3)!==null)grund='Hier ist kein Platz.';else if([0,1,2,3,4,5,6,7].some(i=>[3,4].includes(LAND[zelle(x+Math.cos(i*.785)*3.8,z+Math.sin(i*.785)*3.8)])))grund='Straßen und Wege müssen frei bleiben.';else if(S.einheiten.some(e=>Math.hypot(e.x-x,e.z-z)<radius(e)+3.8))grund='Zu nah an einer Einheit.';return{art:'bunker',x,z,grund}}
function umBruecke(b){for(let i=0;i<N;i++)if(Math.hypot(mx(i)-b[0],mz(i)-b[1])<18){landBei(i);platzBei(i)}ZF.clear()}
export function baueBruecke(b){BRUECKEN.push(b);umBruecke(b)}
const FESTE=BRUECKEN.length;export function brueckenWeg(){for(const b of BRUECKEN.splice(FESTE))umBruecke(b)}

/* ================= Flugzeuge ================= */
export const HOCH=13,KREIS=30;/* Flughöhe; Treibstoff je Runde fürs Kreisen in der Luft */
export const tankMax=u=>luft(u)?Math.round(ART[u.art].tank*(1+.05*u.stufen[2])):0;
export const feldFrei=s=>!S.einheiten.some(e=>e.seite!==s&&!e.oben&&feldAbst(s,e.x,e.z)<3),heimWeg=(u,p=u,platz=landePlatz(u)||FLUGFELD[u.seite])=>abst(p,platz);
/* Treibstoff, der nach dem Flug zu p, einer Runde Kreisen dort und dem ganzen Heimweg übrig bleibt (5 m Sicherheit) */
export function reserve(u,p=u,platz){const d=heimWeg(u,p,platz);return u.tank-(p===u?0:abst(u,p))-d-KREIS*Math.ceil(d/wegLaenge(u))-5}
/* So viele Runden kann es danach noch dort bleiben; 0: nächste Runde umkehren, unter 0: kein Rückweg */
export const bleibRunden=(u,p=u)=>Math.floor(reserve(u,p)/KREIS);
/* Reicht der Treibstoff nach dem Flug zu p noch bis nach Hause? */
export function heimReicht(u,p=u){if(feldAbst(u.seite,p.x,p.z)<0)return true;if(p===u&&u.oben&&heimWeg(u)<=Math.min(u.rest,u.tank))return true;return reserve(u,p)>=0}
export function landePlatz(u){for(let i=0;i<4;i++){const p=parkplatz(u.seite,i);if(!S.einheiten.some(e=>e!==u&&!e.oben&&abst(e,p)<5))return p}return null}
export function landeGrund(u){if(u.notland)return'Pioniere müssen es bergen.';if(!u.oben)return'Steht schon am Flugfeld.';if(!feldFrei(u.seite))return'Gegner stehen auf dem Flugfeld.';const p=landePlatz(u);if(!p)return'Alle Standplätze sind belegt.';if(u.rest<1)return'In diesem Zug kein Weg mehr übrig.';const d=abst(u,p);if(d>u.tank)return'Der Treibstoff reicht nicht mehr.';if(d>u.rest)return'Zu weit: '+Math.round(d)+' m, übrig sind '+Math.round(u.rest)+' m.';return''}
/* Notlandung mit leerem Tank: nächste freie Wiese oder Acker, abseits von Straßen, Brücken und Einheiten */
export function notPlatz(u){let b=null,bd=1e9;for(let i=0;i<N;i++){if(LAND[i]>1||!PLATZ.breit[i])continue;const x=mx(i),z=mz(i),d=(x-u.x)**2+(z-u.z)**2;if(d<bd&&Math.abs(x)<HX-5&&Math.abs(z)<HZ-5&&aufBruecke(x,z,-3)===null&&!S.einheiten.some(e=>e!==u&&!e.oben&&Math.hypot(e.x-x,e.z-z)<radius(e)+radius(u)+1)){bd=d;b={x,z}}}return b||{x:u.x,z:u.z}}
/* Pioniere bergen notgelandete Flugzeuge der eigenen Seite */
export const BERGE_R=14,notgelandet=s=>S.einheiten.filter(e=>e.seite===s&&e.notland),bergeZiel=u=>notgelandet(u.seite).filter(e=>abst(e,u)<=BERGE_R).sort((a,b)=>abst(a,u)-abst(b,u))[0]||null;
export const bergeGrund=u=>u.geschossen||u.halb||u.grub?'Diese Runde nicht mehr.':bergeZiel(u)?'':'Zu weit weg, höchstens '+BERGE_R+' m.';
/* dieser Anführer lässt sich hier nicht fangen, er löst sich in Rauch auf und kommt in Season 2 wieder */
export const verschwindet=u=>!!(u.seite==='feind'&&u.general&&S.ziel?.verschwindet&&u.general.name.includes(S.ziel.verschwindet));
/* Infanterie nimmt geschwächte Anführer des Gegners gefangen, mit „Verhaftung“ jede Bodeneinheit und schon früher. fangAb: bis zu welcher Stärke, 0 = kann es nicht */
export const FANG_R=12,FANG_ST=3,HAFT_ST=6,fangAb=u=>kann(u,'haft')&&!luft(u)?HAFT_ST:u.art==='infanterie'?FANG_ST:0,fangZiel=u=>S.einheiten.filter(e=>e.seite!==u.seite&&e.general&&!e.oben&&!verschwindet(e)&&bekannt(u.seite,e)).sort((a,b)=>abst(a,u)-abst(b,u))[0]||null;
export const fangGrund=u=>{const z=fangZiel(u);return u.geschossen||u.halb||u.grub?'Diese Runde nicht mehr.':!z?'Kein Anführer in Sicht.':z.st>fangAb(u)?'Erst auf '+fangAb(u)+' Stärke schwächen, jetzt '+z.st+'.':abst(z,u)>FANG_R?'Zu weit weg, fahre direkt daneben.':''};
/* Luftlandung: einmal je Gefecht, nur Infanterie, an einen freien Platz in Sicht. Flak am Landeplatz schießt, auch unentdeckte */
export const LUFT_R=90,flakBei=(seite,p)=>S.einheiten.filter(e=>e.seite!==seite&&e.art==='flak'&&abst(e,p)<=ART.flak.luftBis).sort((a,b)=>abst(a,p)-abst(b,p));
export const luftGrund=u=>u.gelandet?'Nur einmal je Gefecht.':u.bewegt||u.geschossen||u.halb||u.grub?'Nur zu Beginn eines Zuges.':'';
export function luftPlan(u,x,z){const p={x,z},i=zelle(x,z);let grund=luftGrund(u);if(grund);else if(abst(u,p)>LUFT_R)grund='Zu weit, höchstens '+LUFT_R+' m.';else if(!FELD[u.seite][i])grund='Diesen Platz siehst du gerade nicht.';else if(LAND[i]===2)grund='Im Wald kann der Hubschrauber niemanden absetzen.';else if(!PLATZ.breit[i]||LAND[i]===7||aufBruecke(x,z,-3)!==null)grund='Hier ist kein Platz.';else if(S.einheiten.some(e=>e.seite!==u.seite&&!e.oben&&bekannt(u.seite,e)&&abst(e,p)<10))grund='Zu nah an einem Gegner.';else if(S.einheiten.some(e=>e!==u&&e.seite===u.seite&&!e.oben&&abst(e,p)<radius(e)+radius(u)+1))grund='Zu nah an einer Einheit.';else if(S.minen.some(m=>m.seite!==u.seite&&m.bekannt&&abst(m,p)<MINE_R+2))grund='Hier liegen Minen.';return{art:'luftlandung',x,z,grund,flak:flakBei(u.seite,p).some(e=>bekannt(u.seite,e))}}
/* Ende eines Zuges: wer in der Luft bleibt, verbraucht Treibstoff. Liefert alle mit leerem Tank. */
export const stuerztAb=u=>u.oben&&u.tank<=KREIS;
export function luftEnde(seite){const l=S.einheiten.filter(u=>u.seite===seite&&stuerztAb(u));for(const u of S.einheiten)if(u.seite===seite&&u.oben)u.tank=Math.max(0,u.tank-KREIS);return l}
/* Computer: ziel angreifen, anfliegen, landen oder stehen bleiben */
export function denkeLuft(u){if(u.notland||startGrund(u))return{bleib:true};const s=u.seite,s0=s,q={...u,oben:true},max=Math.min(u.rest,u.tank),wer=[...SPUR[s].entries()].map(([e,p])=>({e,x:p.x,z:p.z,jetzt:p.jetzt})),flak=wer.filter(w=>w.e.art==='flak'),jagd=wer.filter(w=>w.e.art==='jaeger'&&w.e.oben),gefahr=p=>flak.filter(w=>abst(w,p)<46).length*1.7+(u.art!=='jaeger'?jagd.filter(w=>abst(w,p)<70).length*1.2:0);
 if(!u.oben&&(u.tank<tankMax(u)*.6||u.st<u.max*.7||!feldFrei(s)))return{bleib:true};let best=null;
 if(u.st>u.max*.35)for(const w of wer)if(w.jetzt&&trifft(q,w.e)){const tief=u.art==='bomber'?streu(u,q,w.e).reduce((s,q)=>s+(q.u.seite===s0?-1.6*q.d:bekannt(s0,q.u)?q.d:0),0):0,g=u.art!=='jaeger'&&(w.e.art==='artillerie'||w.e.art==='bunker')?1.4:u.art==='jaeger'&&w.e.oben&&w.e.art!=='jaeger'?1.4:1,r=bisGegen(q,w.e)*.7;for(let i=0;i<=12;i++){const p=i===12?{x:u.x,z:u.z}:{x:w.x+Math.cos(i*.5236)*r,z:w.z+Math.sin(i*.5236)*r};if(Math.abs(p.x)>HX-3||Math.abs(p.z)>HZ-3||i===12&&(!u.oben||!inWeite(q,p,w.e))||abst(u,p)>max||!heimReicht(u,p)||S.einheiten.some(e=>e!==u&&e.oben&&abst(e,p)<eng(u,e)))continue;const e=kampf(q,p,w.e);let t=(e.d*g+tief)*1.3-(e.c+e.v0)*1.15-gefahr(p)-abst(u,p)*.004;if(w.e.st-e.d<.6)t+=5;if(u.st-e.c-e.v0<1)t-=6;if(t>1&&(!best||t>best.t))best={t,...p,ziel:w.e}}}
 if(best)return best;const heim=()=>{if(!landeGrund(u))return{landen:true};const d=heimWeg(u),k=Math.min(1,max/d);return{x:u.x+(FLUGFELD[s].x-u.x)*k,z:u.z+(FLUGFELD[s].z-u.z)*k}};
 if(u.oben&&(u.st<=u.max*.5||u.tank<tankMax(u)*.5))return heim();
 /* noch zu weit weg: annähern, wenn Hin- und Rückflug möglich sind */
 let nah=null;for(const w of wer)if(!w.e.oben&&trifft(q,w.e)&&(u.art!=='jaeger'||w.e.art==='artillerie'||w.e.art==='aufklaerer')){const d=abst(u,w),v=Math.min(max,d-30)/d;if(v<=0)continue;const p={x:u.x+(w.x-u.x)*v,z:u.z+(w.z-u.z)*v};if(u.tank<d+KREIS*2+heimWeg(u,w)+KREIS||!heimReicht(u,p)||gefahr(p)>1.5)continue;const t=(w.e.art==='artillerie'?0:60)+d;if(!nah||t<nah.t)nah={t,...p}}
 if(nah)return nah;if(u.oben)return heim();
 /* Jäger klären hin und wieder auf */
 if(u.art==='jaeger'&&S.runde>1&&wuerfel()<.5){const o=S.orte[Math.floor(wuerfel()*3)],d=abst(u,o),v=Math.min(1,max/d),p={x:u.x+(o.x-u.x)*v,z:u.z+(o.z-u.z)*v};if(heimReicht(u,p)&&gefahr(p)<1)return p}return{bleib:true}}

/* ================= Computer ================= */
const ZF=new Map();/* Fahrstrecke bis zu jedem Ort, auch über die Brücken */
export const zielfeld=(o,k)=>{const n=o.name+k;if(!ZF.has(n))ZF.set(n,ausbreiten(freieZelle(o,k),FERN/2,PLATZ[k==='fuss'?'eng':'weit'],KOSTEN[k]).D);return ZF.get(n)};
function freieZelle(o,k){const P=PLATZ[k==='fuss'?'eng':'weit'];let b=0,bd=1e9;for(let i=0;i<N;i++)if(P[i]){const d=(mx(i)-o.x)**2+(mz(i)-o.z)**2;if(d<bd){bd=d;b=i}}return b}
/* Truppen der Hauptkampflinie halten die ersten Runden ihre Stellung */
export const haelt=u=>u.linie&&S.runde<(u.haelt||8);
/* Lastwagen: so weit wie möglich dem nächsten Wegpunkt entgegen */
export function denkeLaster(u,weg){let k=u.etappe||0;while(k<weg.length-1&&Math.hypot(u.x-weg[k][0],u.z-weg[k][1])<16)k++;u.etappe=k;const Z=zielfeld({name:'weg'+k,x:weg[k][0],z:weg[k][1]},'rad'),B=bereich(u);let b=null,bd=Z[zelle(u.x,u.z)]-.5;for(let i=0;i<N;i++)if(B.D[i]<=B.rest&&!B.zu[i]&&Z[i]<bd){bd=Z[i];b=i}return b===null?null:{x:mx(b),z:mz(b),B}}
/* der ganze Fahrweg als Linie, für die Übersichtskarte */
export function kolonnenWeg(x,z,weg){const l=[[x,z]];weg.forEach((p,k)=>{const Z=zielfeld({name:'weg'+k,x:p[0],z:p[1]},'rad');let i=zelle(...l[l.length-1]);for(let n=0;n<600;n++){let b=i;for(const[a,c]of NACH){const X=i%NX+a,Y=(i/NX|0)+c;if(X>=0&&Y>=0&&X<NX&&Y<NZ&&Z[Y*NX+X]<Z[b])b=Y*NX+X}if(b===i||k<weg.length-1&&Math.hypot(mx(b)-p[0],mz(b)-p[1])<12)break;i=b;l.push([mx(i),mz(i)])}});return l}
/* Halle neben dem Flugfeld: im Splitterkreis der Artillerie, unter Bomben oder dicht hinter dem Ziel wird sie getroffen */
export const halleGefahr=(a,p,z)=>!!HALLE&&hallenAbst(z.x,z.z)<(ART[a.art].bogen?streuR(a,abst(p,z),z):ART[a.art].teppich||(a.art==='erdkampf'?6:3.5));
export function ortPlan(seite){const m=new Map(),zahl=new Map(),geg=[...SPUR[seite].entries()].map(([,p])=>p),l=S.einheiten.filter(u=>u.seite===seite&&!luft(u)&&!haelt(u)).map(u=>({u,d:Math.min(...S.orte.map(o=>zielfeld(o,fahrart(u))[zelle(u.x,u.z)]))})).sort((a,b)=>a.d-b.d);
 for(const{u}of l){let best=null,bk=1e9;for(const o of S.orte){const k=zielfeld(o,fahrart(u))[zelle(u.x,u.z)]/wegLaenge(u)*2+(zahl.get(o)||0)*1.5+(o.besitzer!==seite?0:geg.some(p=>abst(p,o)<55)?.8:5)-(S.ziel?.ort===o.name?(o.besitzer===seite?2:3.5):0);if(k<bk){bk=k;best=o}}zahl.set(best,(zahl.get(best)||0)+1);m.set(u,best)}return m}
/* bester Platz und bestes Ziel; weiß nur, was die eigene Seite sieht oder zuletzt gesehen hat */
export function denke(u,plan){const B=bereich(u),seite=u.seite,o=plan.get(u)||S.orte[1],Z=zielfeld(o,fahrart(u)),wer=[...SPUR[seite].entries()].filter(([e])=>!luft(e)||u.art==='flak'||!e.oben).map(([e,p])=>({e,x:p.x,z:p.z,jetzt:p.jetzt})),sicher=wer.filter(w=>w.jetzt),freunde=S.einheiten.filter(e=>e!==u&&e.seite===seite&&!luft(e)),bogen=ART[u.art].bogen||u.art==='flak',HE=11,halten=haelt(u),kanonen=wer.some(w=>ART[w.e.art].bogen);let best=null;
 const prob=(x,z,k)=>{const f={x,z},i=zelle(x,z),zur=Z[i]/HE,hier=ortBei(f);let p=-k*.004+(u.graben&&x===u.x&&z===u.z?.8:0);const nah=wer.filter(w=>abst(w,f)<13).length,naechster=Math.min(99,...wer.map(w=>abst(w,f)));
  if(DECK[i]&&u.art!=='panzer')p+=STELL.deckung;if(kanonen)p-=freunde.filter(e=>abst(e,f)<8).length*.35;
  if(halten)p-=Math.hypot(x-u.linie[0],z-u.linie[1])*.16+Math.max(0,nah-1)*.6;else if(bogen){p-=Math.max(0,zur-3)*.6+wer.filter(w=>!w.e.oben&&abst(w,f)<26).length*2.5;p+=freunde.some(e=>abst(e,f)<16)?1.2:0;if(!freunde.some(e=>Z[zelle(e.x,e.z)]/HE<zur))p-=3}
  else{const mein=o.besitzer===seite;p-=mein?Math.min(zur,Math.max(0,naechster/HE-1))*.5:zur*.75;if(hier)p+=hier.besitzer!==seite?4:naechster<60?1.6:0;if(u.art==='infanterie'&&(LAND[i]===2||hier))p+=1;if(u.st<5)p-=nah*1.6+Math.max(0,3-naechster/HE);p-=Math.max(0,nah-1)*.8;
   for(const w of wer)if(VORTEIL[w.e.art][u.art]>1.25&&abst(w,f)<ART[w.e.art].bis+6)p-=.5;if(!hier)for(const w of wer)if(abst(w,f)<ART[w.e.art].bis+wegLaenge(w.e)*.55)p-=STELL.vorsicht*(u.art===w.e.art?1:VORTEIL[w.e.art][u.art]);if(u.art==='aufklaerer'){p-=nah*1.2;p-=Math.max(0,2-freunde.filter(e=>abst(e,f)<45).length)*.7}}
  return p};
 /* Ziele je Platz getrennt bewerten, damit der Bewegungsteil übersichtlich bleibt */
 const schuss=f=>{let w0=0,z0=null;if(!u.geschossen)for(const w of sicher)if(inWeite(u,f,w.e)){const e=kampf(u,f,w.e);let t=e.d*(w.e.art==='laster'?2:1.3)*(1+.08*(w.e.klasse+w.e.stufen[0]))-(e.c+e.v0)*1.05*verratChance(u,f);if(ART[u.art].bogen)for(const q of streu(u,f,w.e)){if(q.u.seite===seite)t-=q.d*1.7;else if(bekannt(seite,q.u))t+=q.d*1.2}if(w.e.st-e.d<.6)t+=5;if(u.st-e.c-e.v0<.6)t-=5;if(ortBei(w.e))t+=1.5;if(t>w0){w0=t;z0=w.e}}return[w0,z0]};
 const nimm=(x,z,k)=>{const f={x,z},[w,ziel]=schuss(f),p=prob(x,z,k)+w;if(!best||p>best.p)best={p,x,z,ziel,B}};
 nimm(u.x,u.z,0);if(u.rest>2)for(let b=1;b<NZ;b+=3)for(let a=1;a<NX;a+=3){const i=b*NX+a;if(B.D[i]<=B.rest&&!B.zu[i])nimm(a+.5-HX,b+.5-HZ,B.D[i])}return best}
