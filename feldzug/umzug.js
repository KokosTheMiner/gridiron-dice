/* Spielstand als Datei sichern und wieder laden, zum Beispiel für ein anderes Gerät. Beide Spiele kommen mit, Kampagne und freies Spiel. */
import {pruefeStand} from './stand.js';
import {paket,paketGut,neuer} from './staende.js';
const SP='feldzugSpieler';
const SPIELE=[['feldzugKampagne','Kampagne'],['feldzug','Freies Spiel']],lies=k=>{try{return localStorage.getItem(k)}catch{return null}},json=t=>{try{return JSON.parse(t)}catch{return null}};
/* Spitze Klammern und Anführungszeichen kommen in echten Spielständen nicht vor, fremder Code schon */
const sauber=o=>{const t=JSON.stringify(o);return!t.includes('<')&&!t.includes('\\"')},gut=(k,o)=>!!o&&sauber(o)&&!!o.kampagne===(k==='feldzugKampagne')&&!!pruefeStand(structuredClone(o));
export function packeAlles(){const daten={};for(const[k]of SPIELE){const s=json(lies(k));if(!gut(k,s))continue;daten[k]=s;const g=json(lies(k+'Gefecht'));if(g&&sauber(g))daten[k+'Gefecht']=g}const s=paket();if(daten.feldzugKampagne&&s&&sauber(s))daten[SP]=s;return Object.keys(daten).length?{spiel:'feldzug',v:1,datum:new Date().toISOString(),daten}:null}
/* gibt die Spiele in der Datei zurück oder null, wenn sie nicht passt */
export function lesePaket(text){const p=json(text);if(p?.spiel!=='feldzug'||p.v!==1||!p.daten)return null;let l;try{l=SPIELE.filter(([k])=>gut(k,p.daten[k]))}catch{return null}if(!l.length)return null;/* ältere Dateien kennen noch keine Namen: ihre Kampagne kommt als eigene dazu */let namen=false;try{namen=sauber(p.daten[SP]??0)&&!!paketGut(p.daten[SP])}catch{}if(!namen)delete p.daten[SP];return{p,l,namen,text:l.map(([k,n])=>k==='feldzugKampagne'?namen?'Ersetzt werden alle deine Kampagnen.':'Die Kampagne kommt als eigener Eintrag „Aus Datei“ dazu.':'Ersetzt wird das freie Spiel.').join(' ')}}
/* ersetzt nur die Spiele, die in der Datei stecken; geht etwas schief, bleibt alles beim Alten */
export function uebernimm({p,l,namen}){if(!namen&&l.some(([k])=>k==='feldzugKampagne')){if(!neuer('Aus Datei',pruefeStand(p.daten.feldzugKampagne),p.daten.feldzugKampagneGefecht&&sauber(p.daten.feldzugKampagneGefecht)?p.daten.feldzugKampagneGefecht:null))return false;l=l.filter(([k])=>k!=='feldzugKampagne')}const keys=l.flatMap(([k])=>k==='feldzugKampagne'?[k,k+'Gefecht',SP]:[k,k+'Gefecht']),alt=keys.map(k=>[k,lies(k)]);const setze=(k,t)=>t===null?localStorage.removeItem(k):localStorage.setItem(k,t);
 try{for(const k of keys){const o=p.daten[k];setze(k,o&&sauber(o)?JSON.stringify(o):null)}return true}catch{try{for(const[k]of alt)localStorage.removeItem(k);for(const[k,t]of alt)setze(k,t)}catch{}return false}}
export function knoepfe(sichern,laden,datei,melde){
 sichern.onclick=()=>{const p=packeAlles();if(!p){melde('Es gibt noch keinen Spielstand zum Sichern.');return}const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));a.href=u;a.download='Feldzug-Spielstand-'+p.datum.slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9e3);melde('Gesichert. Die Datei liegt bei deinen Downloads.')};
 laden.onclick=()=>datei.click();
 datei.onchange=async()=>{const f=datei.files[0];datei.value='';if(!f)return;const x=f.size<9e6?lesePaket(await f.text()):null;if(!x){melde('Diese Datei ist kein Spielstand von Feldzug.');return}
  const d=new Date(x.p.datum),wann=isNaN(d)?'':' vom '+d.toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'});if(!confirm(`Spielstand${wann} laden? ${x.text}`))return;
  if(uebernimm(x))location.reload();else melde('Das Laden hat nicht geklappt. Dein bisheriger Spielstand ist noch da.')}}
