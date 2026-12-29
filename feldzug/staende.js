/* Spielstände der Kampagne: je Name eine eigene Kampagne mit Speicherpunkten vor jedem Einsatz. Kein Bild.
   Die laufende Kampagne liegt weiter unter feldzugKampagne und feldzugKampagneGefecht; hier steht alles andere.
   Eintrag: {id,name,punkte:{Etappe:Stand},ergebnis:{Etappe:Zahlen},anders,vergleich,jetzt}. Etappe = Zahl der geschafften Einsätze.
   anders: ein zweiter Weg {jetzt,punkte,ergebnis}, der beim Zurückgehen aufgehoben wird. jetzt: nur bei Namen, die gerade nicht dran sind. */
import {EINSAETZE} from './einsaetze.js';
import {EINSATZ,TESTLAUF,PROBE} from './ablage.js';
import {pruefeStand,geschafft,zurWahl,sachwert} from './stand.js';
const K='feldzugSpieler',A='feldzugKampagne',G=A+'Gefecht',MAX=8;
/* Probeläufe über die Adresszeile haben keine Speicherpunkte */
export const AN=!(EINSATZ||TESTLAUF||PROBE);
const lies=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},setze=(k,v)=>v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k),klon=o=>structuredClone(o);
export const sauber=n=>String(n??'').replace(/[<>"\\]/g,'').replace(/\s+/g,' ').trim().slice(0,24);
const jetztLesen=()=>{const stand=lies(A);return stand?{stand,gefecht:lies(G)}:null},jetztSetzen=j=>{setze(A,j?.stand);setze(G,j?.gefecht)};
/* Alles oder nichts: Ist der Speicher voll, bleibt es beim Alten */
function sicher(f){const alt=[K,A,G].map(k=>[k,localStorage.getItem(k)]);try{return f()}catch(e){console.warn('Spielstände',e);try{for(const[k]of alt)localStorage.removeItem(k);for(const[k,t]of alt)if(t!==null)localStorage.setItem(k,t)}catch{}return false}}
/* So kam die Truppe an, bevor im Depot etwas ausgegeben wurde */
function ankunft(st){const e=geschafft(st),a=klon(st.ankunft?.etappe===e&&st.ankunft.stand?st.ankunft.stand:st);delete a.ankunft;a.phase='lage';a.zeit=Date.now();return a}
const eintrag=(D,name,st)=>({id:Math.max(0,...D.liste.map(p=>p.id))+1,name:sauber(name)||'Kommandant',punkte:st?{[geschafft(st)]:ankunft(st)}:{},ergebnis:{},anders:null,vergleich:null,jetzt:null});
function lade(){const D=lies(K);if(D?.v===1&&Array.isArray(D.liste)){const P=D.liste.find(p=>p.id===D.aktiv);if(P||!lies(A))return[D,P||null]}
 /* Kampagne aus der Zeit vor den Namen */
 const N=D?.v===1&&Array.isArray(D.liste)?D:{v:1,aktiv:0,liste:[]},st=pruefeStand(lies(A));if(!st?.kampagne)return[N,null];const P=eintrag(N,'',st);N.liste.push(P);N.aktiv=P.id;sicher(()=>setze(K,N));return[N,P]}
const mit=f=>AN&&sicher(()=>{const[D,P]=lade();const r=f(D,P);if(r===false)return false;setze(K,D);return r??true});
export const einsatzName=st=>st.nr>8?'Alle 8 Einsätze geschafft':'Einsatz '+zurWahl(st).map(n=>n+': '+EINSAETZE[n-1].name).join(' oder ');
const laeuft=j=>j?.stand?.phase==='gefecht'&&j.gefecht?.nr===j.stand.nr?j.gefecht:null;
export const wo=j=>{const g=laeuft(j),st=j.stand;return g?`Einsatz ${g.nr}: ${EINSAETZE[g.nr-1].name}, `+(g.dran==='aufstellung'?'Aufstellung':'Runde '+g.S.runde):st.nr>8?einsatzName(st):'Vor '+einsatzName(st)};
/* wie weit ein Weg ist */
const weit=j=>j?.stand?geschafft(j.stand)*1000+(laeuft(j)?1+(j.gefecht.S?.runde||0):0):-1,behalte=P=>!P.anders||weit(P.anders.jetzt)<=weit(jetztLesen());
const bis=(o,n)=>Object.fromEntries(Object.entries(o).filter(([k])=>+k<=n));
export function name(){return AN?lade()[1]?.name||'':''}
export function liste(){if(!AN)return[];const[D,P]=lade();return D.liste.map(p=>({...p,aktiv:p===P,jetzt:p===P?jetztLesen():p.jetzt})).filter(p=>p.jetzt).sort((a,b)=>b.aktiv-a.aktiv)}
export const voll=()=>AN&&lade()[0].liste.length>=MAX;
/* neue Kampagne; die bisherige bleibt unter ihrem Namen liegen */
export const neuer=(n,st,gefecht=null)=>mit((D,P)=>{if(D.liste.length>=MAX)return false;if(P)P.jetzt=jetztLesen();const N=eintrag(D,n,st);D.liste.push(N);D.aktiv=N.id;jetztSetzen({stand:st,gefecht})});
export const aktiviere=id=>mit((D,P)=>{const N=D.liste.find(p=>p.id===id);if(!N||N===P)return!!N;if(P)P.jetzt=jetztLesen();const j=N.jetzt;N.jetzt=null;D.aktiv=id;jetztSetzen(j)});
export const benenne=(id,n)=>mit(D=>{const p=D.liste.find(p=>p.id===id),s=sauber(n);if(!p||!s)return false;p.name=s});
export const loesche=id=>mit((D,P)=>{if(P?.id===id)return false;D.liste=D.liste.filter(p=>p.id!==id)});
/* Der jetzige Weg wird zum anderen Weg, es geht mit st weiter. Ist der schon aufgehobene Weg weiter, bleibt der. */
function abzweig(P,st,immer){if(immer||behalte(P))P.anders={jetzt:jetztLesen(),punkte:P.punkte,ergebnis:P.ergebnis};const e=geschafft(st);P.punkte=bis(P.punkte,e);P.ergebnis=bis(P.ergebnis,e-1);P.vergleich=null;jetztSetzen({stand:st,gefecht:null})}
export const bleibt=()=>{if(!AN)return false;const P=lade()[1];return!!P&&behalte(P)};
export const zurueck=e=>mit((D,P)=>{if(!P?.punkte[e])return false;abzweig(P,klon(P.punkte[e]))});
export const neuBeginnen=st=>mit((D,P)=>{if(!P)return false;abzweig(P,st,true);P.punkte={0:ankunft(st)}});
/* noch einmal nach einem Sieg: der Sieg bleibt als anderer Weg */
export const nochmal=st=>mit((D,P)=>{if(!P)return false;const j=jetztLesen()?.stand;if(j&&geschafft(j)>geschafft(st))abzweig(P,st);else P.vergleich=null});
function tausche(P){const a=P.anders;P.anders={jetzt:jetztLesen(),punkte:P.punkte,ergebnis:P.ergebnis};P.punkte=a.punkte;P.ergebnis=a.ergebnis;P.vergleich=null;jetztSetzen(a.jetzt)}
export const andererWeg=()=>mit((D,P)=>{if(!P?.anders)return false;tausche(P)});
/* an der Lagekarte: fehlt der Speicherpunkt noch, wird er angelegt */
export function punkt(st){if(!AN||!st?.kampagne)return;const P=lade()[1];if(P&&!P.punkte[geschafft(st)])mit((D,P)=>{P.punkte[geschafft(st)]=ankunft(st)})}
export const truppenwert=st=>st.trupp.reduce((s,u)=>s+sachwert(u),0);
/* Einsatz gewonnen: Zahlen merken und den nächsten Speicherpunkt setzen. War der Einsatz im anderen Weg schon geschafft, folgt der Vergleich. */
export const sieg=(vor,nach,S)=>mit((D,P)=>{if(!P)return false;const e=geschafft(vor);P.ergebnis=bis(P.ergebnis,e-1);P.punkte=bis(P.punkte,e);
 P.ergebnis[e]={nr:vor.nr,runden:S.letzte,verluste:S.verluste,siege:S.siege,gefangen:(S.gefangen||[]).length,tot:S.generalTot.length,bonus:!!S.bonus.ok,geld:nach.geld-vor.geld,prestige:nach.prestige-vor.prestige,dannGeld:nach.geld,dannPrestige:nach.prestige,einheiten:nach.trupp.length,wert:truppenwert(nach),generaele:nach.generaele.length};
 P.punkte[geschafft(nach)]=ankunft(nach);P.vergleich=P.anders?.ergebnis?.[e]?e:null});
export function vergleich(){if(!AN)return null;const P=lade()[1];if(P?.vergleich==null)return null;const alt=P.anders?.ergebnis?.[P.vergleich],neu=P.ergebnis[P.vergleich];return alt&&neu?{alt,neu,altWo:wo(P.anders.jetzt),neuWo:wo(jetztLesen())}:null}
export const entscheide=neu=>mit((D,P)=>{if(neu)P.vergleich=null;else tausche(P)});
/* ---- für die Kopie als Datei ---- */
const standGut=st=>!!pruefeStand(klon(st??null))?.kampagne,wegGut=w=>!!w&&standGut(w.jetzt?.stand);
export function paketGut(D){if(D?.v!==1||!Array.isArray(D.liste)||!D.liste.length||D.liste.length>MAX||!D.liste.some(p=>p?.id===D.aktiv))return null;
 for(const p of D.liste){if(!Number.isInteger(p?.id)||typeof p.name!=='string')return null;p.name=sauber(p.name)||'Kommandant';if(p.id===D.aktiv)p.jetzt=null;else if(!standGut(p.jetzt?.stand))return null;for(const w of[p,p.anders])if(w){w.ergebnis=w.ergebnis&&typeof w.ergebnis==='object'?w.ergebnis:{};for(const r of Object.values(w.ergebnis))for(const k in r)if(k!=='bonus')r[k]=Number(r[k])||0;w.punkte=Object.fromEntries(Object.entries(w.punkte||{}).filter(([k,s])=>/^\d$/.test(k)&&standGut(s)))}if(p.anders&&!wegGut(p.anders))p.anders=null;p.vergleich=null}return D}
export const paket=()=>{if(!AN)return null;lade();return lies(K)};
