/* 3D-Modelle für Gefecht und Depot. Jede Ausbaustufe wird nur einmal gebaut und danach kopiert. */
import * as THREE from 'three';
import {feldEinheit} from './einheiten.js';
import {JETS} from './jets.js';
import {STUFE} from './panzer.js';
import {eigen} from './eigene.js';
import {TRUPPE} from './truppe.js';
import {trupp,mannschaft,kommandant,altbesetzt} from './soldaten.js';
import {bunker} from './bauten.js';
import {klassig,groesse,rang,luft} from './regeln.js';
const vorlagen=new Map(),altbau=u=>u.alt||luft(u);
export const bauart=u=>u.art==='pionier'?'maschinist':u.art;
/* das Flugzeug des Barons ist rot lackiert */const baron=u=>luft(u)&&u.general?.koennen==='ass';
export const schluessel=u=>[u.art,baron(u)?'rot':'',altbau(u)?'alt'+rang(u):'',klassig(u)?u.klasse:u.stufen].join();
export function vorlage(u,feind){const k=schluessel(u)+feind;if(!vorlagen.has(k)){const g=luft(u)?JETS[u.art](u.stufen,feind,u.erf,!feind&&baron(u)):altbau(u)?altbesetzt(()=>feldEinheit(u.art,u.stufen,feind,u.erf),feind):klassig(u)?kommandant(eigen(u.klasse,feind)||STUFE[u.klasse].bau(feind),u.klasse,feind):u.art==='bunker'?bunker(feind):u.art==='infanterie'&&trupp(u.stufen,feind)||mannschaft(bauart(u),u.stufen,feind)||TRUPPE[bauart(u)].bau(u.stufen,feind),d=g.userData,l=[];g.traverse(o=>l.push(o));let v,v0;
  v0={prop:(d.propeller||[]).map(o=>l.indexOf(o)),rad:l.indexOf(d.fahrwerk)};if(altbau(u)){const R=d.rohr||null,m=d.muend&&[].concat(d.muend).length?[].concat(d.muend).map(e=>({obj:l.indexOf(e.obj),x:e.x||1})):[{obj:l.indexOf(R),x:R?.userData.ende||1.5}];v={rohre:R?[l.indexOf(R)]:[],rx:R?.position.x||0,ende:0,hoch:0,raketen:u.art==='artillerie'&&u.stufen[0]>2,muend:m}}
  else{const r=d.rohre[0]?.userData||{};v={rohre:d.rohre.map(o=>l.indexOf(o)),rx:r.x||0,ende:r.ende||1,hoch:r.hoch||0,laeufe:r.laeufe,raketen:u.art==='artillerie'&&!!r.hoch,muend:d.muend||[[1.6,2.1,0]]}}
  Object.assign(v,v0);v.g=g;v.alt=altbau(u);v.turm=l.indexOf(d.turm);l.forEach(o=>o.userData={});vorlagen.set(k,v)}return vorlagen.get(k)}
export function baue(u,feind=false){const v=vorlage(u,feind),g=v.g.clone(true),l=[],gr=groesse(u);g.traverse(o=>l.push(o));g.scale.setScalar(gr);return{g,v,gr,turm:l[v.turm],rohre:v.rohre.map(i=>l[i]),prop:v.prop.map(i=>l[i]),rad:l[v.rad],l}}
/* Punkt an der Rohrspitze in der Welt; b ist das Ergebnis von baue() */
export function rohrspitze(b,i=0){const v=b.v,z=()=>Math.random()-.5;b.g.updateWorldMatrix(true,true);if(v.alt){const m=v.muend[(i+(v.muend.length>1?Math.floor(Math.random()*v.muend.length):0))%v.muend.length];return(b.l[m.obj]||b.g).localToWorld(new THREE.Vector3(m.x+.1,v.raketen?Math.random()*.5:0,v.raketen?z():0))}
 if(b.rohre.length&&v.laeufe){const[y,z]=v.laeufe[i%v.laeufe.length];return b.rohre[0].localToWorld(new THREE.Vector3(v.ende+.1,y,z))}if(b.rohre.length)return(b.rohre[i]||b.rohre[0]).localToWorld(v.raketen?new THREE.Vector3(v.ende+.1,v.hoch*(.4+Math.random()*1.2),z()*1.24):new THREE.Vector3(v.ende+.1,v.hoch,0));return b.g.localToWorld(new THREE.Vector3(...v.muend[Math.floor(Math.random()*v.muend.length)]))}
