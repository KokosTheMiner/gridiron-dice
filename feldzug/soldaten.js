/* Realistische Soldaten (GLB): Schütze, kniender MG-Schütze, Panzerfaust, Sitzender für die Ladefläche. Kleine Fassung fürs Gefecht, große fürs Depot.
   Jedes Modell ist 1 hoch; der kniende wird kleiner gestellt, damit die Köpfe gleich groß sind. Fehlen die Dateien, bleiben die gebauten Figuren. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {plaetzeAlt} from './einheiten.js';
import {datei as laden,ausgepackt,nacheinander,vorziehen} from './laden.js';
import {leereInfanterie,leereMannschaft,leererTruppenlaster} from './truppe.js';
const MASS={gewehr:['soldat',1.86],mg:['mg',1.44],rohr:['rohr',1.86],sitz:['sitz',1.62],offizier:['offizier',1.98],granate:['granate',1.42],pionier:['pionier',1.4],richter:['richter',1.36]},DREH=[0,.35,-.3,.15,-.2,.25,-.1,.3],GROSS=[1,1.027,.98,1.01];
/* Gegner: gleiche Uniform in Graublau, Haut bleibt */
function graublau(bild){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.drawImage(bild,0,0,512,512);const d=x.getImageData(0,0,512,512),p=d.data;for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2];if(r>g*1.28&&r>115)continue;const h=(r*.35+g*.5+b*.15)*1.08;p[i]=r*.15+h*.52;p[i+1]=g*.15+h*.61;p[i+2]=b*.15+h*.76}x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;return t}
async function lade(klein){const s={};await Promise.allSettled(Object.entries(MASS).map(async([w,[datei]])=>{const n=`${datei}${klein?'_klein':''}.glb`,b=await laden(n,klein?0:3),d=await(klein?new GLTFLoader().parseAsync(b,''):nacheinander(()=>new GLTFLoader().parseAsync(b,''))).finally(()=>ausgepackt(n));d.scene.updateMatrixWorld(true);let m;d.scene.traverse(o=>{if(o.isMesh)m=o});const geo=m.geometry.clone().applyMatrix4(m.matrixWorld).rotateY(Math.PI/2),mat=m.material;klein?mat.color.setRGB(1.45,1.45,1.5):mat.color.set('#b4bcc0');if(mat.map)mat.map.anisotropy=klein?4:8;const feind=klein?mat.clone():mat;if(klein&&mat.map)feind.map=graublau(mat.map.image);s[w]={geo,mat:[mat,feind]}}));return s.gewehr?s:null}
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
 plaetze.forEach((p,i)=>{const w=s[p.waffe]?p.waffe:p.waffe==='richter'&&s.sitz?'sitz':'gewehr',m=p.M?p.M.clone().multiply(new THREE.Matrix4().makeRotationY(w==='sitz'?0:DREH[i%8]*.6)).scale(new THREE.Vector3().setScalar(MASS[w][1]*GROSS[i%4])):new THREE.Matrix4().makeRotationY(['sitz','pionier','richter'].includes(w)?p.w:p.w*2.5+DREH[i%8]).scale(new THREE.Vector3().setScalar(MASS[w][1]*GROSS[i%4])).setPosition(p.x,p.y,p.z),an=p.an||g,k=w+an.id;if(!teile.has(k))teile.set(k,{w,an,l:[]});teile.get(k).l.push(m)});
 const stelle=(geo,mat,an)=>{const o=new THREE.Mesh(geo,mat);o.castShadow=o.receiveShadow=true;an.add(o);return o};
 for(const{w,an,l}of teile.values()){const mat=s[w].mat[feind?1:0];if(s===klein)stelle(mergeGeometries(l.map(m=>s[w].geo.clone().applyMatrix4(m))),mat,an);else for(const m of l)stelle(s[w].geo,mat,an).applyMatrix4(m)}return g}
/* Offizier mit Fernglas in der Turmluke. Lukenplätze je Panzerstufe wie in echtzeit/panzer.js: x, y, z, Halbmesser */
const LUKE=[[-.3,.72,.32,.25],[-.35,.8,.45,.3],[-.3,.92,.45,.33],[-.2,1.1,.42,.34],[-.35,1.36,.52,.38]],LOCH=new THREE.MeshStandardMaterial({color:'#0c0d0c',roughness:1}),DECKEL=[0,1].map(f=>new THREE.MeshStandardMaterial({color:f?'#5f676c':'#5d6142',roughness:.7,metalness:.3}));
export function kommandant(g,klasse,feind){const o=klein?.offizier,T=g.userData.turm;if(!o||!T)return g;const L=g.userData.luke,[x,y,z,r]=L||LUKE[klasse],K=new THREE.Group(),teil=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;K.add(m);return m};K.position.set(x,y+(L?.02:.235),z);
 teil(new THREE.CylinderGeometry(r-.01,r-.01,.02,24),LOCH);const d=teil(new THREE.CylinderGeometry(r,r,.06,24),DECKEL[feind?1:0]);d.position.set(-r-.06,r*.9,0);d.rotation.z=Math.PI/2+.22;
 const m=teil(o.geo,o.mat[feind?1:0]),s=MASS.offizier[1];m.name='kommandant';m.scale.setScalar(s);m.position.y=-.558*s;T.add(K);return g}
/* im Depot die feine Fassung einsetzen */
export function kommandantFein(g){if(gross?.offizier)g.traverse(m=>{if(m.name==='kommandant'){m.geometry=gross.offizier.geo;m.material=gross.offizier.mat[0]}});return g}
