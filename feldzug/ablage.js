/* Was wo gespeichert ist und welche Karte geladen wird. Eine andere Karte heißt: Seite neu laden. */
import {EINSAETZE,FERTIG} from './einsaetze.js';
const Q=new URLSearchParams(location.search),zahl=(k,max)=>Math.min(max,Math.max(0,parseInt(Q.get(k))||0));
export const TESTLAUF=Q.has('test'),PROBE=zahl('schlacht',12),EINSATZ=zahl('einsatz',FERTIG);
const lies=k=>{try{return localStorage.getItem(k)}catch{return null}};export const merke=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
export const MODUS=EINSATZ?'kampagne':PROBE||TESTLAUF?'frei':lies('feldzugModus')==='kampagne'?'kampagne':'frei';
export const ort=m=>EINSATZ?(TESTLAUF?'feldzugTestEinsatz':'feldzugEinsatz'+EINSATZ):TESTLAUF?'feldzugTest':PROBE?'feldzugSchlacht':m==='kampagne'?'feldzugKampagne':'feldzug';
export const roh=m=>{try{return JSON.parse(lies(ort(m)))}catch{return null}};
export const karteFuer=(m,nr)=>m==='kampagne'?EINSAETZE[nr-1]?.karte||'flusstal':'flusstal';
export const KARTE=karteFuer(MODUS,roh(MODUS)?.nr||EINSATZ||1);
/* nach dem Kartenwechsel ohne Hauptmenü gleich weiterspielen */
export const GLEICH=(()=>{try{const j=sessionStorage.getItem('feldzugGleich');sessionStorage.removeItem('feldzugGleich');return!!j}catch{return false}})();
export function kartenwechsel(){try{sessionStorage.setItem('feldzugGleich','1')}catch{}location.reload()}
