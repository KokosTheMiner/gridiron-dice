/* Hauptmenü: die Parade als Film, damit sie sofort und ohne Ruckeln läuft. Aufgenommen aus parade.js mit feldzug-rohfilme/paradefilm.js (nicht im Spiel geladen).
   Der Film zeigt 960 x 588 Punkte des Paradeplatzes; das Fenster schneidet links und oben ab (object-fit in index.html). */
import {ANSAGEN} from './paradetexte.js';
export function neuerParadefilm(){const v=document.getElementById('paradefilm'),t=document.getElementById('mParade'),P={offen:false,auf,zu,bild};let schild='',uhr=0;
 /* erst mit etwas Vorrat starten, höchstens 5 Sekunden warten; läuft er doch einmal leer, sammelt er wieder */
 const vorrat=()=>{const b=v.buffered,t=v.currentTime;for(let i=0;i<b.length;i++)if(b.start(i)<=t+.1&&b.end(i)>t)return b.end(i)>=v.duration-.3?99:b.end(i)-t;return 0};
 const los=()=>{clearInterval(uhr);const ab=performance.now();uhr=setInterval(()=>{if(!P.offen||document.hidden){clearInterval(uhr);return}if(vorrat()>3||performance.now()-ab>5000){clearInterval(uhr);v.play().catch(()=>{})}},60)};
 v.addEventListener('waiting',()=>{if(P.offen&&!v.paused&&!v.seeking&&vorrat()<.5){v.pause();los()}});
 function auf(){P.offen=true;document.body.classList.add('immenue');v.hidden=false;if(!v.getAttribute('src')){v.src=v.dataset.film;v.load()}los()}
 function zu(){if(!P.offen)return;P.offen=false;v.pause();v.hidden=true;document.body.classList.remove('immenue')}
 function bild(){const z=v.currentTime;let n='';for(const[ab,name]of ANSAGEN)if(z>=ab)n=name;if(n!==schild)t.textContent=schild=n}
 document.addEventListener('visibilitychange',()=>{if(P.offen)document.hidden?v.pause():los()});return P}
