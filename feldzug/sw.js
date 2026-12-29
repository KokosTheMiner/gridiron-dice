/* Nur für die installierte Fassung (app.js meldet ihn an): liefert alles vom PC, auch ohne Internet.
   index.html und die beiden Listen kommen zuerst aus dem Netz, damit neue Versionen von selbst ankommen. Modelle hebt laden.js selbst auf. */
const CODE='feldzug-code',MEDIEN='feldzug-app',BASIS=new URL('./',self.location).href;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const ohne=u=>u.split('?')[0];
async function netzZuerst(req,schluessel){const k=await caches.open(CODE),netz=fetch(req).then(r=>{if(r.ok)k.put(schluessel,r.clone());return r});netz.catch(()=>{});
 /* hängt die Leitung, reicht nach 4 Sekunden die gespeicherte Fassung */
 const alt=await k.match(schluessel);if(!alt)return netz;return Promise.race([netz.then(r=>r.ok?r:alt).catch(()=>alt),new Promise(f=>setTimeout(()=>f(alt),4000))])}
async function code(req){const k=await caches.open(CODE),da=await k.match(req.url);if(da)return da;const r=await fetch(req);if(r.ok){const kopie=r.clone();(async()=>{for(const a of await k.keys())if(ohne(a.url)===ohne(req.url))await k.delete(a);await k.put(req.url,kopie)})().catch(()=>{})}return r}
/* Filme werden stückweise verlangt */
async function medien(req){const da=await(await caches.open(MEDIEN)).match(ohne(req.url));if(!da)return fetch(req);const b=req.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);if(!b)return da;
 const d=await da.blob(),n=d.size,von=b[1]?+b[1]:Math.max(0,n-b[2]),bis=b[1]&&b[2]?Math.min(+b[2],n-1):n-1;if(von>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
 return new Response(d.slice(von,bis+1),{status:206,headers:{'Content-Type':da.headers.get('Content-Type')||'','Content-Length':bis-von+1,'Content-Range':`bytes ${von}-${bis}/${n}`,'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{const r=e.request,u=r.url;if(r.method!=='GET'||u.includes('?laden='))return;
 if(r.mode==='navigate'){if(ohne(u)===BASIS||ohne(u)===BASIS+'index.html')e.respondWith(netzZuerst(r,BASIS+'index.html'));return}
 if(ohne(u).endsWith('/liste.json')||ohne(u).endsWith('/app-liste.json')){if(u.startsWith(BASIS))e.respondWith(netzZuerst(r,ohne(u)));return}
 if(u.startsWith('https://cdn.jsdelivr.net/npm/three@')||ohne(u).endsWith('.js')&&new URL(u).origin===self.location.origin&&u.includes('?v=')){e.respondWith(code(r));return}
 if(u.startsWith(BASIS)&&/\.(mp4|mp3|jpg|png|webp|webmanifest)$/.test(ohne(u))&&!u.startsWith(BASIS+'modelle/'))e.respondWith(medien(r))});
