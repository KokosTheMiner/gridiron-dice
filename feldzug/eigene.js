/* Selbst gemachte Panzer (GLB, vom Spielbesitzer): Kürassier, Stufe 2 bis 4 und Mammut. Beim Laden werden die vielen Einzelteile zu wenigen zusammengefasst;
   Räder und Ketten laufen über FAHRT. Die Textur liefert Fugen, Schatten und Schmutz, die Farbe kommt aus der Tarnung der Armee (Gegner graublau). Fehlt eine Datei, bleibt der gebaute Panzer. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FAHRT,LAUF,LACK,TEAM,wimpel,fassen} from './panzer.js';
/* gr: Maßstab, x: Mitte des Rumpfs, glied: Gliedabstand der Kette, luke: Ort am Turm (x, z, Halbmesser) */
const DATEN=[{gr:.95,x:-.73,glied:.1293,luke:[-.47,-.41,.3]},{gr:.9,x:-.81,glied:.14056,luke:[-.15,-.45,.32]},{gr:.94,x:-.9,glied:.15033,luke:[-.83,.64,.3]},{gr:.96,x:-.87,glied:.17018,luke:[-1,-.95,.36]},{gr:.87,x:-.69,glied:.16945,luke:[-1.92,-.82,.36]}];
/* mittlerer Farbton des Lacks: die helleren Bildpunkte ohne die Glanzlichter */
function lackton(bild){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bild,0,0,128,128);const d=x.getImageData(0,0,128,128).data,l=[];for(let i=0;i<d.length;i+=4)l.push([d[i]*.3+d[i+1]*.59+d[i+2]*.11,d[i],d[i+1],d[i+2]]);l.sort((a,b)=>a[0]-b[0]);const t=l.slice(l.length*.78|0,l.length*.92|0),m=k=>t.reduce((s,p)=>s+p[k],0)/t.length/255;return new THREE.Color().setRGB(m(1),m(2),m(3),THREE.SRGBColorSpace)}
function lack(map,feind,ton){const m=new THREE.MeshStandardMaterial({map,roughness:.74,metalness:.12});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{fahrt:FAHRT,tarn:{value:LACK[feind].map},ton:{value:ton}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 oP;varying vec3 oN;\n'+LAUF).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\noN=objectNormal;vec3 lw=laufWert();if(lauf.x>.5)objectNormal.xy=laufDreh(objectNormal.xy,lw.z);').replace('#include <begin_vertex>','#include <begin_vertex>\noP=position;if(lauf.x>.5)transformed.xy=laufDreh(transformed.xy-lauf.yz,lw.z)+lauf.yz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 oP;varying vec3 oN;uniform sampler2D tarn;uniform vec3 ton;').replace('#include <map_fragment>',`vec3 bild=texture2D(map,vMapUv).rgb,rel=bild/ton;float hell=dot(rel,vec3(.3,.59,.11));
   float bunt=smoothstep(.55,1.1,(max(rel.r,max(rel.g,rel.b))-min(rel.r,min(rel.g,rel.b)))/max(hell,.25));
   vec3 w=pow(abs(normalize(oN)),vec3(5.));w/=w.x+w.y+w.z;vec3 p=oP/4.2;vec3 farbe=texture2D(tarn,p.xz).rgb*w.y+texture2D(tarn,p.zy).rgb*w.x+texture2D(tarn,p.xy).rgb*w.z;
   farbe=mix(vec3(dot(farbe,vec3(.3,.59,.11))),farbe,1.25)*.8;
   diffuseColor.rgb*=mix(farbe*min(pow(hell,1.15),1.45),bild*.7,bunt);`)};return m}
function kette(map,glied){const m=new THREE.MeshStandardMaterial({map,color:'#a59c90',roughness:.8,metalness:.35});m.onBeforeCompile=s=>{s.uniforms.fahrt=FAHRT;s.uniforms.glied={value:glied};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float fahrt;uniform float glied;').replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv.y+=fract(fahrt/length(modelMatrix[0].xyz)/glied);')};return m}
async function lade(nr){const D=DATEN[nr],w=(await new GLTFLoader().loadAsync(`modelle/panzer/p${nr+1}.glb?v=1`)).scene;w.updateMatrixWorld(true);
 const turm=w.getObjectByName('Turm'),rohre=[];turm.traverse(o=>{if(/^Rohr(_\d)?$/.test(o.name))rohre.push(o)});
 const maszstab=new THREE.Matrix4().makeScale(D.gr,D.gr,D.gr),orte=new Map(),ort=o=>orte.get(o)||orte.set(o,new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)).get(o),nullpunkt=new THREE.Vector3(D.x,0,0);
 const teile=[nullpunkt,ort(turm),...rohre.map(ort)].map(von=>({von,topf:new Map()}));
 w.traverse(o=>{if(!o.isMesh)return;let t=0,rad=null;for(let p=o;p;p=p.parent){const i=rohre.indexOf(p);if(i>=0){t=i+2;break}if(p===turm){t=1;break}if(/^(Rad|Leitrad|Treibrad|Stuetzrolle)_/.test(p.name))rad=p}
  const T=teile[t],g=o.geometry.clone();for(const k in g.attributes)if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);g.applyMatrix4(o.matrixWorld).translate(-T.von.x,-T.von.y,-T.von.z).applyMatrix4(maszstab);
  const n=g.attributes.position.count,a=new Float32Array(n*4),b=new Float32Array(n*3);if(rad){const m=ort(rad).clone().sub(T.von).multiplyScalar(D.gr);g.computeBoundingBox();const r=(g.boundingBox.max.y-g.boundingBox.min.y)/2;for(let i=0;i<n;i++)a.set([1,m.x,m.y,r],i*4)}g.setAttribute('lauf',new THREE.BufferAttribute(a,4));g.setAttribute('schritt',new THREE.BufferAttribute(b,3));
  const art=/^Kette_/.test(o.material.name)?'kette':o.material.name==='Lack'?'rohr':'lack';if(!T.topf.has(art))T.topf.set(art,{map:o.material.map,l:[]});T.topf.get(art).l.push(g)});
 const stoffe={};for(const T of teile)for(const[art,e]of T.topf){if(!stoffe[art]){e.map.anisotropy=8;const ton=lackton(e.map.image);stoffe[art]=art==='kette'?[0,1].map(()=>kette(e.map,D.glied*D.gr)):[0,1].map(f=>lack(e.map,f,ton))}e.geo=mergeGeometries(e.l);delete e.l}
 /* Höhe der Luke am Turm suchen */
 const[lx,lz,lr]=D.luke,P=teile[1].topf.get('lack').geo.attributes.position;let ly=0,spitze=[0,0,0];for(let i=0;i<P.count;i++)if(Math.hypot(P.getX(i)-lx*D.gr,P.getZ(i)-lz*D.gr)<lr*.7)ly=Math.max(ly,P.getY(i));
 for(let i=0;i<P.count;i++)if(P.getY(i)>spitze[1])spitze=[P.getX(i),P.getY(i),P.getZ(i)];
 return{teile,stoffe,spitze,gr:D.gr,luke:[lx*D.gr,ly,lz*D.gr,lr],enden:rohre.map(r=>{const m=r.children.find(c=>/^Muendung/.test(c.name));return m?ort(m).x*D.gr-ort(r).x*D.gr:3})}}
const alle=await Promise.race([Promise.all(DATEN.map((_,i)=>lade(i).catch(e=>(console.warn('Panzer',i+1,e),null)))),new Promise(r=>setTimeout(r,30000,[]))]);
/* ein frischer Panzer in der Bauart von panzer.js; null, wenn die Datei fehlt */
export function eigen(klasse,feind){const D=alle[klasse];if(!D)return null;const[G,T,...R]=D.teile.map(({topf})=>{const g=new THREE.Group();for(const[art,e]of topf){const m=new THREE.Mesh(e.geo,D.stoffe[art][feind?1:0]);m.castShadow=m.receiveShadow=true;g.add(m)}return g});
 const von=D.teile.map(t=>t.von);T.position.copy(von[1]).sub(von[0]).multiplyScalar(D.gr);G.add(T);R.forEach((r,i)=>{r.position.copy(von[i+2]).sub(von[1]).multiplyScalar(D.gr);r.userData={x:r.position.x,ende:D.enden[i]};T.add(r)});const F=new THREE.Group();wimpel(F,TEAM[feind?1:0],D.spitze[0],D.spitze[1]-.05,D.spitze[2],.6);fassen(F,[]);T.add(F);G.userData={turm:T,rohre:R,luke:D.luke};return G}
