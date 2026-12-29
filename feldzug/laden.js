/* Laden in Stufen: 0 Soldaten, 1 Fahrzeuge, 0.5 und 1.2 Fotos der Depot-Orte (Halle zuerst), 2 Gebäude, 3 feine Soldaten fürs Depot (geht der Spieler vorher hinein, vorgezogen auf 1.5). Eine höhere Stufe beginnt erst, wenn die niedrigeren da sind.
   modelle/liste.json (werkzeug/liste.sh) nennt je Datei Größe und Prüfsumme. Was einmal geladen ist, bleibt im Browser, bis sich die Prüfsumme ändert. */
/* am eigenen PC wird nichts aufgehoben, außer beim Prüfen der installierten Fassung (?app) */
const HIER=['localhost','127.0.0.1'].includes(location.hostname)&&!/[?&]app\b/.test(location.search),SPEICHER='feldzug-modelle',GEDULD=30000;
const liste=fetch('modelle/liste.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
const kiste=HIER?Promise.resolve(null):(async()=>{try{return await caches.open(SPEICHER)}catch{return null}})();
const alle=[],reihe=[];let laufend=0,frei=false;
/* eine Datei als ArrayBuffer */
export function datei(pfad,stufe){const d={pfad,stufe,da:0,ganz:1e6,fertig:false,ausgepackt:false};alle.push(d);return new Promise((gut,schlecht)=>{reihe.push({d,gut,schlecht});weiter()})}
/* noch nicht begonnene Dateien früher holen */
export function vorziehen(test,stufe){for(const a of reihe)if(a.d.stufe>stufe&&test(a.d.pfad))a.d.stufe=stufe;weiter()}
export function losladen(){frei=true;weiter()}
/* Der Paradefilm hat Vorrang: Hat er zu wenig Vorrat, beginnt keine neue Datei. Höchstens 8 Sekunden am Stück, damit das Laden nie hängen bleibt */
let knappSeit=0,spaeter=0;function filmKnapp(){const v=document.getElementById('paradefilm');if(!v||v.hidden||v.error||v.src.startsWith('blob:')||document.hidden){knappSeit=0;return false}
 const b=v.buffered,t=v.currentTime;let bis=t;for(let i=0;i<b.length;i++)if(b.start(i)<=t+.1&&b.end(i)>bis)bis=b.end(i);if(bis-t>7||v.duration-bis<.5){knappSeit=0;return false}knappSeit||=performance.now();if(performance.now()-knappSeit>8000){knappSeit=0;return false}return true}
function weiter(){if(!frei)return;if(reihe.length&&filmKnapp()){spaeter||=setTimeout(()=>{spaeter=0;weiter()},150);return}reihe.sort((a,b)=>a.d.stufe-b.d.stufe);while(reihe.length&&laufend<4){const s=reihe[0].d.stufe;if(s>1&&alle.some(d=>d.stufe<s&&!d.fertig))return;const a=reihe.shift();laufend++;hol(a.d).then(a.gut,a.schlecht).finally(()=>{a.d.fertig=true;a.d.ganz=a.d.da||0;laufend--;weiter()})}}
async function hol(d){const l=await liste,/* leichte Grafik: dieselben Modelle verkleinert, siehe werkzeug/leicht.html */pfad=window.grafik==='leicht'&&l['leicht/'+d.pfad]?'leicht/'+d.pfad:d.pfad,[ganz,summe]=l[pfad]||[];if(ganz)d.ganz=ganz;const url='modelle/'+pfad+'?v='+(summe||0),k=summe&&await kiste;
 if(k)try{const r=await k.match(url);if(r){const b=await r.arrayBuffer();d.da=b.byteLength;return b}}catch{}
 /* kommt länger nichts mehr an, wird neu begonnen */
 for(let versuch=0;;versuch++){const ab=new AbortController();let uhr;const wach=()=>{clearTimeout(uhr);uhr=setTimeout(()=>ab.abort(),GEDULD)};try{wach();d.da=0;const r=await fetch(url,{signal:ab.signal});if(!r.ok)throw Object.assign(new Error(d.pfad+' '+r.status),{ende:r.status===404});
   const teile=[],l=r.body.getReader();for(;;){const{done,value}=await l.read();if(done)break;wach();teile.push(value);d.da+=value.length}clearTimeout(uhr);const b=await new Blob(teile).arrayBuffer();/* passt die Größe nicht zur Liste, wird benutzt, aber nicht aufgehoben */if(k&&b.byteLength===ganz)k.put(url,new Response(b)).catch(()=>{});return b}catch(f){clearTimeout(uhr);if(f.ende||versuch>1)throw f}}}
export const ausgepackt=pfad=>{for(const d of alle)if(d.pfad===pfad)d.ausgepackt=true};
/* Anteil 0 bis 1 aller Dateien bis zu dieser Stufe, geladen und ausgepackt */
export function anteil(stufe){let da=0,ganz=0,aus=0,n=0;for(const d of alle)if(d.stufe<=stufe){n++;da+=Math.min(d.da,d.ganz);ganz+=d.ganz;if(d.ausgepackt)aus++}return n?.85*(ganz?da/ganz:1)+.15*aus/n:0}
/* alte Fassungen wegwerfen */
export async function aufraeumen(){const k=await kiste,l=await liste;if(!k||!Object.keys(l).length)return;const gilt=new Set(Object.entries(l).map(([p,[,s]])=>new URL('modelle/'+p+'?v='+s,document.baseURI).href));for(const r of await k.keys())if(!gilt.has(r.url))await k.delete(r)}
/* lange Rechnungen in kleine Stücke teilen: gibt nach etwa 10 ms den Bildschirm frei */
let zuletzt=0;const kanal=new MessageChannel(),wartend=[];kanal.port1.onmessage=()=>wartend.shift()();
export const pause=(ms=10)=>performance.now()-zuletzt<ms?null:new Promise(f=>{wartend.push(()=>{zuletzt=performance.now();f()});kanal.port2.postMessage(0)});
/* Auspacken nacheinander, dazwischen Luft holen */
let kette=Promise.resolve();export const nacheinander=f=>{const p=kette.then(async()=>{await new Promise(r=>setTimeout(r));return f()});kette=p.catch(()=>{});return p};
/* den Film aufheben, wenn alles andere da ist: beim nächsten Start läuft er ohne Leitung (index.html holt ihn) */
export async function filmAufheben(){if(HIER||window.istApp)return;const v=document.getElementById('paradefilm'),k=await caches.open('feldzug-film'),url=new URL(v.dataset.film,document.baseURI).href;if(await k.match(url))return;
 /* hat der Browser schon einen Teil, kann er 206 melden, obwohl alles da ist: es zählt die Größe */
 let b=null;for(const cache of['default','reload']){const r=await fetch(url,{priority:'low',cache}),ganz=+(r.headers.get('content-range')?.split('/')[1]||r.headers.get('content-length'));if(!r.ok)return;const c=await r.blob();if(c.size>1e6&&c.size===ganz){b=c;break}}if(!b)return;
 for(const a of await k.keys())await k.delete(a);await k.put(url,new Response(b,{headers:{'Content-Type':'video/mp4'}}))}
