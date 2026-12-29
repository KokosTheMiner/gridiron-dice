/* Laufendes Gefecht speichern und wiederherstellen. Kein Bild.
   Gespeichert wird vor und nach jeder Handlung. Auch der Würfel liegt im Spielstand: Neu laden ändert kein Ergebnis. */
import {richtig} from "./generaele.js";
import {S,SPUR,wuerfelStand,nummerStand} from './regeln.js';
import {BRUECKEN,ORTE} from './karte.js';
const FEST=BRUECKEN.length,NICHT=['einheiten','orte','minen','ziel','wetterNoch','wetterWechsel'],nr=u=>u?u.id:null;
export function packe(mehr){const s={};for(const k in S)if(!NICHT.includes(k)&&typeof S[k]!=='function')s[k]=S[k];
 return{v:1,...mehr,wuerfel:wuerfelStand(),nummer:nummerStand(),S:s,orte:S.orte.map(o=>o.besitzer),einheiten:S.einheiten,minen:S.minen.map(m=>({x:m.x,z:m.z,seite:m.seite,bekannt:m.bekannt,von:nr(m.von)})),spur:['ich','feind'].map(s=>[...SPUR[s]].map(([e,p])=>[e.id,p])),bruecken:BRUECKEN.slice(FEST)}}
/* Spieldaten zurückholen; Brücken baut das Spiel selbst, weil sie auch zu sehen sind */
export function stelleDatenHer(g){Object.assign(S,g.S);S.orte.forEach((o,i)=>o.besitzer=g.orte[i]??null);S.einheiten.push(...g.einheiten);S.einheiten.forEach(u=>richtig(u.general));const von=id=>S.einheiten.find(u=>u.id===id)||null;S.minen.push(...g.minen.map(m=>({...m,von:von(m.von)})));nummerStand(g.nummer);wuerfelStand(g.wuerfel)}
export function stelleSpurHer(g){['ich','feind'].forEach((s,i)=>{SPUR[s].clear();for(const[id,p]of g.spur[i]){const e=S.einheiten.find(u=>u.id===id);if(e)SPUR[s].set(e,p)}})}
export const brauchbar=(g,nr,karte)=>g?.v===1&&g.nr===nr&&g.karte===karte&&Array.isArray(g.einheiten)&&g.einheiten.length>0&&g.orte?.length===ORTE.length/* S.orte ist vor dem ersten Gefecht noch leer */;
