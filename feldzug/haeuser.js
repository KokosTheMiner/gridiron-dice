/* Selbst gemachte Gebäude (vom Spielbesitzer): jede Bauart wird für alle Plätze auf einmal gezeichnet.
   Platz, Drehung und Sperrfläche kommen unverändert aus karte.js. */
import * as THREE from 'three';
import {hole} from './auspacken.js';
import {pause} from './laden.js';
import {hoehe,hash,wegAbst,BRUECKEN,FLUGFELD} from './karte.js';
import {fenster,waende,festesLicht,laternenGlas,leuchtPunkte} from './licht.js';
import {holeBrunnen,stelleBrunnen} from './brunnen.js';
import {merkeSockel} from './bewuchs.js';
import {ALPEN,HAUSART,DEKO,LATERNEN,WAND,LAMPE} from './dorf.js';
/* Drehung: von den vier Seiten schaut die Haustür (+x) zum nächsten Weg */
function richtung(x,z,dreh){let b=1e9,w=dreh;for(let k=0;k<4;k++){const a=dreh+k*Math.PI/2,d=wegAbst(x+Math.cos(a)*5,z-Math.sin(a)*5);if(d<b-.05){b=d;w=a}}return w}
/* eine Datei je Modell */
const FELDART=s=>FLUGFELD[s].gross?'flugfeld_grosser_hangar':'flugfeld_hangar',dateien=new Map();let brueckenDatei=null,brunnenDatei=null,laternenDatei=null;const still=p=>{p?.catch(()=>{});return p};
export function holeHaeuser(){brueckenDatei=still(BRUECKEN.length?hole('haus/bruecken',2):null);brunnenDatei=still(holeBrunnen());laternenDatei=still(hole('haus/laternen',2));for(const art of[...HAUSART,...DEKO.map(d=>d[0]).filter(a=>a!=='dorfbrunnen'),FELDART('ich'),FELDART('feind')]){const n=ALPEN[art]?.datei||art;if(!dateien.has(n)){dateien.set(n,still(hole('haus/'+n,2)))}}}
/* Brücken vom Spielbesitzer, schon auf 21 x 7,8 m und die Wölbung aus karte.js (aufBruecke) gebracht */
/* Laternen auf den Brücken: Abstand längs von der Mitte und Höhe über der Fahrbahn */
const BRUECKENLICHT={steinbruecke:[[3.31,9.95],2.72],holzbruecke:[[3.49,10.24],3.17]};
export async function stelleBruecken(sz,liste,stoff){const glb=await brueckenDatei,G=new THREE.Group();G.name='bruecken';const punkte=[];for(const[x,z,w]of liste){const art=x===0&&z===0?'steinbruecke':'holzbruecke',o=glb.scene.children.find(c=>c.name===art);if(!o)throw new Error('Brücke fehlt: '+art);
  const B=o.clone();B.position.set(x,0,z);B.rotation.set(0,w,0);B.traverse(m=>{if(!m.isMesh)return;const a=m.material;if(!a.userData.fertig){a.userData.fertig=stoff(new THREE.MeshStandardMaterial({map:a.map,color:a.color,roughness:.92,side:a.side}));if(a.name.endsWith('Licht'))laternenGlas(a.userData.fertig);if(a.map)a.map.anisotropy=16}m.material=a.userData.fertig;m.castShadow=m.receiveShadow=true});G.add(B);
  const[laengs,hoch]=BRUECKENLICHT[art],c=Math.cos(w),s=Math.sin(w);for(const u of laengs.flatMap(u=>[u,-u]))for(const v of[4.15,-4.15]){const X=x+u*c+v*s,Z=z-u*s+v*c;punkte.push(X,.38+.75*(1-(u/10.5)**2)+hoch,Z,1);festesLicht(X,Z,6.5,.5)}}
 G.add(leuchtPunkte(punkte));sz.add(G);return G}
/* Je Gebäudeart ein Aufruf, egal wie oft sie vorkommt. plaetze: [x, z, Drehung, …] wie in karte.js */
export async function stelleHaeuser(sz,plaetze,stoff,nass){const brunnen=await brunnenDatei?.catch(f=>{console.warn('Brunnen',f);return null}),je=new Map(),G=new THREE.Group();G.name='haeuser';const dazu=(art,x,z,w,k)=>{if(!je.has(art))je.set(art,[]);je.get(art).push([x,z,w-(ALPEN[art].vorn||0),ALPEN[art].gr*k])};
 plaetze.forEach(([x,z,dreh],i)=>dazu(HAUSART[i],x,z,richtung(x,z,dreh),.97+hash(i,32)*.06));for(const[art,x,z,w,,k=1]of DEKO)if(art!=='dorfbrunnen')dazu(art,x,z,w,k);
 if(brunnen)stelleBrunnen(G,brunnen,DEKO.filter(d=>d[0]==='dorfbrunnen').map(([art,x,z,w,,k=1])=>[x,z,w,ALPEN[art].gr*k]),stoff);
 /* Flugfelder: in der Tiefe auf ,8 gestaucht, damit die vier Standplätze genau auf parkplatz() liegen */
 for(const s of['ich','feind']){const f=FLUGFELD[s],art=FELDART(s);if(!je.has(art))je.set(art,[]);je.get(art).push([f.x,f.z-6.44*f.k,f.k<0?Math.PI:0,1,.8,.2])}
 const flut=[];for(const[x,z,w]of je.get('flutlichtmast')||[]){const y=hoehe(x,z)+20.3*ALPEN.flutlichtmast.gr;for(const q of[-1,0,1])flut.push(x+Math.cos(w)*.7+Math.sin(w)*q,y,z-Math.sin(w)*.7+Math.cos(w)*q,1.5);festesLicht(x+Math.cos(w)*11,z-Math.sin(w)*11,17,.85)}if(flut.length)G.add(leuchtPunkte(flut));
 for(const s of['ich','feind']){const f=FLUGFELD[s];festesLicht(f.x+(f.gross?0:11.6*f.k),f.z-11*f.k,f.gross?16:8,.6)}
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),O=new THREE.Vector3(),S=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
 await Promise.all([...je].map(async([art,l])=>{let glb;try{glb=await dateien.get(ALPEN[art]?.datei||art)}catch(f){console.warn('Haus',art,f);return}const o=glb.scene.children.find(c=>c.name===art);if(!o){console.warn('Haus fehlt',art);return}await pause();const r=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).x*.4;
  o.traverse(m=>{if(!m.isMesh)return;const s=m.material.name,glas=/(Fensterglas|Hallenfenster)$/.test(s),n=stoff(new THREE.MeshStandardMaterial({map:m.material.map,color:m.material.color,roughness:glas?.35:.92,side:m.material.side,transparent:m.material.transparent,opacity:m.material.opacity}));if(n.map)n.map.anisotropy=16;if(s.endsWith('_Licht'))laternenGlas(n);else fenster(n,art,glas,m.geometry,s.includes('_Tafel_'));
   merkeSockel(art,m.geometry,l);if(!glas&&art!=='flutlichtmast')waende(m.geometry,l);const I=new THREE.InstancedMesh(m.geometry,n,l.length);l.forEach(([x,z,w,k,kz=1,fest],j)=>{/* am Hang etwas tiefer setzen, damit keine Ecke schwebt */const h=hoehe(x,z),t=Math.min(h,...[0,1,2,3].map(q=>hoehe(x+Math.cos(q*1.571+w)*r*k,z+Math.sin(q*1.571+w)*r*k)));I.setMatrixAt(j,M.compose(O.set(x,fest??(h+t)/2+.02,z),Q.setFromAxisAngle(Y,w),S.set(k,k,k*kz)))});
   I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();G.add(I);
   if(art==='wassermuehle')muehle(glb,I,n,nass,G)})}));
 /* Lichtschein vor den Häusern */
 plaetze.forEach(([x,z],i)=>{if(!['alter_holzstadel','alter_kornspeicher'].includes(HAUSART[i]))festesLicht(x,z,7.5,.62)});for(const[art,x,z,,r]of DEKO)if(['palais','kleine_kirche','jugendstilvilla','jagdschloss','bauerngehoeft','flugfeldtower','lagerwachturm','lagerbaracke1','lagerbaracke2'].includes(art))festesLicht(x,z,r+6,.7);for(const[art,x,z]of DEKO)if(art==='wassermuehle')festesLicht(x,z,8,.6);
 await stelleLaternen(G,je,stoff).catch(f=>console.warn('Laternen',f));sz.add(G);return G}
/* Laternen an Straßen und Hauswänden, je Bauart ein Aufruf */
async function stelleLaternen(G,je,stoff){const glb=await laternenDatei,plan={laterne1:[],laterne3:[],wandlaterne:[]},punkte=[],Y=new THREE.Vector3(0,1,0),mat=(x,y,z,w,k)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(Y,w),new THREE.Vector3(k,k,k));
 const KOPF={laterne1:[[0,3.71,0]],laterne3:[[0,3.61,0],[0,3.52,-.83],[0,3.52,.83]],wandlaterne:[[0,1.13,-.91]]},v=new THREE.Vector3(),setz=(art,M,gross,r,k)=>{plan[art].push(M);KOPF[art].forEach((p,i)=>{v.set(...p).applyMatrix4(M);punkte.push(v.x,v.y,v.z,gross);if(!i)festesLicht(v.x,v.z,r,k,true)})};
 for(const[art,x,z,w]of LATERNEN)setz(art,mat(x,hoehe(x,z)-.03,z,w,.66),art==='laterne3'?.8:1,art==='laterne3'?9.5:8,art==='laterne3'?1:.85);
 for(const art in WAND)for(const[x,z,w,k]of je.get(art)||[]){const h=mat(x,hoehe(x,z),z,w,k);for(const[a,b,c,t]of WAND[art])setz('wandlaterne',h.clone().multiply(mat(a,b,c,t-Math.PI/2,.5)),.5,4,.4)}
 for(const art in LAMPE)for(const[x,z,w,k]of je.get(art)||[])for(const p of LAMPE[art]){v.set(...p).applyMatrix4(mat(x,hoehe(x,z),z,w,k));punkte.push(v.x,v.y,v.z,.5);festesLicht(v.x,v.z,4,.4,true)}
 for(const art in plan){const o=glb.scene.children.find(c=>c.name===art),l=plan[art];if(!o)throw new Error('Laterne fehlt: '+art);if(l.length)o.traverse(m=>{if(!m.isMesh)return;const a=m.material,licht=a.name.endsWith('Licht'),n=stoff(new THREE.MeshStandardMaterial({map:a.map,color:a.color,roughness:.7,side:a.side}));if(licht)laternenGlas(n);if(n.map)n.map.anisotropy=8;
  const I=new THREE.InstancedMesh(m.geometry,n,l.length);l.forEach((M,i)=>I.setMatrixAt(i,M));I.castShadow=!licht;I.receiveShadow=true;I.computeBoundingSphere();G.add(I)})}
 G.add(leuchtPunkte(punkte))}
/* Mühle: das Rad dreht sich um seine Achse (gelaende.js, uhr), das Wasser läuft durch Rinne, über das Rad und im Graben ab */
function muehle(glb,I,stoff,nass,G){const teil=n=>glb.scene.children.find(c=>c.name===n),r=teil('wassermuehle_rad'),w=teil('wassermuehle_wasser'),halt=new THREE.Group();if(!r||!w)return;I.getMatrixAt(0,halt.matrix);halt.matrix.decompose(halt.position,halt.quaternion,halt.scale);G.add(halt);
 const rad=new THREE.Mesh(r.geometry,stoff);rad.position.copy(r.position);rad.castShadow=rad.receiveShadow=true;halt.add(rad);G.userData.rad=rad;
 const g=w.geometry,p=g.attributes.position,k=halt.scale.x,lf=[],zu=[],v=new THREE.Vector3(1,0,0).applyQuaternion(halt.quaternion);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),oben=y>1.9;lf.push((oben?x-y*1.2:-x)*k,(p.getZ(i)+5.05)*k,oben&&x>1.01?.75:oben?.12:x<2.6&&x>1.2?.5:.12);const s=oben?1:-1;zu.push(v.x*s,v.z*s)}
 g.setAttribute('lauf',new THREE.Float32BufferAttribute(lf,3));g.setAttribute('zug',new THREE.Float32BufferAttribute(zu,2));const m=new THREE.Mesh(g,nass);m.position.copy(w.position);m.receiveShadow=true;halt.add(m)}
