/* Dorfbrunnen vom Spielbesitzer: Laterne auf der Säule, vier Strahlen, Spritzer und Ringe auf dem Wasser. Nur Schmuck, die Regeln kennen ihn nicht.
   Alles Bewegte rechnet die Grafikkarte aus der Uhr; je Teil ein Aufruf, egal wie viele Brunnen es gibt. Maße in Metern des Modells. */
import * as THREE from 'three';
import {hole} from './auspacken.js';
import {hoehe} from './karte.js';
import {festesLicht,laternenGlas,leuchtPunkte} from './licht.js';
import {DEKO} from './dorf.js';
export const brunnenUhr={value:0};
export const brunnenDatei=DEKO.some(d=>d[0]==='dorfbrunnen')?hole('haus/brunnen'):null;brunnenDatei?.catch(()=>{});
const J='.885',LAMPE=3.98;
/* Ringe laufen von den vier Auftreffstellen weg, dazu schaukelt das Becken; g ist das Gefälle für den Glanz */
const WELLEN=`uniform float uUhr;
void welle(vec2 p,out vec3 d,out vec2 g){d=vec3(0.);g=vec2(0.);float rand=min(1.68-max(max(abs(p.x),abs(p.y)),(abs(p.x)+abs(p.y))*.7071),(abs(p.x)+abs(p.y))-.46),t=clamp(rand/.16,0.,1.);
 for(int i=0;i<4;i++){vec2 q=p-vec2(i<2?${J}:-${J},i==0||i==2?${J}:-${J});float r=length(q);vec2 u=q/max(r,.001);float a=min(1.,r/.07),p1=20.9*r-uUhr*13.+float(i)*1.7,p2=33.*r-uUhr*21.+float(i),e1=.017*a*exp(-r/.5),e2=.007*a*exp(-r/.32);
  d.y+=e1*cos(p1)+e2*cos(p2);d.xz+=u*(e1*sin(p1)+e2*1.3*sin(p2))*t;g-=u*(e1*20.9*sin(p1)+e2*33.*sin(p2));}
 float a=5.1*p.x+3.2*p.y-uUhr*5.6,b=-3.9*p.x+5.4*p.y-uUhr*6.7;d.y+=.007*(cos(a)+cos(b));d.xz+=.02*t*vec2(cos(b),sin(a));g-=.007*(vec2(5.1,3.2)*sin(a)+vec2(-3.9,5.4)*sin(b));}`;
function bewegt(m,name,kopf,normale,punkt,farbe){const vor=m.onBeforeCompile;m.onBeforeCompile=s=>{vor(s);s.uniforms.uUhr=brunnenUhr;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+kopf).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+normale).replace('#include <begin_vertex>','#include <begin_vertex>\n'+punkt);
  if(farbe)s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vS;uniform float uUhr;').replace('#include <map_fragment>','#include <map_fragment>\n'+farbe)};m.customProgramCacheKey=()=>'brunnen'+name;return m}
const wasser=m=>bewegt(m,'wasser',WELLEN,'vec3 wd;vec2 wg;welle(position.xz,wd,wg);objectNormal=normalize(vec3(-wg.x,1.,-wg.y));','transformed+=wd;');
/* Strahl: Verdickungen und helle Fäden wandern nach unten; die Schaumkrone unten pulst */
const strahl=m=>bewegt(m,'strahl','uniform float uUhr;varying vec2 vS;','',`vec2 mitte=vec2(position.x>0.?${J}:-${J},position.z>0.?${J}:-${J});float tief=1.5-position.y,an=clamp((tief-.02)/.12,0.,1.);
 vS=vec2(atan(position.x-mitte.x,position.z-mitte.y),tief+mitte.x*3.+mitte.y);
 if(position.y<.775&&length(position.xz-mitte)>.034){float k=sin(uUhr*17.+position.x*40.);transformed.xz+=(position.xz-mitte)*.18*k;transformed.y+=(position.y-.722)*.35*cos(uUhr*23.+position.z*50.);}
 else{transformed+=normal*an*(.006*cos(15.*tief-uUhr*31.)+.004*cos(23.*tief-uUhr*41.));transformed.xz+=vec2(cos(12.*tief-uUhr*19.),sin(10.*tief-uUhr*17.))*.007*an*tief;}`,
 'diffuseColor.rgb*=.8+.32*smoothstep(-.4,.9,sin(vS.y*26.-uUhr*34.+sin(vS.x*2.)*1.6)*sin(vS.y*9.-uUhr*17.+vS.x));');
/* Tropfen: springen von der Auftreffstelle hoch und fallen zurück */
const tropfen=m=>bewegt(m,'tropfen','uniform float uUhr;attribute vec4 sprung;','','float ts=fract(uUhr*2.4+sprung.w);transformed=sprung.xyz+(position-sprung.xyz)*vec3(ts*1.05,4.*ts*(1.-ts),ts*1.05);');
function spritzer(glb){const pp=[],nn=[],uv=[],sp=[];let stoff=null;for(const o of glb.scene.children){const n=/^brunnen_spritzer_(\d)(\d)/.exec(o.name);if(!n)continue;stoff=o.material;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,p=g.attributes.position,q=o.position,ph=((+n[2]*4+n[1]*3)%12)/12;
  for(let i=0;i<p.count;i++){pp.push(p.getX(i)+q.x,p.getY(i)+q.y,p.getZ(i)+q.z);nn.push(0,1,0);uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i));sp.push(q.x,q.y,q.z,ph)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('sprung',new THREE.Float32BufferAttribute(sp,4));return[g,stoff]}
/* plaetze: [x, z, Drehung, Maßstab] */
export function stelleBrunnen(G,glb,plaetze,stoff){const O=new THREE.Vector3(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),punkte=[];
 const orte=plaetze.map(([x,z,w,k])=>{const h=hoehe(x,z),t=Math.min(h,...[0,1,2,3].map(q=>hoehe(x+Math.cos(q*1.571+w)*k*1.7,z+Math.sin(q*1.571+w)*k*1.7))),y=(h+t)/2+.02;punkte.push(x,y+LAMPE*k,z,.85);festesLicht(x,z,9.5,1);return new THREE.Matrix4().compose(O.set(x,y,z),Q.setFromAxisAngle(Y,w),S.setScalar(k))});
 const dazu=(geo,a,mach,schatten,mehr={})=>{const m=mach(stoff(new THREE.MeshStandardMaterial({map:a.map,color:a.color,roughness:a.roughness,side:a.side,...mehr})));if(m.map)m.map.anisotropy=16;const I=new THREE.InstancedMesh(geo,m,orte.length);orte.forEach((M,i)=>I.setMatrixAt(i,M));I.castShadow=schatten;I.receiveShadow=true;I.computeBoundingSphere();G.add(I)},gleich=m=>m;
 const teil=n=>{const o=glb.scene.children.find(c=>c.name===n);if(!o)throw new Error('Brunnenteil fehlt: '+n);const l=[];o.traverse(m=>m.isMesh&&l.push(m));return l};
 for(const m of[...teil('dorfbrunnen'),...teil('brunnen_laterne')]){const licht=m.material.name.endsWith('Licht');dazu(m.geometry,m.material,licht?laternenGlas:gleich,!licht)}
 for(const m of teil('brunnen_wasser'))dazu(m.geometry,m.material,wasser,false,{roughness:.12,envMapIntensity:1.3});
 for(const m of teil('brunnen_strahlen'))dazu(m.geometry,m.material,strahl,false,{transparent:true,opacity:.88,roughness:.2});
 dazu(...spritzer(glb),tropfen,false,{roughness:.2});G.add(leuchtPunkte(punkte))}
