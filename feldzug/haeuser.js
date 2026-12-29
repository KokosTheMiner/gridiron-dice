/* Selbst gemachte Dorfhäuser (vom Spielbesitzer, leichte Fassung): vier Bauarten in einer Datei, jede Bauart wird für alle Plätze auf einmal gezeichnet.
   Platz, Drehung und Sperrfläche kommen unverändert aus karte.js. */
import * as THREE from 'three';
import {hole} from './auspacken.js';
import {hoehe,hash,wegAbst,BRUECKEN} from './karte.js';
import {fenster,festesLicht,laternenGlas,leuchtPunkte} from './licht.js';
import {brunnenDatei,stelleBrunnen} from './brunnen.js';
import {AN,ALPEN,HAUSART,DEKO,LATERNEN,WAND} from './dorf.js';
/* gr: Maßstab, passend zur Sperrfläche von 2,4 um die Mitte; m: Mitte des Grundrisses in der Datei */
const ARTEN=[{name:'Stockhaus',gr:.74,m:0},{name:'Stockhaus_Balkon',gr:.74,m:0},{name:'Toskana_Stockhaus',gr:.72,m:0},{name:'Toskana_L_Haus',gr:.6,m:-.8}];
const PUTZ=['#ffffff','#f3e2cf','#d5dbe2','#c9d2de'].map(f=>new THREE.Color(f)),TON={Rund:'#b9a79c',Biber:'#c4b8ae',Putz:'#d9d2c6',Sockel:'#d9d2c6'};
/* Drehung: von den vier Seiten schaut die Haustür (+x) zum nächsten Weg */
function richtung(x,z,dreh){let b=1e9,w=dreh;for(let k=0;k<4;k++){const a=dreh+k*Math.PI/2,d=wegAbst(x+Math.cos(a)*5,z-Math.sin(a)*5);if(d<b-.05){b=d;w=a}}return w}
/* schon beim Laden der Seite holen, damit sie beim Spielstart stehen */
const datei=hole(AN?'haus/alpen':'haus/haeuser',AN?2:1);datei.catch(()=>{});
/* Brücken vom Spielbesitzer, schon auf 21 x 7,8 m und die Wölbung aus karte.js (aufBruecke) gebracht */
const brueckenDatei=BRUECKEN.length?hole('haus/bruecken',2):null;brueckenDatei?.catch(()=>{});
/* Laternen auf den Brücken: Abstand längs von der Mitte und Höhe über der Fahrbahn */
const BRUECKENLICHT={steinbruecke:[[3.31,9.95],2.72],holzbruecke:[[3.49,10.24],3.17]};
export async function stelleBruecken(sz,liste,stoff){const glb=await brueckenDatei,G=new THREE.Group();G.name='bruecken';const punkte=[];for(const[x,z,w]of liste){const art=x===0&&z===0?'steinbruecke':'holzbruecke',o=glb.scene.children.find(c=>c.name===art);if(!o)throw new Error('Brücke fehlt: '+art);
  const B=o.clone();B.position.set(x,0,z);B.rotation.set(0,w,0);B.traverse(m=>{if(!m.isMesh)return;const a=m.material;if(!a.userData.fertig){a.userData.fertig=stoff(new THREE.MeshStandardMaterial({map:a.map,color:a.color,roughness:.92,side:a.side}));if(a.name.endsWith('Licht'))laternenGlas(a.userData.fertig);if(a.map)a.map.anisotropy=16}m.material=a.userData.fertig;m.castShadow=m.receiveShadow=true});G.add(B);
  const[laengs,hoch]=BRUECKENLICHT[art],c=Math.cos(w),s=Math.sin(w);for(const u of laengs.flatMap(u=>[u,-u]))for(const v of[4.15,-4.15]){const X=x+u*c+v*s,Z=z-u*s+v*c;punkte.push(X,.38+.75*(1-(u/10.5)**2)+hoch,Z,1);festesLicht(X,Z,6.5,.5)}}
 G.add(leuchtPunkte(punkte));sz.add(G);return G}
/* plaetze: [x, z, Drehung, Breite, Tiefe, Höhe] wie in karte.js */
export async function stelleHaeuser(sz,plaetze,stoff,nass){if(AN)return stelleAlpen(sz,plaetze,stoff,nass);const glb=await datei,stoffe=new Map(),je=ARTEN.map(()=>[]);
 plaetze.forEach((p,i)=>{const hoch=p[5]>1.2,n=hash(i,31);/* flache Plätze: meist L-Haus, hohe: ein Stockhaus */const k=hoch?Math.floor(n*3):n<.6?3:Math.floor((n-.6)/.4*3);je[k].push([p,i])});
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),O=new THREE.Vector3(),S=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),G=new THREE.Group();G.name='haeuser';
 ARTEN.forEach((A,k)=>{const o=glb.scene.children.find(c=>c.name.replace(/[._]?\d+$/,'')===A.name);if(!o)throw new Error('Haus fehlt: '+A.name);if(!je[k].length)return;
  o.traverse(m=>{if(!m.isMesh)return;const s=m.material.name;if(!stoffe.has(s)){const n=stoff(new THREE.MeshStandardMaterial({map:m.material.map,roughness:s==='Bau'?.55:.95,color:TON[s]||'#ffffff'}));if(n.map)n.map.anisotropy=16;stoffe.set(s,n)}
   const I=new THREE.InstancedMesh(m.geometry,stoffe.get(s),je[k].length);je[k].forEach(([[x,z,dreh],i],j)=>{const w=richtung(x,z,dreh),v=A.m*A.gr;I.setMatrixAt(j,M.compose(O.set(x-Math.cos(w)*v,hoehe(x,z)+.02,z+Math.sin(w)*v),Q.setFromAxisAngle(Y,w),S.setScalar(A.gr*(.96+hash(i,32)*.08))));if(s==='Putz'||s==='Sockel')I.setColorAt(j,PUTZ[Math.floor(hash(i,33)*4)])});
   I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();G.add(I)})});
 sz.add(G);return G}
/* Alpendorf: je Gebäudeart ein Aufruf, egal wie oft sie vorkommt */
async function stelleAlpen(sz,plaetze,stoff,nass){const glb=await datei,brunnen=await brunnenDatei?.catch(f=>{console.warn('Brunnen',f);return null}),je=new Map(),G=new THREE.Group();G.name='haeuser';const dazu=(art,x,z,w,k)=>{if(!je.has(art))je.set(art,[]);je.get(art).push([x,z,w-(ALPEN[art].vorn||0),ALPEN[art].gr*k])};
 plaetze.forEach(([x,z,dreh],i)=>dazu(HAUSART[i],x,z,richtung(x,z,dreh),.97+hash(i,32)*.06));/* fehlt die neue Brunnendatei, steht der alte Brunnen da */for(const[art,x,z,w]of DEKO)if(!brunnen||art!=='dorfbrunnen')dazu(art,x,z,w,1);
 if(brunnen)stelleBrunnen(G,brunnen,DEKO.filter(d=>d[0]==='dorfbrunnen').map(([art,x,z,w])=>[x,z,w,ALPEN[art].gr]),stoff);
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),O=new THREE.Vector3(),S=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
 for(const[art,l]of je){const o=glb.scene.children.find(c=>c.name===art);if(!o)throw new Error('Haus fehlt: '+art);const r=new THREE.Box3().setFromObject(o).getSize(S.clone()).x*.4*ALPEN[art].gr;
  o.traverse(m=>{if(!m.isMesh)return;const s=m.material.name,glas=s.endsWith('Fensterglas'),n=stoff(new THREE.MeshStandardMaterial({map:m.material.map,color:m.material.color,roughness:glas?.35:.92,side:m.material.side,transparent:m.material.transparent,opacity:m.material.opacity}));if(n.map)n.map.anisotropy=16;fenster(n,art,glas,m.geometry);
   const I=new THREE.InstancedMesh(m.geometry,n,l.length);l.forEach(([x,z,w,k],j)=>{/* am Hang etwas tiefer setzen, damit keine Ecke schwebt */const h=hoehe(x,z),t=Math.min(h,...[0,1,2,3].map(q=>hoehe(x+Math.cos(q*1.571+w)*r,z+Math.sin(q*1.571+w)*r)));I.setMatrixAt(j,M.compose(O.set(x,(h+t)/2+.02,z),Q.setFromAxisAngle(Y,w),S.setScalar(k)))});
   I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();G.add(I);
   if(art==='wassermuehle')muehle(glb,I,n,nass,G)})}
 /* Lichtschein vor den Häusern */
 plaetze.forEach(([x,z],i)=>{if(!['alter_holzstadel','alter_kornspeicher'].includes(HAUSART[i]))festesLicht(x,z,7.5,.62)});for(const[art,x,z]of DEKO)if(art==='wassermuehle')festesLicht(x,z,8,.6);
 stelleLaternen(G,je,stoff).catch(f=>console.warn('Laternen',f));sz.add(G);return G}
/* Laternen an Straßen und Hauswänden, je Bauart ein Aufruf */
const laternenDatei=AN?hole('haus/laternen'):null;laternenDatei?.catch(()=>{});
async function stelleLaternen(G,je,stoff){const glb=await laternenDatei,plan={laterne1:[],laterne3:[],wandlaterne:[]},punkte=[],Y=new THREE.Vector3(0,1,0),mat=(x,y,z,w,k)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(Y,w),new THREE.Vector3(k,k,k));
 const KOPF={laterne1:[[0,3.71,0]],laterne3:[[0,3.61,0],[0,3.52,-.83],[0,3.52,.83]],wandlaterne:[[0,1.13,-.91]]},v=new THREE.Vector3(),setz=(art,M,gross,r,k)=>{plan[art].push(M);KOPF[art].forEach((p,i)=>{v.set(...p).applyMatrix4(M);punkte.push(v.x,v.y,v.z,gross);if(!i)festesLicht(v.x,v.z,r,k)})};
 for(const[art,x,z,w]of LATERNEN)setz(art,mat(x,hoehe(x,z)-.03,z,w,.66),art==='laterne3'?.8:1,art==='laterne3'?9.5:8,art==='laterne3'?1:.85);
 for(const art in WAND)for(const[x,z,w,k]of je.get(art)||[]){const h=mat(x,hoehe(x,z),z,w,k);for(const[a,b,c,t]of WAND[art])setz('wandlaterne',h.clone().multiply(mat(a,b,c,t-Math.PI/2,.5)),.5,4,.4)}
 for(const art in plan){const o=glb.scene.children.find(c=>c.name===art),l=plan[art];if(!o)throw new Error('Laterne fehlt: '+art);if(l.length)o.traverse(m=>{if(!m.isMesh)return;const a=m.material,licht=a.name.endsWith('Licht'),n=stoff(new THREE.MeshStandardMaterial({map:a.map,color:a.color,roughness:.7,side:a.side}));if(licht)laternenGlas(n);if(n.map)n.map.anisotropy=8;
  const I=new THREE.InstancedMesh(m.geometry,n,l.length);l.forEach((M,i)=>I.setMatrixAt(i,M));I.castShadow=!licht;I.receiveShadow=true;I.computeBoundingSphere();G.add(I)})}
 G.add(leuchtPunkte(punkte))}
/* Mühle: das Rad dreht sich um seine Achse (gelaende.js, uhr), das Wasser läuft durch Rinne, über das Rad und im Graben ab */
function muehle(glb,I,stoff,nass,G){const teil=n=>glb.scene.children.find(c=>c.name===n),r=teil('wassermuehle_rad'),w=teil('wassermuehle_wasser'),halt=new THREE.Group();if(!r||!w)return;I.getMatrixAt(0,halt.matrix);halt.matrix.decompose(halt.position,halt.quaternion,halt.scale);G.add(halt);
 const rad=new THREE.Mesh(r.geometry,stoff);rad.position.copy(r.position);rad.castShadow=rad.receiveShadow=true;halt.add(rad);G.userData.rad=rad;
 const g=w.geometry,p=g.attributes.position,k=halt.scale.x,lf=[],zu=[],v=new THREE.Vector3(1,0,0).applyQuaternion(halt.quaternion);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),oben=y>1.9;lf.push((oben?x-y*1.2:-x)*k,(p.getZ(i)+5.05)*k,oben&&x>1.01?.75:oben?.12:x<2.6&&x>1.2?.5:.12);const s=oben?1:-1;zu.push(v.x*s,v.z*s)}
 g.setAttribute('lauf',new THREE.Float32BufferAttribute(lf,3));g.setAttribute('zug',new THREE.Float32BufferAttribute(zu,2));const m=new THREE.Mesh(g,nass);m.position.copy(w.position);m.receiveShadow=true;halt.add(m)}
