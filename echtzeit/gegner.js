/* Der Computergegner. Er spielt nach denselben Regeln wie der Mensch: gleiches Startgeld, gleiche Preise, gleiche Bauzeiten.
   Die Stufen unterscheiden sich nur darin, wie schnell und wie klug er handelt. */
import {klasse,schickeWerkstatt,kaputt,unbewaffnet,S,BAU,PRODUKT,VORTEIL,strom,hindernis,baue,bestelle,fahre,greifAn,randAbst} from './kampf.js';
import {suche,wegAbst} from './karte.js';
/* takt: Sekunden zwischen zwei Entscheidungen, laster: so viele Lastwagen, armee: höchstens so viele Kampfeinheiten,
   erster: frühester Angriff, pause: Sekunden zwischen Angriffen, gruppe: Größe des ersten Angriffs, mut: nötige Stärke gegenüber dem Gegner,
   geduld: greift danach trotzdem an, flucht: zieht sich unter diesem Kräfteverhältnis zurück, klug: wählt Einheiten passend zum Gegner */
export const STUFEN={
 leicht:{name:'Leicht',takt:4,laster:3,armee:10,erster:420,pause:190,gruppe:4,wachs:.5,mut:.7,geduld:90,flucht:0,wache:3,baustellen:1,schlange:1,klug:false,stoer:0,mech:0,schont:0,plan:['lager','kaserne','halle','turm','turm']},
 mittel:{name:'Mittel',takt:3,laster:4,armee:11,erster:360,pause:180,gruppe:6,wachs:1,mut:.85,geduld:100,flucht:.35,wache:4,baustellen:1,schlange:1,klug:true,stoer:0,mech:1,schont:0,plan:['lager','kaserne','halle','turm','turm','lager','werkstatt','turm']},
 schwer:{name:'Schwer',takt:1.5,laster:6,armee:27,erster:300,pause:100,gruppe:8,wachs:2,mut:1,geduld:70,flucht:.5,wache:4,baustellen:2,schlange:2,klug:true,stoer:150,mech:2,schont:26,plan:['lager','kaserne','halle','turm','lager','halle','werkstatt','turm','turm','kaserne','turm','halle']}};
export const neuerDenker=(seite,stufe)=>({seite,P:STUFEN[stufe],uhr:1,trupps:[],nr:0,wellen:0,groesse:STUFEN[stufe].gruppe,naechster:STUFEN[stufe].erster,stoer:STUFEN[stufe].stoer*1.6,sperre:{},wohin:0});
const weit=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),mitte=l=>({x:l.reduce((a,u)=>a+u.x,0)/l.length,z:l.reduce((a,u)=>a+u.z,0)/l.length});
const kraft=u=>u.istBau?(u.art==='turm'&&u.fertig?420*u.hp/u.max:0):unbewaffnet(u)?0:PRODUKT[u.art].preis*(.4+.6*u.hp/100)*(1+.05*(u.erf-1))*(klasse(u)?.kraft||1+.07*(u.stufen[0]+u.stufen[1]+u.stufen[2]));
const summe=l=>l.reduce((a,u)=>a+kraft(u),0);

export function denke(k,dt){if((k.uhr-=dt)>0)return;const P=k.P;k.uhr=P.takt*(.85+Math.random()*.3);
 const ist=o=>o.seite===k.seite,L={haus:S.bauten.filter(ist),alle:S.einheiten.filter(ist),fHaus:S.bauten.filter(b=>!ist(b)),fAlle:S.einheiten.filter(u=>!ist(u))};
 L.hq=L.haus.find(b=>b.art==='zentrale');if(!L.hq||!L.fHaus.length)return;L.v=Math.sign(L.fHaus[0].x-L.hq.x)||1;L.front={x:L.hq.x+L.v*40,z:L.hq.z};
 L.laster=L.alle.filter(u=>u.art==='laster');L.mech=L.alle.filter(u=>u.art==='maschinist');L.armee=L.alle.filter(u=>!unbewaffnet(u));L.fArmee=L.fAlle.filter(u=>!unbewaffnet(u));L.platz=L.haus.find(b=>b.art==='werkstatt'&&b.fertig);
 L.gefahr=L.fArmee.filter(f=>L.haus.some(b=>randAbst(b,f.x,f.z)<(f.art==='artillerie'?56:32))||L.laster.some(l=>l.ruhe<4&&l.angreifer===f));
 /* Hat die andere Seite kaum noch Truppen, geht es geradewegs aufs Hauptquartier */
 L.wehrlos=P.klug&&summe(L.fArmee)<summe(L.armee)*.15;
 const fehlt=bauen(k,P,L);produzieren(k,P,L,fehlt);fuehren(k,P,L)}

/* ---- Aufbauen: Plan von vorn durchgehen; was fehlt oder zerstört wurde, kommt zuerst wieder dran ---- */
function bauen(k,P,L){const n={},hat=a=>L.haus.filter(b=>b.art===a).length;let da=0,weg=0;for(const b of L.haus){const s=BAU[b.art].strom;if(s>0)da+=s;else weg-=s}
 let art=da<weg?'kraftwerk':null;if(!art)for(const a of P.plan){n[a]=(n[a]||0)+1;if(hat(a)<n[a]&&!(k.sperre[a]>S.zeit)){art=a;break}}
 /* genug Vorrat, aber alles gebaut: Türme nachrüsten */
 if(!art&&P.klug&&S.geld[k.seite]>1500&&hat('turm')<7&&!(k.sperre.turm>S.zeit))art='turm';
 if(!art)return null;if(art!=='kraftwerk'&&da+BAU[art].strom<weg)art='kraftwerk';if(k.sperre[art]>S.zeit)return null;
 if(L.haus.filter(b=>!b.fertig).length>=P.baustellen)return null;if(S.geld[k.seite]<BAU[art].preis)return art;
 const p=platz(k,L,art);if(!p||baue(k.seite,art,...p))k.sperre[art]=S.zeit+45;return null}
function platz(k,L,art){let punkt=L.hq;const v=L.v;
 if(art==='lager'){const q=S.quellen.filter(q=>q.menge>400&&!L.haus.some(b=>b.art==='lager'&&randAbst(b,q.x,q.z)<24)).sort((a,b)=>weit(a,L.hq)-weit(b,L.hq))[0];if(!q)return null;punkt=q}
 else if(art==='turm'){const t=L.haus.filter(b=>b.art==='turm').length;punkt={x:L.hq.x+v*(t<4?38:20),z:L.hq.z+[17,-15,28,-28,12,22,-20][t%7]}}
 let best=null,bw=1e9;for(const b of L.haus){if(!b.fertig)continue;for(let r=10;r<=32;r+=3.6)for(let i=0;i<14;i++){const w=(i+Math.random())*.449,x=Math.round(b.x+Math.cos(w)*r),z=Math.round(b.z+Math.sin(w)*r);let s=weit({x,z},punkt)+Math.random()*3;
   if(art!=='lager'&&art!=='turm'&&(x-L.hq.x)*v<-6)s-=3;
   /* Tore freihalten, eigene und die der anderen */
   if(s>=bw)continue;const B=BAU[art];/* Straße frei lassen und nicht zu weit nach vorn bauen */if(wegAbst(x,z)<B.hd+3.5)s+=22;if(art!=='turm'&&art!=='lager')s+=Math.max(0,(x-L.hq.x)*v-34)*1.5;if(L.haus.some(o=>{const d=(x-o.x)*v,q=Math.abs(z-o.z);return q<o.hd+B.hd&&(BAU[o.art].baut&&d>0&&d<o.hw+B.hw+11||B.baut&&d<0&&-d<o.hw+B.hw+11)}))s+=25;
   if(s<bw&&!hindernis(k.seite,art,x,z)){bw=s;best=[x,z]}}}
 return art==='lager'&&best&&bw>34?null:best}

/* ---- Einheiten herstellen ---- */
function produzieren(k,P,L,fehlt){const seite=k.seite,geld=()=>S.geld[seite],not=L.gefahr.length>0,spar=(fehlt&&!not?BAU[fehlt].preis:0)+(L.laster.length<2?150:0),bestellt=a=>L.haus.reduce((s,b)=>s+b.schlange.filter(p=>p.art===a).length,0);
 /* Lastwagen zuerst; sind die eigenen Fundstellen leer, reichen weniger */
 const nah=S.quellen.filter(q=>q.menge>0&&weit(q,L.hq)<60).length,soll=nah?P.laster:S.quellen.some(q=>q.menge>0)?Math.min(3,P.laster):0;
 for(const b of L.haus)if(b.art==='lager'&&b.fertig&&!b.schlange.length&&L.laster.length+bestellt('laster')<soll&&(geld()>=150+(L.laster.length>2?spar:0)))bestelle(b,'laster');
 /* Lastwagen auf die nahen Fundstellen verteilen */
 if(P.klug&&nah>1)L.laster.forEach((u,i)=>{if(u.ladung||u.quelle&&u.quelle.menge>0&&weit(u.quelle,L.hq)<60&&u.verteilt)return;const q=S.quellen.filter(q=>q.menge>0&&weit(q,L.hq)<60&&L.haus.some(b=>b.art==='lager'&&b.fertig&&randAbst(b,q.x,q.z)<30));if(q.length>1){u.quelle=q[i%q.length];u.weg=[];u.verteilt=true}});
  if(L.armee.length>5&&L.mech.length+bestellt('maschinist')<P.mech&&geld()>=250+spar){const h=L.haus.find(b=>b.art==='halle'&&b.fertig&&b.schlange.length<2);if(h)bestelle(h,'maschinist')}
 let zahl=L.armee.length;for(const b of L.haus)zahl+=b.schlange.filter(p=>!unbewaffnet(p)).length;
 for(const b of L.haus){if(!b.fertig||!BAU[b.art].baut||b.art==='lager')continue;b.sammel=[L.front.x-L.v*4,L.front.z+(b.z-L.hq.z)*.3];if(b.schlange.length>=P.schlange||zahl>=P.armee)continue;
  if(b.art==='kaserne'&&L.armee.filter(u=>u.art==='infanterie').length+bestellt('infanterie')>P.armee*.38)continue;
  const art=waehle(P,L,BAU[b.art].baut.filter(a=>a!=='maschinist'));if(geld()>=PRODUKT[art].preis+spar&&!bestelle(b,art))zahl++}}
function waehle(P,L,liste){if(liste.length===1)return liste[0];if(!P.klug)return['panzer','aufklaerer','panzer','panzerjaeger','artillerie'][Math.floor(Math.random()*5)];
 let best=liste[0],bw=-1e9;for(const a of liste){let w=.6*Math.random();const ges=L.fArmee.reduce((s,f)=>s+PRODUKT[f.art].preis,0);if(ges)for(const f of L.fArmee){const t=PRODUKT[f.art].preis/ges;w+=t*(VORTEIL[a][f.art]-.7*VORTEIL[f.art][a])}
  /* Mischung: nicht zu viel vom Gleichen; Artillerie lohnt sich gegen Türme */
  const teil=L.armee.filter(u=>u.art===a).length/Math.max(4,L.armee.length);w-=teil*2.6;if(a==='panzer')w+=.45;if(a==='artillerie')w+=Math.min(.5,L.fHaus.filter(b=>b.art==='turm').length*.12)-(L.armee.length<6?1:0);if(w>bw){bw=w;best=a}}return best}

/* ---- Truppen führen ---- */
const ruhig=u=>u.befehl==='halt'&&!u.schuss;
function losgehen(l,z,sturm){const g=l.filter(u=>u.art==='artillerie'&&sturm&&z.istBau),r=l.filter(u=>!g.includes(u));if(g.length)greifAn(g,z);if(r.length)fahre(r,z.x,z.z,true)}
/* Bereitstellungsraum: der Punkt auf dem Weg, der etwa m Meter vor dem Ziel liegt */
function davor(von,z,m){const w=[[von.x,von.z],...suche(von.x,von.z,z.x,z.z,false)];let rest=m;for(let i=w.length-1;i>0;i--){const d=Math.hypot(w[i][0]-w[i-1][0],w[i][1]-w[i-1][1]);if(d>=rest){const t=rest/d;return{x:w[i][0]+(w[i-1][0]-w[i][0])*t,z:w[i][1]+(w[i-1][1]-w[i][1])*t}}rest-=d}return{x:von.x,z:von.z}}
/* Was angreifen? Wertvolles, das schlecht bewacht und nicht zu weit weg ist */
const LOHN={zentrale:70,halle:62,kraftwerk:58,lager:55,kaserne:48,werkstatt:42,turm:30};
function zielFuer(P,L,m){let best=null,bw=-1e9;for(const b of L.fHaus){let w=(P.klug?LOHN[b.art]:40)+Math.random()*12-weit(b,m)*.45;if(P.klug)w-=[...L.fArmee,...L.fHaus].filter(f=>weit(f,b)<34).reduce((s,f)=>s+kraft(f),0)*.012;if(!b.fertig)w-=15;if(L.wehrlos&&b.art==='zentrale')w+=200;if(L.fHaus.length<4&&b.art==='zentrale')w+=60;if(w>bw){bw=w;best=b}}return best}
function fuehren(k,P,L){const lebt=new Set(L.armee);for(const t of k.trupps)t.l=t.l.filter(u=>lebt.has(u));k.trupps=k.trupps.filter(t=>t.l.length);const weg=new Set(k.trupps.flatMap(t=>t.l)),heim=L.armee.filter(u=>!weg.has(u)),kHeim=summe(heim),kFeind=summe(L.fArmee);
 /* Beschädigte Fahrzeuge zur Reparatur; auf Schwer auch mitten aus dem Angriff */
 if(L.platz){if(!L.gefahr.length){const l=heim.filter(u=>kaputt(u)&&u.hp<(P.schont?70:50)&&u.befehl!=='werkstatt'&&!u.schuss);if(l.length)schickeWerkstatt(l,L.platz)}
  if(P.schont)for(const t of k.trupps){const l=t.l.filter(u=>u.hp<P.schont&&kaputt(u));if(l.length&&t.l.length>l.length){schickeWerkstatt(l,L.platz);t.l=t.l.filter(u=>!l.includes(u))}}}
 /* Maschinisten: einer bleibt daheim, weitere fahren hinter dem Angriff her */
 {const t=k.trupps.find(t=>t.art==='angriff'&&t.phase!=='zurueck'),m=t&&t.l.length&&mitte(t.l);L.mech.forEach((u,i)=>{if(u.befehl!=='halt')return;const mit=m&&(i>0||P.mech===1&&t.phase==='sturm'),z=mit?{x:m.x-L.v*13,z:m.z}:L.front;if(weit(u,z)>(mit?18:24))fahre([u],z.x,z.z,true)})}
 /* Verteidigen */
 if(L.gefahr.length){const kG=summe(L.gefahr);if(P.klug&&kG>kHeim*1.1)for(const t of k.trupps)if(t.phase!=='sturm'){t.phase='zurueck';fahre(t.l,L.front.x,L.front.z)}
  const los=heim.filter(u=>!u.schuss&&(u.befehl==='halt'||u.befehl==='fahr'));if(los.length){const m=mitte(los),z=[...L.gefahr].sort((a,b)=>weit(a,m)-weit(b,m))[0];losgehen(los,z)}}
 else{const fern=heim.filter(u=>ruhig(u)&&weit(u,L.front)>27);if(fern.length)fahre(fern,L.front.x,L.front.z+(Math.random()-.5)*16,true);
  /* Angreifen, wenn die Gruppe steht und stark genug ist, oder wenn das Warten zu lange dauert */
  const da=heim.filter(u=>weit(u,L.front)<34&&u.befehl!=='werkstatt'),voll=L.armee.length>=P.armee-1;
  if((S.zeit>k.naechster||L.wehrlos&&S.zeit>P.erster)&&!k.trupps.some(t=>t.art==='angriff')&&(da.length>=Math.min(k.groesse,P.armee*.65)&&(L.wehrlos||kHeim>kFeind*P.mut||voll||S.zeit>k.naechster+P.geduld)||P.klug&&da.length>4&&kHeim>kFeind*1.8+600)||S.zeit>k.naechster+P.geduld*4&&da.length>=3&&!k.trupps.length){
   const l=[...da].sort((a,b)=>kraft(b)-kraft(a)).slice(0,Math.max(3,da.length-(voll||kHeim>kFeind*2?1:P.wache))),z=zielFuer(P,L,mitte(l));if(z){l.length=Math.min(l.length,Math.max(3,P.klug?99:Math.round(k.groesse)));const p=davor(mitte(l),z,z.art==='zentrale'?62:56);k.trupps.push({nr:++k.nr,art:'angriff',l,ziel:z,punkt:p,phase:'marsch',seit:S.zeit,start:l.length});fahre(l,p.x,p.z,true);k.groesse+=P.wachs;k.naechster=S.zeit+P.pause}}
  /* Störtrupp auf Lastwagen */
  if(P.stoer&&S.zeit>k.stoer){k.stoer=S.zeit+P.stoer;const l=heim.filter(u=>u.art==='aufklaerer').slice(0,3),z=lasterZiel(L);if(l.length>1&&z){k.trupps.push({nr:++k.nr,art:'stoer',l,ziel:z,phase:'sturm',seit:S.zeit,start:l.length});greifAn(l,z)}}}
 for(const t of k.trupps){const m=mitte(t.l),frei=t.l.filter(ruhig),fNah=[...L.fArmee,...L.fHaus].filter(f=>weit(f,m)<42);
  if(t.phase==='zurueck'){if(frei.length)fahre(frei.filter(u=>weit(u,L.front)>=27),L.front.x,L.front.z);if(t.l.every(u=>weit(u,L.front)<27)||S.zeit-t.seit>60)t.l=[];continue}
  if(P.flucht&&t.phase==='sturm'){const e=summe(t.l.filter(u=>weit(u,m)<45)),g=summe(fNah);if(g>300&&e<g*P.flucht){t.phase='zurueck';t.seit=S.zeit;fahre(t.l,L.front.x,L.front.z);continue}}
  if(t.art==='stoer'){if(t.ziel.hp<=0||S.zeit-t.seit>90){const z=S.zeit-t.seit<90&&lasterZiel(L);if(z){t.ziel=z;greifAn(t.l,z)}else{t.phase='zurueck';t.seit=S.zeit;fahre(t.l,L.front.x,L.front.z)}}continue}
  if(L.wehrlos&&t.phase==='sturm'){const z=L.fHaus.find(b=>b.art==='zentrale'),l=t.l.filter(u=>u.ziel!==z);if(z&&l.length){t.ziel=z;greifAn(l,z)}continue}
  if(t.ziel.hp<=0){const z=zielFuer(P,L,m);if(!z)continue;t.ziel=z;if(t.phase==='marsch')t.punkt=davor(m,z,56);frei.length&&losgehen(frei,t.phase==='marsch'?t.punkt:z,t.phase==='sturm')}
  if(t.phase==='marsch'){const da=t.l.filter(u=>weit(u,t.punkt)<26).length;if(da>=t.l.length*.8||S.zeit-t.seit>75){t.phase='sturm';k.wellen++;S.melde('welle',k.wellen,k.seite);losgehen(t.l,t.ziel,true)}else if(frei.length){const w=frei.filter(u=>weit(u,t.punkt)>=26);if(w.length)fahre(w,t.punkt.x,t.punkt.z,true)}}
  else if(frei.length>=t.l.length*.4||frei.length>2)losgehen(frei,naechstes(L,m,t.ziel),true)}
 k.trupps=k.trupps.filter(t=>t.l.length)}
/* Wer schon in der Basis steht, räumt erst das Nächstliegende ab */
const naechstes=(L,m,z)=>{const n=[...L.fHaus].sort((a,b)=>weit(a,m)-weit(b,m))[0];return n&&weit(n,m)<weit(z,m)-14?n:z};
const lasterZiel=L=>L.fAlle.filter(u=>u.art==='laster').map(u=>[L.fHaus.filter(b=>b.art==='turm'&&weit(b,u)<34).length*50+Math.abs(u.x-L.hq.x)*.3,u]).sort((a,b)=>a[0]-b[0])[0]?.[1];
