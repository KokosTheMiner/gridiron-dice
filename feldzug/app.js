/* Installierte Fassung: holt nach dem Start im Hintergrund das ganze Spiel auf den PC. Unterbrochenes geht beim nächsten Mal weiter.
   app-liste.json (werkzeug/liste.sh) nennt Bilder, Filme und Töne, modelle/liste.json die Modelle, jeweils mit Größe und Prüfsumme. */
const MEDIEN='feldzug-app',MODELLE='feldzug-modelle',CODE='feldzug-code',voll=p=>new URL(p,document.baseURI).href;
export async function allesHolen(melde){if(!navigator.serviceWorker||!window.caches)return;
 await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;navigator.storage?.persist?.().catch(()=>{});
 const lies=async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error(u+' '+r.status);await(await caches.open(CODE)).put(voll(u),r.clone());return r.json()},[modelle,medien]=await Promise.all([lies('modelle/liste.json'),lies('app-liste.json')]),K=await caches.open(MEDIEN),M=await caches.open(MODELLE),C=await caches.open(CODE);
 /* Programmteile: alles, was dieser Start gebraucht hat */
 const teile=new Set([voll('index.html'),voll('manifest.webmanifest')]);for(const r of performance.getEntriesByType('resource')){const u=r.name.split('#')[0];if(/\.js(\?|$)/.test(u)&&(u.startsWith('https://cdn.jsdelivr.net/npm/three@')||u.startsWith(location.origin)&&u.includes('?v=')))teile.add(u)}
 for(const u of teile)if(u.endsWith('index.html')||!await C.match(u)){const r=await fetch(u);if(r.ok)await(u.endsWith('.webmanifest')?K:C).put(u,r)}
 const auf=[];let da=0,ganz=0;const gilt=new Set([voll('manifest.webmanifest')]);
 for(const[p,[n,s]]of Object.entries(medien)){const u=voll(p);gilt.add(u);ganz+=n;const alt=await K.match(u);if(alt?.headers.get('x-summe')===s)da+=n;else auf.push({u,n,holen:u+'?laden='+s,ab:(b,t)=>K.put(u,new Response(b,{headers:{'Content-Type':t,'Content-Length':n,'x-summe':s}}))})}
 for(const[p,[n,s]]of Object.entries(modelle)){if(p.startsWith('leicht/'))continue;const u=voll('modelle/'+p+'?v='+s);ganz+=n;if(await M.match(u))da+=n;else auf.push({u,n,holen:u,ab:b=>M.put(u,new Response(b))})}
 for(const r of await K.keys())if(!gilt.has(r.url))await K.delete(r);
 let fehlt=0;melde(da/ganz,ganz);
 const arbeite=async()=>{for(let a;a=auf.shift();){try{/* den Zusatz „laden“ lässt sw.js durch, sonst käme wieder die alte Fassung */const r=await fetch(a.holen,{priority:'low',cache:'no-cache'});if(!r.ok)throw Error(a.u+' '+r.status);const b=await r.blob();if(b.size!==a.n)throw Error('Größe '+a.u);await a.ab(b,r.headers.get('Content-Type')||'');da+=a.n}catch(e){fehlt++;console.warn('Nicht gespeichert',e.message)}melde(da/ganz,ganz)}};
 await Promise.all([arbeite(),arbeite()]);return{fehlt,ganz}}
