/* Kleines Tutorial zu Beginn von Einsatz 1: ein Fenster nach dem anderen, jedes wird bestätigt. Die Karte bleibt dabei bedienbar, damit man alles gleich ausprobieren kann. */
const maus=t=>`<svg class="maus" viewBox="0 0 48 64" aria-hidden="true"><path class="taste${t==='links'?' an':''}" d="M23 3v24H5v-6A18 18 0 0 1 23 3z"/><path class="taste${t==='rechts'?' an':''}" d="M25 3v24h18v-6A18 18 0 0 0 25 3z"/><path class="taste" d="M5 29h38v14a19 18 0 0 1-38 0z"/><rect class="rad${t==='rad'?' an':''}" x="20" y="10" width="8" height="14" rx="4"/></svg>`;
const zeile=(t,s)=>`<div class="griff">${maus(t)}<p>${s}</p></div>`;
/* bei: das erklärte Element der Seite, wird golden umrandet. einheit: dafür wird eine eigene Einheit ausgewählt */
const SCHRITTE=[
 {titel:'Willkommen an der Front!',text:'<p>Du führst die <b>roten</b> Einheiten, der Gegner ist <b>blau</b>. Ich zeige dir kurz die Maus und die Anzeigen.</p><p>Die Karte bleibt dabei frei. Du kannst also alles gleich ausprobieren.</p>'},
 {titel:'Die Karte bewegen',text:zeile('links','<b>Linke Taste halten und ziehen:</b> Karte verschieben')+zeile('rechts','<b>Rechte Taste halten und ziehen:</b> Blick drehen')+zeile('rad','<b>Mausrad:</b> näher heran oder weiter weg')},
 {titel:'Einheiten auswählen',einheit:true,text:zeile('links','<b>Klick auf eine rote Einheit:</b> auswählen')+zeile('rechts','<b>Kurzer Klick rechts</b> oder Taste Esc: wieder abwählen')+'<p>Eine habe ich dir schon ausgewählt. Die Zahl über ihr ist ihre Stärke, 10 ist das Höchste.</p>'},
 {titel:'Fahren und schießen',einheit:true,text:'<p><b>Fahren:</b> Die helle Fläche zeigt, wie weit deine Einheit kommt. Klicke hinein, und sie fährt los.</p><p><b>Schießen:</b> Der rote Ring zeigt die Schussweite. Gegner darin bekommen einen roten Kreis. Klicke sie an, dann wird geschossen.</p><p>Nach dem Schuss kann sie noch die halbe Strecke fahren.</p>'},
 {titel:'Befehle',einheit:true,bei:'#menue',text:'<p><b>Halte die Maus auf deine ausgewählte Einheit</b>, dann erscheinen daneben ihre Befehle. Graue gehen gerade nicht, darunter steht der Grund.</p><p>Am wichtigsten ist <b>Eingraben</b> (Taste E): Das schützt vor Treffern. Panzer können das nicht.</p>'},
 {titel:'Die Einheit im Überblick',einheit:true,bei:'#karte',text:'<p>Hier stehen die Werte der ausgewählten Einheit, und was sie in diesem Zug noch tun kann.</p><p>Ist nichts ausgewählt, liest du hier dein Ziel und das Zusatzziel.</p>'},
 {titel:'Die Runde',bei:'#runde',text:'<p>In jeder Runde bist zuerst du am Zug, danach der Gegner.</p><p>Für einen Sieg bekommst du <b>Geld</b> und <b>Prestige</b>. Im Depot kaufst du damit ein und beförderst deine Leute.</p>'},
 {titel:'Die Orte',bei:'#orte',text:'<p><b>Rot</b> gehört dir, <b>Blau</b> dem Gegner, Grau niemandem.</p><p>Ein Ort gehört dem, der allein in seinem Kreis steht.</p>'},
 {titel:'Dein Ziel',bei:'#halten',text:'<p>Hier steht immer, was du für den Sieg schaffen musst.</p>'},
 {titel:'Das Wetter',bei:'#wetter',text:'<p>Es ändert sich im Lauf des Gefechts. Halte die Maus darauf, dann siehst du, was es bewirkt und was danach kommt.</p>'},
 {titel:'Die Übersichtskarte',bei:'#mini',text:'<p><b>Klicke hinein</b>, und die Kamera springt dorthin.</p><p>Gegner siehst du nur, wenn eine deiner Einheiten sie entdeckt. Es kann also mehr da sein, als du siehst.</p>'},
 {titel:'Nächste Einheit',bei:'#naechste',text:'<p>Springt zur nächsten Einheit, die noch etwas tun kann. Schneller geht es mit der <b>Leertaste</b>.</p>'},
 {titel:'Zug beenden',bei:'#ende',text:'<p>Klicke hier, wenn alle Einheiten fertig sind. Dann ist der Gegner dran.</p><p>Mehr Tipps findest du oben unter <b>„Hilfe“</b>. Dort kannst du auch dieses Tutorial noch einmal starten.</p><p>Viel Erfolg!</p>'}];
export function neuesTutorial({waehle,befehle,platz,fertig}){
 const f=document.createElement('section'),rahmen=document.createElement('div');f.id='tutorial';f.hidden=true;f.setAttribute('role','dialog');f.setAttribute('aria-labelledby','tTitel');rahmen.id='tRahmen';rahmen.hidden=true;document.body.append(rahmen,f);
 let nr=0,offen=false,uhr=0,seit=0,ecke=0;
 /* gemeinsamer Umriss aller sichtbaren Elemente */
 const umriss=s=>{if(!s.bei)return null;const r=[...document.querySelectorAll(s.bei)].flatMap(e=>e.id==='menue'?[...e.querySelectorAll('button')]:[e]).map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);return r.length?{l:Math.min(...r.map(q=>q.left)),t:Math.min(...r.map(q=>q.top)),r:Math.max(...r.map(q=>q.right)),b:Math.max(...r.map(q=>q.bottom))}:null};
 const da=s=>!s.bei||s.einheit||!!umriss(s);
 function lege(){if(!offen)return;const s=SCHRITTE[nr],u=umriss(s),W=innerWidth,H=innerHeight,b=f.offsetWidth,h=f.offsetHeight,oben=(document.querySelector('header')?.getBoundingClientRect().bottom||0)+14,klemm=(v,a,z)=>Math.max(a,Math.min(z,v));
  rahmen.hidden=!u||s.bei==='#menue';if(!rahmen.hidden)Object.assign(rahmen.style,{left:u.l-6+'px',top:u.t-6+'px',width:u.r-u.l+12+'px',height:u.b-u.t+12+'px'});
  let x=W-b-16,y=oben;if(s.einheit&&s.bei!=='#karte'){/* erste freie Ecke, die Einheit und ihre Befehle bleiben sichtbar; danach bleibt das Fenster ruhig stehen */const p=platz(),weg=[u,p&&{l:p.x-75,r:p.x+75,t:p.y-75,b:p.y+60}].filter(Boolean),E=[[W-b-16,oben],[12,oben],[W-b-16,H-h-12],[12,H-h-12]];if(performance.now()-seit<900){ecke=E.findIndex(([x,y])=>weg.every(q=>x>q.r+8||x+b<q.l-8||y>q.b+8||y+h<q.t-8));if(ecke<0)ecke=0}[x,y]=E[ecke]}else if(u){x=klemm((u.l+u.r)/2-b/2,12,W-b-12);y=u.b+18+h<H?Math.max(u.b+18,oben):u.t-18-h}
  f.style.left=x+'px';f.style.top=klemm(y,8,Math.max(8,H-h-8))+'px'}
 function zeige(richtung=1){while(SCHRITTE[nr]&&!da(SCHRITTE[nr]))nr+=richtung;if(!SCHRITTE[nr]){ende();return}const s=SCHRITTE[nr],letzter=nr===SCHRITTE.length-1;seit=performance.now();if(s.einheit)waehle();befehle(s.bei==='#menue');
  f.innerHTML=`<small>Tutorial, ${nr+1} von ${SCHRITTE.length}</small><h2 id="tTitel">${s.titel}</h2>${s.text}<div class="knoepfe"><button class="stark" data-t="weiter">${letzter?'Los geht’s':'Verstanden'}</button>${nr?'<button data-t="zurueck">Zurück</button>':''}${letzter?'':'<button class="aus" data-t="ende">Überspringen</button>'}</div>`;f.hidden=false;lege();f.querySelector('.stark').focus({preventScroll:true})}
 function ende(){zu();nr=0;fertig?.()}
 function zu(){offen=false;befehle(false);f.hidden=rahmen.hidden=true;clearInterval(uhr)}
 /* geht dort weiter, wo man aufgehört hat; vonVorn beginnt neu */
 function auf(vonVorn){if(vonVorn)nr=0;offen=true;zeige();clearInterval(uhr);if(offen)uhr=setInterval(lege,120)}
 f.addEventListener('click',e=>{const t=e.target.closest('[data-t]')?.dataset.t;if(t==='weiter'){nr++;zeige()}else if(t==='zurueck'){nr=Math.max(0,nr-1);zeige(-1)}else if(t==='ende')ende()});
 return{auf,zu,get offen(){return offen},get nr(){return nr}}}
