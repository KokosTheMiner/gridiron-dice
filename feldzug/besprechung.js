/* Einsatzbesprechung und Einsatzkarte: Luftbild der echten Karte, darüber vermutete Stellungen, Wege und Vorschläge. Im Gefecht dieselbe Karte mit eigenen und entdeckten Einheiten. */
import {EINSAETZE} from './einsaetze.js';
import {zielText,bonusText,LOHNTEXT} from './stand.js';
import {luft} from './regeln.js';
const HX=125,HZ=80,BILD={flusstal:'flusstal',flugfeld:'flugfeld',flugfeld2:'flugfeld',waldgebirge:'waldgebirge',waldgebirge2:'waldgebirge2',stadt:'stadt',stadt2:'stadt2'};
/* Planquadrate: A bis D von Norden, 1 bis 5 von Westen */
export const quadrat=(x,z)=>'ABCD'[Math.min(3,Math.max(0,Math.floor((z+HZ)/40)))]+Math.min(5,Math.max(1,Math.floor((x+HX)/50)+1));
/* Je Einsatz: orte und kreise in Kartenmetern. Kreise liegen absichtlich nicht genau auf der Einheit. In den Texten heißt [flak|Flak], dass die Stelle auf der Karte aufleuchtet; das Planquadrat kommt von selbst dazu. */
export const PLAENE={5:{
 film:{datei:'konvoi',funk:['Hier Agent Mühlbach. Die Kolonne ist beladen und abfahrbereit.','Generalin Grimm ist persönlich hier, sie begleitet den Ausbruch.','Es zieht Regen auf. Beeilt euch!']},
 orte:[['Mühlbach',-27,3],['Flugfeld',58,4],['Hochried',12,-43]],
 kreise:{
  hochried:{x:15,z:-37,r:16,name:'Sperre Hochried',k:['infanterie','panzerjaeger'],label:[13,-19]},
  flak:{x:-13,z:-40,r:9,name:'Flak',k:['flak'],label:[-1,-13]},
  artillerie:{x:-41,z:-29,r:13,name:'Artillerie',k:['artillerie'],label:[0,-16]},
  muehlbach:{x:-19,z:4,r:15,name:'Angriffsspitze Mühlbach',k:['panzer','infanterie'],label:[1,20]},
  grimm:{x:-39,z:-3,r:8,name:'★ Generalin Grimm',k:['general'],label:[-23,-3]},
  platz:{x:-105,z:-24,r:18,name:'Feindlicher Jet',k:['jet'],label:[4,23]}},
 eigene:{x:58,z:4,r:19,name:'Unser Flugfeld',label:[4,-20]},
 front:[[56,-40],[47,-31],[36,-21],[31,-6],[31,10],[31,27],[36,38]],
 konvoi:{weg:[[-98,9],[-62,3],[-50,-9],[-39,-22],[-24,-31],[-8,-39],[8,-41],[24,-41],[40,-39],[56,-35],[72,-33],[88,-25],[101,-14],[104,2],[101,18],[122,20]],zeit:[[-71,5,'Runde 3'],[1,-41,'um Runde 5'],[79,-30,'ab Runde 7']]},
 pfeile:[{feind:true,p:[[-4,1],[10,16],[25,22],[42,18]],b:5},{p:[[84,8],[86,-10],[74,-24],[56,-31]],b:5,nr:1},{p:[[74,34],[60,37],[46,33],[35,24]],b:5,nr:2},{p:[[41,-14],[26,-14],[8,-22],[-4,-34]],b:2.6,nr:3}],
 text:[
  ['Lage','Agenten in Mühlbach melden fünf beladene Lastwagen am Westrand des Ortes. Der Gegner braucht den Nachschub dringend, seit [eigene|unser Flugfeld] in seinem Rücken liegt. Vermutlich fährt die Kolonne in Runde 3 los und nimmt den Nordweg über Hochried.'],
  ['Auftrag','Haltet mindestens drei der fünf Lastwagen auf, bevor sie die Karte im Osten verlassen. Kommt keiner durch, gehört uns die ganze Ladung.'],
  ['Aufklärung','<ul><li>Bei [hochried|Hochried] hat sich nach den Luftbildern eine Sperre aus Infanterie und Panzerjägern eingegraben. Sie dürfte dort bleiben.</li><li>Westlich davon wird eine [flak|Flakstellung] vermutet, dahinter am Waldrand [artillerie|Artillerie].</li><li>In [muehlbach|Mühlbach] sammeln sich Panzer und Infanterie. Rechnet ab Runde 3 mit einem Gegenstoß entlang der Straße.</li><li>Funker haben die Stimme von [grimm|Generalin Grimm] erkannt. Sie führt einen der Panzer und schlägt hart zurück, wenn man auf sie schießt.</li><li>Auf dem [platz|Flugplatz im Westen] steht wahrscheinlich ein Luftkampfjet.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Panzerjäger und Panzer sperren den Nordweg östlich von Hochried. Dort muss die Kolonne vorbei. Den Ort selbst braucht ihr dafür nicht zu stürmen.</li><li>Der Rest hält die Straße vor dem Flugfeld. Grabt euch ein und lasst Grimm kommen.</li><li>Wer Erdkampfjets oder Bomber mitnimmt, schaltet zuerst den Jet und die Flak aus, die Flak am besten mit Artillerie und einem Aufklärer. Danach gehört der Himmel uns.</li></ol>'],
  ['Wetter','Bis Runde 6 trocken, danach etwa drei Runden Regen. Auf den Feldwegen kommen Räder dann kaum voran, die Lastwagen des Gegners genauso wie unsere.']]}};
const f1=n=>(+n).toFixed(1),esc=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
/* weiche Linie durch Punkte, als dichte Punktfolge */
function kurve(p,n=14){const o=[];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;for(let k=0;k<n;k++){const t=k/n;o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}o.push(p[p.length-1]);return o}
const weg=p=>'M'+p.map(q=>q.map(f1).join(' ')).join('L');
/* Taktikpfeil: hinten schmal und blass, vorne breit mit Spitze */
function pfeil({p,b,feind,nr},i){const l=kurve(p),laenge=[0];for(let k=1;k<l.length;k++)laenge.push(laenge[k-1]+Math.hypot(l[k][0]-l[k-1][0],l[k][1]-l[k-1][1]));const ganz=laenge.at(-1),kopf=b*1.7,li=[],re=[];let w=0,hals=null;
 for(let k=0;k<l.length;k++){const a=l[Math.max(0,k-1)],c=l[Math.min(l.length-1,k+1)];w=Math.atan2(c[1]-a[1],c[0]-a[0]);if(laenge[k]>ganz-kopf)break;const h=b*(.16+.34*laenge[k]/(ganz-kopf));hals=[l[k][0],l[k][1]];li.push([l[k][0]-Math.sin(w)*h,l[k][1]+Math.cos(w)*h]);re.unshift([l[k][0]+Math.sin(w)*h,l[k][1]-Math.cos(w)*h])}
 const z=l.at(-1),v=Math.atan2(z[1]-hals[1],z[0]-hals[0]),e=s=>[hals[0]-Math.sin(v)*s*b,hals[1]+Math.cos(v)*s*b],F=feind?'#2f74e0':'#d92a1c',R=feind?'#a9ccff':'#ff9c86';
 return`<linearGradient id="pg${i}" gradientUnits="userSpaceOnUse" x1="${f1(p[0][0])}" y1="${f1(p[0][1])}" x2="${f1(z[0])}" y2="${f1(z[1])}"><stop offset="0" stop-color="${F}" stop-opacity=".25"/><stop offset=".45" stop-color="${F}" stop-opacity=".95"/></linearGradient><path class="stoss" d="${weg([...li,e(1),z,e(-1),...re])}Z" fill="url(#pg${i})" stroke="${R}"/>`+(nr?`<g transform="translate(${p[0].map(f1).join(' ')})"><circle r="4" fill="#d92a1c" stroke="#fff" stroke-width=".7"/><text class="nr" y="1.9">${nr}</text></g>`:'')}
/* Truppenkästchen wie auf echten Stabskarten */
const ZEICHEN={infanterie:'<path d="M-4.500-3l9 6M-4.500 3l9-6"/>',pionier:'<path d="M-2.500 1.500v-3h5v3M0-1.500v3"/>',panzer:'<rect x="-3" y="-1.600" width="6" height="3.200" rx="1.600"/>',panzerjaeger:'<path d="M-4.500 3 0-3l4.500 6"/>',aufklaerer:'<path d="M-4.500 3l9-6"/>',artillerie:'<circle r="1.200" fill="#fff"/>',flak:'<path d="M-4.500 3C-3-2.500 3-2.500 4.500 3"/>',laster:'<path d="M-4.500 0h9"/><circle cx="-2" cy="1.700" r=".6"/><circle cx="2" cy="1.700" r=".6"/>',bunker:'<path d="M-3 2v-4h6v4z"/>',jet:'<path d="M0-2.400v4.800M-3 .600 0-1l3 1.600M-1.200 2.200h2.400"/>',general:'<path fill="#f2cf62" stroke="none" d="M0-2.600.8-.8l1.900.2L1.300.7l.4 1.900L0 1.600l-1.700 1 .4-1.900L-2.700-.6l1.900-.2z"/>'};
const zeichen=u=>luft(u)?'jet':ZEICHEN[u.art]?u.art:'infanterie';
const kasten=(art,x,z,f,s=1)=>`<g class="kasten" transform="translate(${f1(x)} ${f1(z)}) scale(${s})"><rect x="-4.500" y="-3" width="9" height="6" fill="${f}"/>${ZEICHEN[art]}</g>`;
const ROT='#b8301b',BLAU='#2459b8',schild=(x,z,t,c='')=>`<text class="schrift ${c}" x="${f1(x)}" y="${f1(z)}">${t}</text>`;
function zeichne(E,P,jetzt){let s='';for(let i=1;i<5;i++)s+=`<path class="netz" d="M${i*50-HX}-80V80"/>`;for(let i=1;i<4;i++)s+=`<path class="netz" d="M-125 ${i*40-HZ}H125"/>`;for(let i=0;i<4;i++)for(let k=0;k<5;k++)s+=`<text class="feldname" x="${k*50-HX+1.5}" y="${i*40-HZ+5.5}">${'ABCD'[i]}${k+1}</text>`;
 const orte=jetzt?.orte||(P?P.orte.map(([name,x,z])=>({name,x,z,besitzer:E.besitz?.[name]})):[]);
 for(const o of orte)s+=(jetzt||!P?`<circle class="ort" cx="${o.x}" cy="${o.z}" r="13" stroke="${o.besitzer==='ich'?'#ff6a48':o.besitzer==='feind'?'#6fa8ff':'#eee'}"/>`:'');
 if(P?.front){const l=kurve(P.front);s+=`<path class="front" d="${weg(l)}"/>`;for(let i=5;i<l.length-1;i+=8){const[a,b]=[l[i],l[i+1]],w=Math.atan2(b[1]-a[1],b[0]-a[0]);s+=`<path class="zahn" transform="translate(${a.map(f1).join(' ')}) rotate(${f1(w*57.3)})" d="M-1.800 0 0-2.800 1.800 0z"/>`}}
 const route=jetzt?.route||P?.konvoi?.weg;if(route)s+=`<path class="route dunkel" d="${weg(jetzt?.route?route:kurve(route))}"/><path class="route" d="${weg(jetzt?.route?route:kurve(route))}"/>`;
 if(P){for(const[k,c]of Object.entries(P.kreise))s+=`<g class="stelle" data-stelle="${k}"><circle class="ring" cx="${c.x}" cy="${c.z}" r="${c.r}"/>${jetzt?'':c.k.map((a,i)=>kasten(a,c.x+(i-(c.k.length-1)/2)*10.5,c.z,BLAU)).join('')}${schild(c.x+c.label[0],c.z+c.label[1],c.name)}</g>`;
  const e=P.eigene;s+=`<g class="stelle eigen" data-stelle="eigene"><circle class="ring" cx="${e.x}" cy="${e.z}" r="${e.r}"/>${jetzt?'':schild(e.x+e.label[0],e.z+e.label[1],e.name)}</g>`;
  s+=`<g opacity="${jetzt?.5:1}">${P.pfeile.map(pfeil).join('')}</g>`}
 if(!P)for(const o of orte)s+=schild(o.x,o.z-15,o.name,'ortsname');
 if(P?.konvoi)for(const[x,z,t]of P.konvoi.zeit)s+=`<g transform="translate(${x} ${z})"><circle r="1.800" fill="#ffd45e" stroke="#2b2114" stroke-width=".6"/><text class="schrift zeit" y="-4">${t}</text></g>`;
 if(jetzt?.linie)s+=`<path class="route" d="M${jetzt.linie} -80V80"/>`;
 if(jetzt){for(const m of jetzt.minen)s+=`<path class="mine" d="M${f1(m.x-2)} ${f1(m.z-2)}l4 4m0-4l-4 4"/>`;for(const q of jetzt.fragen)s+=`<text class="frag" x="${f1(q.x)}" y="${f1(q.z+2.500)}">?</text>`;for(const u of jetzt.einheiten)s+=kasten(zeichen(u),u.x,u.z,u.seite==='ich'?ROT:BLAU,.85)+(u.general?`<text class="stern" x="${f1(u.x+5)}" y="${f1(u.z-2)}">★</text>`:'')}
 return`<svg viewBox="-125 -80 250 160" role="img" aria-label="Luftbild des Einsatzgebiets"><image href="bilder/karten/${BILD[E?.karte||'flusstal']}.jpg" x="-125" y="-80" width="250" height="160" preserveAspectRatio="none"/>${s}</svg>`}
const LEGENDE=(P,jetzt)=>[P&&['l-ring','vermutete Stellung'],P?.konvoi&&['l-route','erwarteter Weg der Kolonne'],P&&['l-rot','unser Vorschlag'],P?.pfeile.some(p=>p.feind)&&['l-blau','erwarteter Angriff'],P?.front&&['l-front','Hauptkampflinie'],jetzt&&['l-ich','deine Einheiten'],jetzt&&['l-feind','entdeckte Gegner'],jetzt&&['l-frage','zuletzt gesehen']].filter(Boolean).map(([k,t])=>`<span><i class="${k}">${k==='l-frage'?'?':''}</i>${t}</span>`).join('');
export const filmFuer=st=>hatPlan(st)?PLAENE[st.nr].film||null:null;
export const hatPlan=st=>!!(st.kampagne&&PLAENE[st.nr]);
export function neueBesprechung(){const w=document.getElementById('plan'),B={offen:false,auf,zu};let danach=null,nochmal=null;
 /* knoepfe: [[Aufschrift, was danach geschieht, wichtig]]; jetzt: Lage im laufenden Gefecht oder null */
 function auf(st,{knoepfe,jetzt=null,film=null}){const E=st.kampagne?EINSAETZE[st.nr-1]:null,P=hatPlan(st)?PLAENE[st.nr]:null;danach=knoepfe.map(k=>k[1]);nochmal=film;
  const stelle=(k,t)=>{const c=k==='eigene'?P.eigene:P.kreise[k];return`<button class="hin" data-hin="${k}">${t} <small>(${quadrat(c.x,c.z)})</small></button>`},text=t=>t.replace(/\[(\w+)\|([^\]]+)\]/g,(_,k,x)=>stelle(k,x));
  const teile=P?P.text.map(([h,t])=>`<h3>${h}</h3>${t[0]==='<'?text(t):`<p>${text(t)}</p>`}`).join(''):E?`<p>${E.text}</p>`:'<p>Freies Spiel ohne Auftrag vom Stab: Besiege alle Gegner oder halte fünf Runden lang zwei der drei Orte.</p>';
  const lohn=E?`<h3>Ziel</h3><p>${zielText(E.ziel)}</p><h3>Zusatzziel</h3><p>${bonusText(E.bonus)}. Belohnung: ${LOHNTEXT[E.bonus.lohn]}.</p>`:'';
  w.innerHTML=`<div class="luftbild"><div class="blattrand">${zeichne(E,P,jetzt)}</div><div class="legende">${LEGENDE(P,jetzt)}</div></div><section><div class="stempel">Streng geheim</div><p class="stand">${P?'Einsatzbesprechung':'Einsatzkarte'}${jetzt?', Runde '+jetzt.runde:''}</p><h2>${E?`Einsatz ${st.nr}: ${E.name}`:'Gefecht '+st.nr}</h2>${film&&P?.film?'<button data-film>▶ Film ansehen</button>':''}${teile}${lohn}${P?'<p class="stand">Alle blauen Kreise sind Vermutungen. Genau weiß man es erst vor Ort.</p>':''}<div class="unten">${knoepfe.map(([t,,s],i)=>`<button data-weiter="${i}" class="${s?'stark':''}">${t}</button>`).join('')}</div></section>`;
  w.hidden=false;B.offen=true;document.body.classList.add('implan');w.querySelector('section').scrollTop=0;w.querySelector('.stark')?.focus({preventScroll:true});
  /* am Handy ist die Karte breiter als der Schirm: dort anfangen, wo es losgeht */const r=w.querySelector('.blattrand');r.scrollLeft=(r.scrollWidth-r.clientWidth)*(P?.eigene?(P.eigene.x+HX)/250:.5)}
 function zu(){if(!B.offen)return;B.offen=false;w.hidden=true;w.innerHTML='';document.body.classList.remove('implan')}
 function leuchte(k,vonKarte){w.querySelectorAll('.leuchtet').forEach(e=>e.classList.remove('leuchtet'));const g=w.querySelector(`[data-stelle="${k}"]`),b=w.querySelector(`[data-hin="${k}"]`);g?.classList.add('leuchtet');b?.classList.add('leuchtet');
  if(vonKarte)b?.scrollIntoView({block:'center',behavior:'smooth'});else if(g){const r=w.querySelector('.blattrand'),a=r.getBoundingClientRect(),q=g.querySelector('.ring').getBoundingClientRect();r.scrollBy({left:q.left+q.width/2-a.left-a.width/2,behavior:'smooth'})}}
 w.addEventListener('click',e=>{if(e.target.closest('[data-film]')){nochmal?.();return}const k=e.target.closest('[data-weiter]');if(k){const f=danach[+k.dataset.weiter];zu();f?.();return}const h=e.target.closest('[data-hin]');if(h)return leuchte(h.dataset.hin,false);const s=e.target.closest('[data-stelle]');if(s)leuchte(s.dataset.stelle,true)});
 return B}
