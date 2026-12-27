/* Hintergrundmusik: ein Stück fürs Gefecht, eines für Planungsbüro und Depot, eines fürs Hauptmenü. Beim Wechsel wird überblendet. */
const STUECK={gefecht:['gefecht.mp3',.5],buero:['buero.mp3',.5],menue:['menue.mp3',.45]},STUFEN=[['Musik an',1],['Musik leise',.4],['Musik aus',0]];
export function neueMusik({knopf,ordner=new URL('./musik/',import.meta.url).href}){
 let stufe=0,jetzt='buero';try{stufe=Math.min(2,Math.max(0,+localStorage.getItem('feldzugMusik')||0))}catch{}
 const L={},holen=n=>L[n]??=(()=>{const a=new Audio();a.loop=true;a.volume=0;a.preload='auto';const o={a,v:0,da:false};fetch(ordner+STUECK[n][0]).then(r=>r.ok?r.blob():Promise.reject()).then(b=>{a.src=URL.createObjectURL(b);o.da=true}).catch(()=>{});return o})();
 let frei=false;const wach=()=>{frei=true};for(const e of['pointerdown','keydown'])addEventListener(e,wach,{capture:true});
 const zeige=()=>{knopf.textContent=STUFEN[stufe][0]};knopf.onclick=()=>{stufe=(stufe+1)%3;try{localStorage.setItem('feldzugMusik',stufe)}catch{}zeige()};zeige();
 document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const n in L)L[n].a.pause()});
 return{L,get jetzt(){return jetzt},bild(dt,szene){jetzt=szene;if(!frei||document.hidden)return;const g=STUFEN[stufe][1];if(g&&STUECK[szene])holen(szene);for(const n in L){const o=L[n],soll=n===szene?STUECK[n][1]*g:0;if(!o.da)continue;if(soll&&o.a.paused){o.a.play().catch(()=>{frei=false})}
   const s=dt/(soll>o.v?2.2:1.6)*.5;o.v+=Math.max(-s,Math.min(s,soll-o.v));o.a.volume=Math.max(0,Math.min(1,o.v));if(!soll&&o.v<.002&&!o.a.paused)o.a.pause()}}}}
