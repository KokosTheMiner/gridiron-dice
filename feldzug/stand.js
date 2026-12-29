/* Was zwischen den Gefechten gilt: Geld, Prestige, Truppe, Einsatzgrenzen. Kein Bild. */
import {titel,richtig,FEINDE,feindVon,SOELDNER,BUERO,HERZEN,SOLD} from './generaele.js';
import {wetterBei,luft,KLASSEN,klassig,nenne,KOENNEN,rang} from './regeln.js';
import {EINSAETZE} from './einsaetze.js';
/* Geld kauft Einheiten und Ausrüstung, Prestige nur Beförderungen */
export const PREIS={infanterie:120,aufklaerer:160,panzerjaeger:180,panzer:240,artillerie:520,pionier:200,flak:200,jaeger:380,erdkampf:460,bomber:950},TEIL_KAUF=80,TEIL_VERKAUF=40,KLASSE_PREIS=[180,240,320,420];
export const TEILE=['Geschützteile','Stahlplatten','Motorteile'],RAENGE=['Rekrut','Kampferprobt','Veteran','Elite','Held'],PUNKTE_NOETIG=8;
/* Höchstzahl je Art im Einsatz; im Depot gibt es keine Grenze */
export const GRENZE={flak:2,jaeger:2,erdkampf:2,bomber:1,pionier:2,panzer:4,infanterie:5,panzerjaeger:3,artillerie:2,aufklaerer:2},MEHRZAHL={flak:'Flak',jaeger:'Luftkampfjets',erdkampf:'Erdkampfjets',bomber:'Strategische Bomber',pionier:'Pioniere',panzer:'Panzer',infanterie:'Infanterie',panzerjaeger:'Panzerjäger',artillerie:'Artillerie',aufklaerer:'Aufklärer'};
/* Bodentruppen und Flugzeuge haben getrennte Einsatzplätze */
export const flugPlaetze=nr=>nr<3?1:nr<6?2:nr<9?3:4,plaetze=nr=>Math.min(12,6+Math.floor((nr-1)/2)),LOHN={sieg:360,gegner:40,ort:10,trost:180,trostGegner:20},EHRE={sieg:40,gegner:10,ort:2,trost:10,trostGegner:5};
export const summe=s=>s[0]+s[1]+s[2],befKosten=erf=>10*(erf+1),imEinsatz=st=>st.trupp.filter(t=>t.dabei);
const frisch=(st,art,alt)=>{const l=[...st.trupp,...st.verloren];return{id:Math.max(0,...l.map(t=>t.id))+1,art,alt:!!alt,nr:Math.max(0,...l.filter(t=>t.art===art&&!!t.alt===!!alt).map(t=>t.nr))+1,stufen:[0,0,0],klasse:0,fort:0,erf:1,bef:false,dabei:false}};
export function neuerStand(){const st={v:1,nr:1,geld:200,prestige:0,lager:[0,0,0],trupp:[],verloren:[],generaele:[],genNr:0,phase:'gefecht'};for(const a of['panzer','panzer','infanterie','aufklaerer','panzerjaeger','artillerie'])st.trupp.push(Object.assign(frisch(st,a),{dabei:true}));schenke(st);return st}
/* Pioniere, ein Luftkampfjet und eine Flak als Zugabe in der Reserve */
function schenke(st){st.feinde??={};st.gefangene??=[];st.soeldnerTot??=[];if(!st.pioniere){st.pioniere=true;st.trupp.push(frisch(st,'pionier'))}if(!st.flieger){st.flieger=true;st.trupp.push(frisch(st,'jaeger'));st.trupp.push(frisch(st,'flak'))}}
/* Kampagne: dieselbe Truppe, aber feste Einsätze mit Zielen. fertig: Einsatz → 1 geschafft, 2 mit Zusatzziel */
export function kampagneStand(nr=1){const st=neuerStand();st.kampagne={fertig:{}};st.stufe=2;st.phase='lage';st.nr=nr;/* Quereinstieg zum Ausprobieren */for(let i=1;i<nr;i++){st.kampagne.fertig[i]=2;belohne(st,EINSAETZE[i-1].bonus)}if(nr>1){st.geld+=(nr-1)*420;st.prestige+=(nr-1)*90;for(const t of st.trupp)t.bef=t.dabei}return st}
/* Schwierigkeit der Kampagne: Anteil an Geld und Prestige nach einem Sieg. Belohnungen für Zusatzziele bleiben gleich. Alte Spielstände und das freie Spiel sind normal.
   Bis zum ersten Sieg ist jede Stufe wählbar, danach geht es nur noch leichter. */
export const SCHWER=[['Sehr leicht',1.25,1.25],['Leicht',1.25,1],['Normal',1,1],['Schwer',.75,1],['Sehr schwer',.75,.75]],stufeVon=st=>st.stufe??2,stufeFest=st=>!!st.stufeFest||st.stufe===undefined&&geschafft(st)>0;
const START=nr=>[(nr-1)*420,(nr-1)*90];
export function setzeStufe(st,n){if(!SCHWER[n]||stufeFest(st)&&n>stufeVon(st))return false;if(!stufeFest(st)&&st.nr>1){/* Quereinstieg: das Startgeld passt sich an */const[g,p]=START(st.nr),a=SCHWER[stufeVon(st)],b=SCHWER[n];st.geld=Math.max(0,st.geld+Math.round(g*(b[1]-a[1])));st.prestige=Math.max(0,st.prestige+Math.round(p*(b[2]-a[2])));delete st.ankunft}st.stufe=n;return true}
/* Reihenfolge: 5 und 6 stehen gleichzeitig zur Wahl */
export const geschafft=st=>Object.keys(st.kampagne.fertig).length,naechster=st=>{let n=1;while(st.kampagne.fertig[n])n++;return n},zurWahl=st=>[5,6].includes(st.nr)?[5,6].filter(n=>!st.kampagne.fertig[n]):[st.nr];
export function waehleEinsatz(st,n){if(!zurWahl(st).includes(n))return;st.nr=n;for(const f of[true,false]){const l=imEinsatz(st).filter(t=>luft(t)===f);l.slice(f?flugPlaetze(n):plaetze(n)).forEach(t=>t.dabei=false)}}
export const wetterFuer=(st,runde)=>wetterBei(st.nr,runde,einsatz(st)?.wetter);
export const einsatz=st=>st.kampagne?EINSAETZE[st.nr-1]:null,bonusFuer=st=>einsatz(st)?.bonus||bonusZiel(st.nr);
export const zielText=z=>z.art==='durch'?`Durchbrich die Front: ${z.zahl} Bodeneinheiten müssen am Ende einer Runde hinter der Fahnenlinie stehen. Du hast ${z.frist} Runden Zeit.`:z.art==='kolonne'?`Fang mindestens ${z.brauchst} Lastwagen ab, bevor sie im Osten entkommen.`:z.art==="halten"&&z.wen?`Halte ${z.wen} bis zum Ende von Runde ${z.bis}.`:z.art==="halten"?`${z.ort} muss am Ende von Runde ${z.bis} dir gehören.`:`Nimm ${z.wen||z.ort} ein und halte es zwei Runden lang. Du hast ${z.frist} Runden Zeit.`;
/* besondere Belohnungen für Zusatzziele */
function belohne(a,b){if(b.lohn==='geld150')a.geld+=150;else if(b.lohn==='pionier')a.trupp.push(Object.assign(frisch(a,'pionier'),{name:'Brückenbauer',stufen:[1,1,2],erf:2}));else if(b.lohn==='jagdflieger')a.trupp.push(Object.assign(frisch(a,'jaeger'),{name:'Falke',stufen:[2,1,2],erf:5}));else if(b.lohn==='geld')a.geld+=250;else if(b.lohn==='nachschub'){a.geld+=400;for(const i of[0,1,2])a.lager[i]+=2}else if(b.lohn==='general')neuerGeneral(a);else if(b.lohn==='schwer')a.trupp.push(Object.assign(frisch(a,'panzer'),{name:'Eisenfaust',klasse:2,erf:7}));else if(b.lohn==='abzeichen')a.abzeichen=true;else if(b.lohn==='wahl')a.wahl=[macheGeneral(a),macheGeneral(a)].map(g=>({...g,staerke:3}));else if(b.lohn==='prestige')a.prestige+=60}
export const pruefeStand=a=>{if(a?.v!==1||!Array.isArray(a.trupp)||!a.trupp.length)return null;a.generaele??=[];a.generaele.forEach(richtig);a.wahl?.forEach(richtig);a.genNr??=0;schenke(a);/* früher durften zwei Bomber mit */a.trupp.filter(t=>t.art==='bomber'&&t.dabei).slice(GRENZE.bomber).forEach(t=>t.dabei=false);if(a.kampagne)a.kampagne.fertig??={};return a};
/* Endrang der Kampagne nach geschafften Zusatzzielen */
export const sterne=st=>Object.values(st.kampagne.fertig).filter(n=>n>1).length,endrang=n=>n>7?'Feldmarschall':n>5?'General':n>3?'Oberst':n>1?'Major':'Hauptmann';
/* Warum eine Einheit nicht mitkann, oder leer */
export function hindernis(st,u){const d=imEinsatz(st),f=luft(u),n=f?flugPlaetze(st.nr):plaetze(st.nr);if(d.filter(t=>luft(t)===f).length>=n)return f?(n===1?'Der Platz für Flugzeuge ist belegt.':'Alle '+n+' Plätze für Flugzeuge sind belegt.'):'Alle '+n+' Plätze sind belegt.';if(d.filter(t=>t.art===u.art).length>=GRENZE[u.art])return'Höchstens '+GRENZE[u.art]+' × '+MEHRZAHL[u.art]+' im Einsatz.';return''}
/* Was in der Einheit steckt, und was der Verkauf bringt: die Hälfte, dazu 5 % je Erfahrungsstufe */
export const sachwert=u=>PREIS[u.art]+summe(u.stufen)*TEIL_KAUF+(klassig(u)?KLASSE_PREIS.slice(0,u.klasse).reduce((a,b)=>a+b,0):0),erloes=u=>Math.round(sachwert(u)*.5*(1+.05*(u.erf-1))/5)*5;
/* ---- Generäle: ab Elite zuteilbar, höchstens einer je Einheit ---- */
export const generalAb=st=>bueroHat(st,'schule')?5:7,generalVon=(st,u)=>st.generaele.find(g=>g.unit===u.id)||null;
const NAMEN=['Falk','Brandt','Steiner','Adler','Winter','Hagen','Rabe'],REIHE=['furten','sturm','spaeher','bollwerk','eile','scharf','arzt'];
export function neuerGeneral(st){const g=macheGeneral(st);st.generaele.push(g);return g}
export function nimmGeneral(st,i){if(!st.wahl?.[i])return;st.generaele.push(st.wahl[i]);delete st.wahl}
function macheGeneral(st){const n=st.genNr++,g={id:n+1,name:titel(NAMEN[n%NAMEN.length]+(n>=NAMEN.length?' '+(Math.floor(n/NAMEN.length)+1):'')),koennen:REIHE[n%REIHE.length],staerke:n?1+Math.floor(Math.random()*3):3,unit:null};return g}
/* ---- Bezahlte Generäle: Söldner und übergelaufene Gefangene. Wer Sold bekommt, hat Herzen ----
   st.feinde: Anführer → frei (Vorgabe), gefangen, dienst, rache (zurück beim Gegner, kommt im nächsten Gefecht) oder tot */
export const BUERO_PREIS=400,BUERO_MAX=2,BILANZ=.25,imBuero=st=>st.generaele.filter(g=>g.buero),/* beim letzten Herz arbeitet niemand mehr */bueroHat=(st,k)=>imBuero(st).some(g=>g.koennen===k&&g.herz>1),klassePreis=(st,k)=>Math.round(KLASSE_PREIS[k]*(bueroHat(st,'stahl')?.75:1)/5)*5;
export const SOELDNER_PREIS=300,SOELDNER_MAX=2,UEBERLAUF=40,TAUSCH=200;
const status=(st,k)=>st.feinde?.[k]||'frei',neueId=st=>Math.max(100,...st.generaele.map(g=>g.id))+1;
export const soeldner=st=>st.generaele.filter(g=>g.soeldner),soldSumme=st=>st.generaele.filter(g=>g.sold).length*SOLD;
/* ein Angebot je Depotbesuch, es wechselt nach jedem Sieg */
export function angebot(st){if(st.soeldnerNr===st.nr)return null;const frei=Object.keys(SOELDNER).filter(n=>!st.soeldnerTot.includes(n)&&!st.generaele.some(g=>g.name===titel(n)));if(!frei.length)return null;const n=frei[st.nr%frei.length];return{nachname:n,name:titel(n),koennen:SOELDNER[n],staerke:1}}
/* Zahltag nach jedem Gefecht: wer am unzufriedensten ist, bekommt zuerst */
function zahltag(a){const r={bezahlt:0,offen:[],weg:[]};for(const g of a.generaele.filter(g=>g.sold).sort((x,y)=>x.herz-y.herz)){if(a.geld>=g.sold){a.geld-=g.sold;r.bezahlt+=g.sold;g.herz=Math.min(HERZEN,g.herz+1)}else if(--g.herz>0)r.offen.push({name:g.name,herz:g.herz});else{const k=g.feind;if(k)a.feinde[k]='rache';a.generaele.splice(a.generaele.indexOf(g),1);r.weg.push({name:g.name,feind:!!k})}}return r}
/* wer den Gegner anführt: im Einsatz vorgegeben, im freien Spiel jedes dritte Mal, dazu alle Übergelaufenen */
function anfuehrer(st){const l=Object.keys(FEINDE).filter(k=>status(st,k)==='rache');if(!st.kampagne&&st.nr%3===0){const f=['grimm','krall','schakal','klopfer','riegel','voodoo','donner'].filter(k=>status(st,k)==='frei');if(f.length)l.push(f[(st.nr/3-1)%f.length])}return l}
const fuehre=(u,k)=>Object.assign(u,{klasse:klassig(u)?Math.min(KLASSEN.length-1,u.klasse+1):u.klasse,general:{id:0,...FEINDE[k]}});
function mitAnfuehrern(st,liste){for(const k of anfuehrer(st)){if(liste.some(u=>u.general&&feindVon(u.general)===k))continue;const l=liste.filter(u=>!u.general&&!luft(u)&&!['bunker','laster'].includes(u.art)),u=l.find(FEINDE[k].art?u=>u.art===FEINDE[k].art:klassig)||l[0];if(u)fuehre(u,k)}return liste}
export const gegnerFrei=st=>mitAnfuehrern(st,gegnerListe(st.nr));
/* ---- Bonusziel je Gefecht: zählt nur zusammen mit einem Sieg ---- */
export const bonusZiel=nr=>({...(nr%3===1?{art:'ort',ort:'Ostdorf',bis:gross(nr)?12:8}:nr%6===3?{art:'siege',min:Math.ceil(plaetze(nr)*.6)}:{art:'verluste',max:Math.floor(plaetze(nr)/2)}),lohn:['general','prestige','geld'][nr%3]});
export const bonusText=b=>b.art==='orte'?'Verliere keinen der drei Orte':b.art==='general'?'Besiege oder fange General Krall':b.art==='artillerie'?'Schalte beide Artillerien aus':b.art==='kolonne'?'Lass keinen Lastwagen entkommen':b.art==='regen'?`Sei fertig, bevor es in Runde ${b.bis+1} regnet`:b.art==='halle'?'Triff die Flugzeughalle nicht':b.art==='ort'?`Nimm ${b.ort} bis Runde ${b.bis} ein`:b.art==='siege'?`Vernichte mindestens ${b.min} Gegner`:`Verliere höchstens ${b.max===1?'eine Einheit':b.max+' Einheiten'}`,LOHNTEXT={general:'ein General',prestige:'60 Prestige',geld:'250 Geld',geld150:'150 Geld',pionier:'erfahrene Pioniere mit Ausrüstung',jagdflieger:'ein Veteranen-Luftkampfjet',nachschub:'400 Geld und 6 Ausrüstungsteile',wahl:'ein General deiner Wahl',schwer:'ein Schwerer Panzer mit Eliteabzeichen',abzeichen:'das goldene Rangabzeichen'};

/* So kam die Truppe ins Depot: Bis zum Sieg lassen sich alle Einkäufe zurücknehmen, auch nach einer Wiederholung */
const etappe=st=>st.kampagne?geschafft(st):st.nr,kern=st=>JSON.stringify([st.geld,st.prestige,st.lager,st.generaele,st.gefangene,st.trupp.map(({dabei,name,...t})=>t)]);
export function merkeAnkunft(st){if(st.ankunft?.etappe===etappe(st))return;const{ankunft,...r}=st;st.ankunft={etappe:etappe(st),stand:structuredClone(r)}}
export const geaendert=st=>!!st.ankunft?.stand&&kern(st)!==kern(st.ankunft.stand);
/* Einsatz einer Kampagne mit frischer, passender Truppe; schon verdiente Sterne bleiben */
export function kampagneAb(nr,alt){const st=kampagneStand(nr);for(let i=1;i<nr;i++)st.kampagne.fertig[i]=alt?.kampagne?.fertig?.[i]||1;return st}
/* Jede Handlung prüft selbst, ob sie erlaubt ist, und meldet true oder false */
const zahle=(st,n)=>st.geld>=n&&(st.geld-=n,true);
export const TAT={
 zurueck(st){const a=pruefeStand(structuredClone(st.ankunft?.stand??null));if(!a)return false;const{nr,phase,ankunft,stufe}=st,namen=new Map(st.trupp.map(t=>[t.id+t.art,t.name]));for(const k in st)delete st[k];Object.assign(st,a,{phase,ankunft},stufe===undefined?{}:{stufe});for(const t of st.trupp){const n=namen.get(t.id+t.art);if(n)t.name=n}if(st.kampagne)waehleEinsatz(st,nr);return true},
 befoerdern(st,u){if(!u.bef||u.erf>9||st.prestige<befKosten(u.erf))return false;st.prestige-=befKosten(u.erf);u.erf++;u.bef=false;return true},
 ausbauen(st,u,i){if(klassig(u)||!u.stufen[i])return false;u.stufen[i]--;st.lager[i]++;return true},
 einbauen(st,u,i){if(klassig(u)||u.stufen[i]>4)return false;if(st.lager[i])st.lager[i]--;else if(!zahle(st,TEIL_KAUF))return false;u.stufen[i]++;return true},
 umruesten(st,u){if(!klassig(u)||u.klasse>=KLASSEN.length-1||!zahle(st,klassePreis(st,u.klasse)))return false;u.klasse++;u.fort=0;return true},
 teilKaufen(st,_,i){if(!zahle(st,TEIL_KAUF))return false;st.lager[i]++;return true},
 teilVerkaufen(st,_,i){if(!st.lager[i])return false;st.lager[i]--;st.geld+=TEIL_VERKAUF;return true},
 anwerben(st,_,was){const art=was;if(!PREIS[art]||!zahle(st,PREIS[art]))return false;const u=frisch(st,art);u.dabei=!hindernis(st,u);st.trupp.push(u);return true},
 verkaufen(st,u){if(st.trupp.length<2)return false;st.geld+=erloes(u);const g=generalVon(st,u);if(g)g.unit=null;st.trupp.splice(st.trupp.indexOf(u),1);return true},
 einsatz(st,u){if(u.dabei){u.dabei=false;return true}if(hindernis(st,u))return false;return u.dabei=true},
 general(st,u,id){const g=st.generaele.find(g=>g.id===+id);if(!g||g.buero||g.koennen==='ass'&&!luft(u)||u.erf<generalAb(st)||generalVon(st,u))return false;g.unit=u.id;return true},
 soeldner(st){const g=angebot(st);if(!g||soeldner(st).length>=SOELDNER_MAX||!zahle(st,SOELDNER_PREIS))return false;st.soeldnerNr=st.nr;st.generaele.push({id:neueId(st),name:g.name,koennen:g.koennen,staerke:g.staerke,unit:null,sold:SOLD,herz:HERZEN,soeldner:g.nachname});return true},
 buero(st,_,k){const g=BUERO.find(b=>b.koennen===k),da=imBuero(st);if(!g||da.length>=BUERO_MAX||da.some(b=>b.koennen===k)||!zahle(st,BUERO_PREIS))return false;st.generaele.push({id:neueId(st),...g,unit:null,sold:SOLD,herz:HERZEN});return true},
 ueberlaufen(st,_,k){const i=st.gefangene.indexOf(k);if(i<0||st.prestige<UEBERLAUF)return false;st.prestige-=UEBERLAUF;st.gefangene.splice(i,1);st.feinde[k]='dienst';st.generaele.push({id:neueId(st),...FEINDE[k],unit:null,sold:SOLD,herz:HERZEN,feind:k});return true},
 austauschen(st,_,k){const i=st.gefangene.indexOf(k);if(i<0)return false;st.gefangene.splice(i,1);st.feinde[k]='rache';st.geld+=TAUSCH;return true},
 entlassen(st,_,id){const g=st.generaele.find(g=>g.id===+id);if(!g?.sold)return false;if(g.feind)st.feinde[g.feind]='rache';st.generaele.splice(st.generaele.indexOf(g),1);return true},
 abziehen(st,u){const g=generalVon(st,u);if(!g)return false;g.unit=null;return true},
 umbenennen(st,u,name){name=String(name).trim().slice(0,22);if(name)u.name=name;else delete u.name;return true}};
/* ---- Gegner je Gefecht ---- */
export const WACHSTUM={klasse:.25,stufen:.58,erf:.2};
const FOLGE=['panzer','panzer','infanterie','aufklaerer','panzerjaeger','artillerie','infanterie','panzer','panzerjaeger','artillerie','infanterie','panzer'];
/* ab dem zweiten Gefecht zusätzlich Flak, ab dem dritten Flugzeuge */
const LUFT=[[],[],['flak'],['flak','jaeger'],['flak','jaeger'],['flak','erdkampf'],['flak','jaeger','erdkampf'],['flak','flak','jaeger','erdkampf'],['flak','flak','jaeger','bomber'],['flak','flak','jaeger','jaeger','erdkampf'],['flak','flak','jaeger','jaeger','erdkampf','bomber']];
/* Ab dem vierten Gefecht: große Schlachten. Beide Seiten bekommen eine besetzte Hauptkampflinie dazu und stellen ihre eigene Truppe frei auf. */
export const GROSS_AB=4,gross=nr=>nr>=GROSS_AB,linienZahl=nr=>gross(nr)?Math.min(10,nr):0;
const LINIE=['infanterie','panzerjaeger','infanterie','panzerjaeger','infanterie','panzer','artillerie','infanterie','flak','panzer'];
export const linienListe=nr=>ruesten(LINIE.slice(0,linienZahl(nr)),nr),gegnerListe=nr=>ruesten([...FOLGE.slice(0,plaetze(nr)),...LUFT[Math.min(nr,LUFT.length-1)]],nr);
/* Gegner eines Einsatzes mit Platz und Haltebefehl */
export const einsatzGegner=st=>{const g=einsatz(st)?.gegner||[];return mitAnfuehrern(st,ruesten(g.map(e=>e[0]),st.nr).map((u,i)=>{const v={...u,x:g[i][1],z:g[i][2],haelt:g[i][3]},k=g[i][4];return k&&['frei','rache'].includes(status(st,k))?fuehre(v,k):v}))},einsatzLinie=st=>{const l=einsatz(st)?.linie||[];return ruesten(l.map(e=>e[0]),st.nr).map((u,i)=>({...u,x:l[i][1],z:l[i][2]}))};
function ruesten(arten,nr){let p=0;return arten.map((art,i)=>
{const u={art,stufen:[0,0,0],klasse:0,erf:Math.min(10,1+Math.floor((nr-1)*WACHSTUM.erf))};if(art==='panzer')u.klasse=Math.min(4,Math.floor((nr-1)*WACHSTUM.klasse+(p++%2?0:.5)));else if(art!=='laster')for(let k=0,n=Math.min(15,Math.round((nr-1)*WACHSTUM.stufen));k<n;k++)u.stufen[(k+i)%3]++;return u})}
export const gegnerText=st=>{const m=new Map(),l=einsatz(st)?einsatzGegner(st):[...gegnerFrei(st),...linienListe(st.nr)],f=l.filter(u=>u.general).map(u=>u.general.name);for(const u of l)m.set(nenne(u),(m.get(nenne(u))||0)+1);return[...m].map(([a,n])=>(n>1?n+' × ':'')+a).join(', ')+(f.length?'. Angeführt von '+f.join(' und '):'')};
/* große Schlachten bringen mehr Geld, je später desto mehr */
export const zuschlag=nr=>gross(nr)?130*(nr-3):0;
/* Zusatzziel. sicher: war beim Sieg schon erreicht und bleibt es, auch wenn man danach weiterspielt */
function bonusPruefen(b,S,s){if(b.sicher){b.ok=true;return}if(b.art==='verluste')b.ok=S.verluste<=b.max;if(b.art==='siege')b.ok=S.siege>=b.min;if(b.art==='halle')b.ok=!S.halleTreffer;if(b.art==='orte')b.ok=!S.ortVerloren;if(b.art==='general')b.ok=S.krallTot;if(b.art==='artillerie')b.ok=S.artTot>=b.zahl;if(b.art==='kolonne')b.ok=!S.entkommen;if(b.art==='regen')b.ok=S.letzte<=b.bis;/* alle Gegner rechtzeitig besiegt zählt wie eingenommen */if(b.art==='ort'&&S.ziel&&s&&S.runde<=b.bis)b.ok=true;}
const wiederDa=(S,holen)=>t=>S.einheiten.find(u=>u.seite==='ich'&&u.tid===t.id&&(!u.notland||holen))||(S.geborgen||[]).find(u=>u.tid===t.id),verlustZahl=(a,S,z)=>S.verluste=imEinsatz(a).filter(t=>!z(t)).length,holt=S=>S.einheiten.some(u=>u.seite==='ich'&&u.art==='pionier');
export function bonusSichern(st,S){verlustZahl(st,S,wiederDa(S,holt(S)));bonusPruefen(S.bonus,S,true);S.bonus.sicher=!!S.bonus.ok}
/* Abrechnung: Sieg bringt alles, eine Niederlage nur Trost. Gefallene Einheiten sind immer endgültig verloren, Überlebende behalten, was sie gelernt haben */
export function nachGefecht(st,S){const a=structuredClone(st);a.phase=a.kampagne?'lage':'depot';const s=S.sieg;S.zuschlag=s?zuschlag(st.nr):Math.round(zuschlag(st.nr)/2);S.lohn=S.zuschlag+(s?LOHN.sieg+S.siege*LOHN.gegner+S.ortRunden*LOHN.ort:LOHN.trost+S.siege*LOHN.trostGegner);S.ehre=s?EHRE.sieg+S.siege*EHRE.gegner+S.ortRunden*EHRE.ort:EHRE.trost+S.siege*EHRE.trostGegner;{const[,g,p]=SCHWER[stufeVon(st)],l=S.lohn,e=S.ehre;if(s){S.lohn=Math.round(l*g);S.ehre=Math.round(e*p);if(a.kampagne)a.stufeFest=true}S.lohnMehr=S.lohn-l;S.ehreMehr=S.ehre-e}S.bilanz=bueroHat(a,'finanz')?Math.round(S.lohn*BILANZ):0;a.geld+=S.lohn+S.bilanz-S.ausgaben;a.prestige+=S.ehre;/* gefallene Generäle sind endgültig verloren, auch nach einer Niederlage */for(const u of S.einheiten)if(u.seite==='ich'&&u.notland&&u.general&&!(s&&S.einheiten.some(p=>p.seite==='ich'&&p.art==='pionier'))&&!S.generalTot.includes(u.general.id))S.generalTot.push(u.general.id);for(const g of a.generaele)if(S.generalTot.includes(g.id)){if(g.soeldner)a.soeldnerTot.push(g.soeldner);if(g.feind)a.feinde[g.feind]='tot'}a.generaele=a.generaele.filter(g=>!S.generalTot.includes(g.id));/* besiegte und gefangene Anführer zählen nur bei einem Sieg */if(s){for(const k of S.feindTot||[])a.feinde[k]='tot';for(const k of S.gefangen||[]){a.feinde[k]='gefangen';a.gefangene.push(k)}}
 const zurueck=wiederDa(S,s&&holt(S)),b=S.bonus;verlustZahl(a,S,zurueck);bonusPruefen(b,S,s);S.neuerGeneral=null;if(s&&b.ok){if(b.lohn==='general')S.neuerGeneral=neuerGeneral(a);else belohne(a,b)}
 if(s){if(a.kampagne)a.kampagne.fertig[a.nr]=b.ok?2:1;a.nr=a.kampagne?naechster(a):a.nr+1;S.beute.forEach((n,i)=>a.lager[i]+=n)}S.gefallen=[];const da=[];for(const t of a.trupp){if(!t.dabei){da.push(t);continue}const u=zurueck(t);if(u){t.stufen=[...u.stufen];t.klasse=u.klasse;t.fort=u.fort;t.bef=t.erf<10&&(t.bef||u.siege>0||u.punkte>=PUNKTE_NOETIG);da.push(t)}else{t.bef=t.dabei=false;t.einsatz=st.nr;a.verloren.push(t);S.gefallen.push(t)}}a.trupp=da;/* niemand mehr am Boden im Einsatz: die Reserve rückt nach */if(!da.some(t=>t.dabei&&!luft(t)))for(const t of da)if(!t.dabei&&!hindernis(a,t))t.dabei=true;S.sold=zahltag(a);return a}
/* Einfacher Einkäufer für Testfeldzüge */
/* Truppe für eine einzelne große Schlacht zum Ausprobieren */
export function schlachtStand(nr){const st=neuerStand();st.nr=nr;st.geld=nr*520;for(const t of st.trupp){t.erf=Math.min(10,Math.ceil(nr*.7));if(klassig(t))t.klasse=Math.min(4,Math.floor(nr/3))}return einkauf(st)}
export function einkauf(st){for(const u of st.trupp)while(u.bef&&TAT.befoerdern(st,u));const soll={};for(const u of gegnerListe(st.nr))soll[u.art]=(soll[u.art]||0)+1;for(const t of st.trupp)t.dabei=false;const nimm=()=>{for(const a in soll){const l=st.trupp.filter(t=>t.art===a).sort((x,y)=>y.klasse*4+summe(y.stufen)+y.erf-x.klasse*4-summe(x.stufen)-x.erf);l.slice(0,soll[a]).forEach(t=>{if(!t.dabei&&!hindernis(st,t))t.dabei=true})}};
 for(const a in soll)while(st.trupp.filter(t=>t.art===a).length<soll[a]&&TAT.anwerben(st,null,a));nimm();
 for(let n=0;n<40;n++){const l=imEinsatz(st).filter(t=>klassig(t)?t.klasse<4:summe(t.stufen)<15).sort((a,b)=>(a.klasse*4+summe(a.stufen))-(b.klasse*4+summe(b.stufen)));let ok=false;for(const u of l){if(klassig(u)?TAT.umruesten(st,u):TAT.einbauen(st,u,u.stufen.indexOf(Math.min(...u.stufen)))){ok=true;break}}if(!ok)break}return st}
