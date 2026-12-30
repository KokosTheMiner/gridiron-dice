/* Realistische Soldaten (GLB): Schütze, kniender MG-Schütze, Panzerfaust, Sitzender für die Ladefläche. Kleine Fassung fürs Gefecht, große fürs Depot.
   Jedes Modell ist 1 hoch; der kniende wird kleiner gestellt, damit die Köpfe gleich groß sind. Fehlen die Dateien, bleiben die gebauten Figuren.
   MG, Fliegerfaust, Kommandant und Mörser kommen aus der Menschen-Werkstatt (werkzeug/mensch_soldaten.py): Maße in Metern, mehrere Farbbilder je Modell. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {plaetzeAlt} from './einheiten.js';
import {graublau} from './eigene.js';
import {datei as laden,ausgepackt,nacheinander,vorziehen} from './laden.js';
import {leereInfanterie,leereMannschaft,leererTruppenlaster} from './truppe.js';
const MASS={gewehr:['soldat',1.86],mg:['mg',1.06],rohr:['rohr',1.06],sitz:['sitz',1.62],offizier:['offizier',1.06],granate:['granate',1.06],moerser:['moerser',1.06],pionier:['pionier',1.4],richter:['richter',1.36]},DREH=[0,.35,-.3,.15,-.2,.25,-.1,.3],GROSS=[1,1.027,.98,1.01],MENSCH=['mg','rohr','offizier','granate','moerser'];
async function lade(klein){const s={};await Promise.allSettled(Object.entries(MASS).map(async([w,[datei]])=>{const n=`${datei}${klein?'_klein':''}.glb`,b=await laden(n,klein?0:3),d=await(klein?new GLTFLoader().parseAsync(b,''):nacheinander(()=>new GLTFLoader().parseAsync(b,''))).finally(()=>ausgepackt(n));d.scene.updateMatrixWorld(true);s[w]=[];d.scene.traverse(m=>{if(!m.isMesh)return;const geo=m.geometry.clone().applyMatrix4(m.matrixWorld).rotateY(Math.PI/2),mat=m.material;if(!MENSCH.includes(w))mat.color.setRGB(...(klein?[1.05,1.27,1]:[.42,.53,.42]));else mat.color.setScalar((klein?1.3:.85)*(w==='offizier'?2:1));if(mat.map)mat.map.anisotropy=klein?4:8;const feind=klein?mat.clone():mat;if(klein&&w==='offizier')mat.color.setRGB(2.55,2.75,1.85);if(klein&&mat.map){feind.map=graublau(mat.map.image);if(!MENSCH.includes(w))feind.color.setRGB(1.45,1.45,1.5)}s[w].push({geo,mat:[mat,feind]})})}));return s.gewehr?s:null}
let klein=null,gross=null;/* ohne diese darf keine Einheit gebaut werden, sonst fehlen die Leute */export const soldatenDa=lade(true).then(s=>{klein=s});
export const grosseDa=()=>gross!==null,ladeGrosse=()=>grosse??=lade(false).then(s=>{gross=s||false});let grosse=null;
/* im Depot werden sie gleich gebraucht */export const grosseJetzt=()=>{const p=ladeGrosse();vorziehen(n=>n.endsWith('.glb'),1.5);return p};
/* Infanterie mit echten Soldaten auf den Plätzen der gebauten Figuren; null, wenn die Modelle fehlen */
export function trupp(stufen,feind,fein=false){return besetze(leereInfanterie,[stufen,feind,!!(fein&&gross||klein)?.sitz],feind,fein)}
export function mannschaft(art,stufen,feind,fein=false){return klein?.granate&&klein.pionier?besetze(leereMannschaft,[art,stufen,feind],feind,fein):null}
export function truppenlaster(){return klein?.sitz?besetze(leererTruppenlaster,[],false,false):leererTruppenlaster().g}
function besetze(leer,werte,feind,fein){const s=fein&&gross||klein;if(!s)return null;const{g,plaetze}=leer(...werte);return stelleAuf(g,plaetze,s,feind)}
/* klassische Einheiten aus alten Spielständen: gebaute Figuren gegen echte Soldaten tauschen */
export function altbesetzt(bauen,feind,fein=false){const s=fein&&gross||klein;if(!s)return bauen();const{g,plaetze}=plaetzeAlt(bauen);return stelleAuf(g,plaetze,s,feind)}
function stelleAuf(g,plaetze,s,feind){const teile=new Map();
 plaetze.forEach((p,i)=>{const w=s[p.waffe]?p.waffe:p.waffe==='richter'&&s.sitz?'sitz':'gewehr',m=p.M?p.M.clone().multiply(new THREE.Matrix4().makeRotationY(w==='sitz'?0:DREH[i%8]*.6)).scale(new THREE.Vector3().setScalar(MASS[w][1]*GROSS[i%4])):new THREE.Matrix4().makeRotationY(['sitz','pionier','richter','moerser'].includes(w)?p.w:p.w*2.5+DREH[i%8]).scale(new THREE.Vector3().setScalar(MASS[w][1]*GROSS[i%4])).setPosition(p.x,p.y,p.z),an=p.an||g,k=w+an.id;if(!teile.has(k))teile.set(k,{w,an,l:[]});teile.get(k).l.push(m)});
 const stelle=(geo,mat,an)=>{const o=new THREE.Mesh(geo,mat);o.castShadow=o.receiveShadow=true;an.add(o);return o};
 for(const{w,an,l}of teile.values())for(const{geo,mat:M}of s[w]){const mat=M[feind?1:0];if(s===klein)stelle(mergeGeometries(l.map(m=>geo.clone().applyMatrix4(m))),mat,an);else for(const m of l)stelle(geo,mat,an).applyMatrix4(m)}return g}
/* Offizier mit Fernglas in der Turmluke. Lukenplätze je Panzerstufe wie in echtzeit/panzer.js: x, y, z, Halbmesser */
const LUKE=[[-.3,.72,.32,.25],[-.35,.8,.45,.3],[-.3,.92,.45,.33],[-.2,1.1,.42,.34],[-.35,1.36,.52,.38]],LOCH=new THREE.MeshStandardMaterial({color:'#0c0d0c',roughness:1}),DECKEL=[0,1].map(f=>new THREE.MeshStandardMaterial({color:f?'#5f676c':'#5d6142',roughness:.7,metalness:.3}));
export function kommandant(g,klasse,feind){const o=klein?.offizier?.[0],T=g.userData.turm;if(!o||!T)return g;const L=g.userData.luke,[x,y,z,r]=L||LUKE[klasse],K=new THREE.Group(),teil=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;K.add(m);return m};K.position.set(x,y+(L?.02:.235),z);
 teil(new THREE.CylinderGeometry(r-.01,r-.01,.02,24),LOCH);const d=teil(new THREE.CylinderGeometry(r,r,.06,24),DECKEL[feind?1:0]);d.position.set(-r-.06,r*.9,0);d.rotation.z=Math.PI/2+.22;
 const m=teil(o.geo,o.mat[feind?1:0]),s=MASS.offizier[1];m.name='kommandant';m.scale.setScalar(s);m.position.y=-.06;T.add(K);return g}
/* im Depot die feine Fassung einsetzen */
export function kommandantFein(g){if(gross?.offizier)g.traverse(m=>{if(m.name==='kommandant'){m.geometry=gross.offizier[0].geo;m.material=gross.offizier[0].mat[0]}});return g}
