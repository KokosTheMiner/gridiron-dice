/* Selbst gemachte Dorfhäuser (vom Spielbesitzer, leichte Fassung): vier Bauarten in einer Datei, jede Bauart wird für alle Plätze auf einmal gezeichnet.
   Platz, Drehung und Sperrfläche kommen unverändert aus karte.js. */
import * as THREE from 'three';
import {hole} from './auspacken.js';
import {hoehe,hash,wegAbst} from './karte.js';
import {AN,ALPEN,HAUSART,DEKO} from './dorf.js';
/* gr: Maßstab, passend zur Sperrfläche von 2,4 um die Mitte; m: Mitte des Grundrisses in der Datei */
const ARTEN=[{name:'Stockhaus',gr:.74,m:0},{name:'Stockhaus_Balkon',gr:.74,m:0},{name:'Toskana_Stockhaus',gr:.72,m:0},{name:'Toskana_L_Haus',gr:.6,m:-.8}];
const PUTZ=['#ffffff','#f3e2cf','#d5dbe2','#c9d2de'].map(f=>new THREE.Color(f)),TON={Rund:'#b9a79c',Biber:'#c4b8ae',Putz:'#d9d2c6',Sockel:'#d9d2c6'};
/* Drehung: von den vier Seiten schaut die Haustür (+x) zum nächsten Weg */
function richtung(x,z,dreh){let b=1e9,w=dreh;for(let k=0;k<4;k++){const a=dreh+k*Math.PI/2,d=wegAbst(x+Math.cos(a)*5,z-Math.sin(a)*5);if(d<b-.05){b=d;w=a}}return w}
/* schon beim Laden der Seite holen, damit sie beim Spielstart stehen */
const datei=hole(AN?'haus/alpen':'haus/haeuser');datei.catch(()=>{});
/* plaetze: [x, z, Drehung, Breite, Tiefe, Höhe] wie in karte.js */
export async function stelleHaeuser(sz,plaetze,stoff){if(AN)return stelleAlpen(sz,plaetze,stoff);const glb=await datei,stoffe=new Map(),je=ARTEN.map(()=>[]);
 plaetze.forEach((p,i)=>{const hoch=p[5]>1.2,n=hash(i,31);/* flache Plätze: meist L-Haus, hohe: ein Stockhaus */const k=hoch?Math.floor(n*3):n<.6?3:Math.floor((n-.6)/.4*3);je[k].push([p,i])});
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),O=new THREE.Vector3(),S=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),G=new THREE.Group();G.name='haeuser';
 ARTEN.forEach((A,k)=>{const o=glb.scene.children.find(c=>c.name.replace(/[._]?\d+$/,'')===A.name);if(!o)throw new Error('Haus fehlt: '+A.name);if(!je[k].length)return;
  o.traverse(m=>{if(!m.isMesh)return;const s=m.material.name;if(!stoffe.has(s)){const n=stoff(new THREE.MeshStandardMaterial({map:m.material.map,roughness:s==='Bau'?.55:.95,color:TON[s]||'#ffffff'}));if(n.map)n.map.anisotropy=8;stoffe.set(s,n)}
   const I=new THREE.InstancedMesh(m.geometry,stoffe.get(s),je[k].length);je[k].forEach(([[x,z,dreh],i],j)=>{const w=richtung(x,z,dreh),v=A.m*A.gr;I.setMatrixAt(j,M.compose(O.set(x-Math.cos(w)*v,hoehe(x,z)+.02,z+Math.sin(w)*v),Q.setFromAxisAngle(Y,w),S.setScalar(A.gr*(.96+hash(i,32)*.08))));if(s==='Putz'||s==='Sockel')I.setColorAt(j,PUTZ[Math.floor(hash(i,33)*4)])});
   I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();G.add(I)})});
 sz.add(G);return G}
/* Alpendorf: je Gebäudeart ein Aufruf, egal wie oft sie vorkommt */
async function stelleAlpen(sz,plaetze,stoff){const glb=await datei,je=new Map(),G=new THREE.Group();G.name='haeuser';const dazu=(art,x,z,w,k)=>{if(!je.has(art))je.set(art,[]);je.get(art).push([x,z,w-(ALPEN[art].vorn||0),ALPEN[art].gr*k])};
 plaetze.forEach(([x,z,dreh],i)=>dazu(HAUSART[i],x,z,richtung(x,z,dreh),.97+hash(i,32)*.06));for(const[art,x,z,w]of DEKO)dazu(art,x,z,w,1);
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),O=new THREE.Vector3(),S=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
 for(const[art,l]of je){const o=glb.scene.children.find(c=>c.name===art);if(!o)throw new Error('Haus fehlt: '+art);const r=new THREE.Box3().setFromObject(o).getSize(S.clone()).x*.4*ALPEN[art].gr;
  o.traverse(m=>{if(!m.isMesh)return;const s=m.material.name,glas=s.endsWith('Fensterglas'),n=stoff(new THREE.MeshStandardMaterial({map:m.material.map,color:m.material.color,roughness:glas?.35:.92,side:m.material.side,transparent:m.material.transparent,opacity:m.material.opacity}));if(n.map)n.map.anisotropy=8;
   const I=new THREE.InstancedMesh(m.geometry,n,l.length);l.forEach(([x,z,w,k],j)=>{/* am Hang etwas tiefer setzen, damit keine Ecke schwebt */const h=hoehe(x,z),t=Math.min(h,...[0,1,2,3].map(q=>hoehe(x+Math.cos(q*1.571+w)*r,z+Math.sin(q*1.571+w)*r)));I.setMatrixAt(j,M.compose(O.set(x,(h+t)/2+.02,z),Q.setFromAxisAngle(Y,w),S.setScalar(k)))});
   I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();G.add(I)})}
 sz.add(G);return G}
