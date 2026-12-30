/* Eigene Bäume (vom Spielbesitzer): Tanne, Kirschbaum, Eiche, Pappel und Kastanie, dazu die Büsche Hasel und Holunder. Überall stehen die leichten Fassungen; die der Kamera nächsten werden gegen die feinen getauscht.
   Andere Jahreszeiten (_bluete nur Kirsche, _herbst, _winter) gibt es auch, siehe ZEIT. */
import * as THREE from 'three';
import {hole} from './auspacken.js';
const ZEIT='_sommer',WEIT=52,still=p=>{p.catch(()=>{});return p};
/* höchstens so viele feine Bäume auf einmal */
const ANZAHL={tanne:22,kirsche:8,eiche_wald:16,pappel_wald:12,eiche_frei:8,pappel_saeule:8,kastanie:6,hasel:10,holunder:10,holunder_bluete:4};/* diese Dateien haben keine Jahreszeit im Namen */const FEST=['tanne','kastanie','holunder_bluete'];
let dateien=null;
export function holeBaeume(){if(dateien)return;const fein=window.grafik!=='leicht';dateien={};for(const n in ANZAHL){const d=FEST.includes(n)?n:n+ZEIT;dateien[n]=[still(hole('baum/'+d+'_leicht',2)),fein?still(hole('baum/'+d,2)):null]}}
/* pflanze(bild, wind): Werkstoff aus gelaende.js. Ergebnis je Baum {krone, mat, fein}, auf 1 m Höhe gebracht; fehlt eine Datei, bleibt der alte Baum */
export async function baumArten(pflanze){const A={};await Promise.all(Object.entries(dateien).map(async([n,[l,f]])=>{try{const teil=async p=>{const glb=await p;let m;glb.scene.traverse(o=>{if(o.isMesh)m=o});const g=m.geometry,b=new THREE.Box3().setFromBufferAttribute(g.attributes.position),k=1/b.max.y;g.scale(k,k,k);const a=pflanze(m.material.map,.012);a.alphaTest=.42;a.side=m.material.side;a.map.anisotropy=8;return{krone:g,mat:a}};A[n]={name:n,...await teil(l),fein:f?await teil(f):null}}catch(f){console.warn('Baum',n,f)}}));return A}
/* Tausch nach Entfernung. laeden: [{l, ms, baum}], stelle(lad, j) setzt einen Baum neu und fragt dabei p.nah */
export function nahTausch(sz,laeden,stelle){const F=new Map();for(const lad of laeden){const b=lad.baum;if(!b?.fein)continue;if(!F.has(b.name)){const n=ANZAHL[b.name],I=new THREE.InstancedMesh(b.fein.krone,b.fein.mat,n);I.castShadow=I.receiveShadow=true;I.frustumCulled=false;I.count=0;I.setColorAt(0,new THREE.Color(1,1,1));sz.add(I);F.set(b.name,{I,n,laeden:[],da:[]})}const f=F.get(b.name);f.laeden.push(lad);lad.fein=f.I}
 const ort=new THREE.Vector3(1e9,0,0),blick=new THREE.Vector3(9,0,0),v=new THREE.Vector3(),c=new THREE.Color();
 return cam=>{if(!F.size)return;cam.getWorldDirection(v);if(ort.distanceToSquared(cam.position)<4&&blick.distanceToSquared(v)<.004)return;ort.copy(cam.position);blick.copy(v);
  for(const f of F.values()){const nahe=[];for(const lad of f.laeden)for(let j=0;j<lad.l.length;j++){const p=lad.l[j];if(p.weg)continue;const x=p.x-ort.x,z=p.z-ort.z,y=3-ort.y,d=x*x+y*y+z*z;if(d<WEIT*WEIT&&x*blick.x+y*blick.y+z*blick.z>.55*Math.sqrt(d))nahe.push([d,lad,j,p])}
   nahe.sort((a,b)=>a[0]-b[0]);nahe.length=Math.min(nahe.length,f.n);const neu=new Set(nahe.map(a=>a[3]));if(neu.size===f.da.length&&f.da.every(a=>neu.has(a[3])))continue;
   const alt=f.da;for(const a of alt)a[3].nah=-1;f.da=nahe;f.I.count=nahe.length;nahe.forEach(([,lad,j,p],i)=>{p.nah=i;f.I.setColorAt(i,c.setRGB(...p.f));stelle(lad,j)});for(const[,lad,j,p]of alt)if(p.nah<0)stelle(lad,j);f.I.instanceColor.needsUpdate=true}}}
