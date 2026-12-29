/* Hauptmenü: die Parade als Film, damit sie sofort und ohne Ruckeln läuft. Aufgenommen aus parade.js mit feldzug-rohfilme/paradefilm.js (nicht im Spiel geladen).
   Der Film zeigt 960 x 588 Punkte des Paradeplatzes; das Fenster schneidet links und oben ab (object-fit in index.html). */
import {ANSAGEN} from './paradetexte.js';
export function neuerParadefilm(){const v=document.getElementById('paradefilm'),t=document.getElementById('mParade'),P={offen:false,auf,zu,bild};let schild='';
 const los=()=>{if(P.offen&&!document.hidden)v.play().catch(()=>{})};
 function auf(){P.offen=true;document.body.classList.add('immenue');v.hidden=false;if(!v.getAttribute('src')){v.src=v.dataset.film;v.load()}los()}
 function zu(){if(!P.offen)return;P.offen=false;v.pause();v.hidden=true;document.body.classList.remove('immenue')}
 function bild(){const z=v.currentTime;let n='';for(const[ab,name]of ANSAGEN)if(z>=ab)n=name;if(n!==schild)t.textContent=schild=n}
 document.addEventListener('visibilitychange',()=>{if(P.offen)document.hidden?v.pause():los()});return P}
