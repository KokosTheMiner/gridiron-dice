/* Zwischensequenz: kurzer Film über den ganzen Schirm, am Schluss tippt sich ein Funkspruch auf das stehende Bild. Der Film wird erst geladen, wenn er gebraucht wird. */
/* So lange klingt der Ton in jeder Filmdatei über dem stehenden Schlussbild aus, in Sekunden */
const AUSKLANG=3.5;
export function neuerFilm({ton}){const w=document.getElementById('film'),v=w.querySelector('video'),titel=w.querySelector('h2'),funk=w.querySelector('p'),knopf=w.querySelector('button'),F={offen:false,still:false,auf,zu};let danach=null,lauf=0,adresse='',uhr=0,tippt=false,text='';
 /* f: {datei, funk:[Zeilen], oben: Funkspruch oben, wenn unten im Bild etwas Wichtiges liegt}; fertig wird genau einmal aufgerufen, auch nach Überspringen oder wenn der Film nicht lädt */
 async function auf(f,name,fertig){const n=++lauf;danach=fertig;F.offen=true;F.still=false;tippt=false;text=f.funk.join('\n');w.hidden=false;w.classList.remove('schluss');w.classList.toggle('oben',!!f.oben);titel.textContent=name;titel.className='';funk.textContent='';funk.setAttribute('aria-label',text);knopf.textContent='Überspringen';knopf.focus({preventScroll:true});
  try{const r=await fetch(new URL('./filme/'+f.datei+'.mp4',import.meta.url));if(!r.ok)throw 0;const b=await r.blob();if(n!==lauf)return;adresse=URL.createObjectURL(new Blob([b],{type:'video/mp4'}));v.src=adresse;v.volume=.85;v.muted=!ton();
   try{await v.play()}catch(e){if(n!==lauf)return;v.muted=true;await v.play()}if(n===lauf)titel.className='da'}catch(e){if(n===lauf)zu()}}
 function schluss(){if(!F.offen||tippt)return;tippt=true;w.classList.add('schluss');knopf.textContent='Weiter';let i=0;const n=lauf,ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches;const naechstes=()=>{if(n!==lauf||!F.offen)return;i=ruhig?text.length:i+1;funk.textContent=text.slice(0,i);if(i<text.length)uhr=setTimeout(naechstes,text[i-1]==='\n'?420:32)};naechstes()}
 function zu(){if(!F.offen)return;F.offen=false;lauf++;clearTimeout(uhr);v.pause();v.removeAttribute('src');v.load();if(adresse)URL.revokeObjectURL(adresse);adresse='';w.hidden=true;const d=danach;danach=null;d?.()}
 v.addEventListener('timeupdate',()=>{if(v.duration&&v.currentTime>v.duration-AUSKLANG-1.6)schluss()});v.addEventListener('ended',()=>{F.still=true;schluss()});v.addEventListener('error',()=>{if(v.getAttribute('src'))zu()});
 document.addEventListener('visibilitychange',()=>{if(!F.offen||!v.src||v.ended)return;if(document.hidden)v.pause();else v.play().catch(()=>{})});
 knopf.onclick=zu;return F}
