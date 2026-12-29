/* Eigene Modelle sind gepackt (modell-ansicht/pack.pl): gzip, Punkte mit 16 Bit. Hier wieder in gewöhnliche Zahlen umrechnen */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export async function hole(datei,v=1){const r=await fetch(`modelle/${datei}.bin?v=${v}`);if(!r.ok)throw new Error(r.status);const glb=await new GLTFLoader().parseAsync(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),'');
 glb.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,q=g.userData.q;for(const k of['position','normal','uv']){const a=g.attributes[k];if(!a||a.array instanceof Float32Array&&!a.isInterleavedBufferAttribute)continue;const s=a.itemSize,f=new Float32Array(a.count*s);for(let i=0;i<a.count;i++)for(let j=0;j<s;j++){const v=a.getComponent(i,j);f[i*s+j]=q&&k==='position'?q[j]+v*q[j+3]:v}g.setAttribute(k,new THREE.BufferAttribute(f,s))}g.boundingBox=g.boundingSphere=null;delete g.userData.q});return glb}
