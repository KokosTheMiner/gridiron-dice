/* Eigene Modelle sind gepackt (modell-ansicht/pack.pl): gzip, Punkte mit 16 Bit. Hier wieder in gewöhnliche Zahlen umrechnen */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {datei as laden,ausgepackt,nacheinander} from './laden.js';
/* stufe: wann geladen wird, siehe laden.js */
export async function hole(datei,stufe){const roh=await laden(datei+'.bin',stufe),b=await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return nacheinander(()=>packe(b)).finally(()=>ausgepackt(datei+'.bin'))}
async function packe(b){const glb=await new GLTFLoader().parseAsync(b,'');
 glb.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,q=g.userData.q;for(const k of['position','normal','uv']){const a=g.attributes[k];if(!a||a.array instanceof Float32Array&&!a.isInterleavedBufferAttribute)continue;const s=a.itemSize,f=new Float32Array(a.count*s);for(let i=0;i<a.count;i++)for(let j=0;j<s;j++){const v=a.getComponent(i,j);f[i*s+j]=q&&k==='position'?q[j]+v*q[j+3]:v}g.setAttribute(k,new THREE.BufferAttribute(f,s))}g.boundingBox=g.boundingSphere=null;delete g.userData.q});return glb}
