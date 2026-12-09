// node data/art-manifest/npc-lid-residual-audit-m3y.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {cornerCorrect} from './npc-corner-correct-m3p.mjs';
import {certifyFaceMorphs,repairFaceMorph} from './npc-facial-repair.mjs';
import {lidContactCandidate} from './npc-lid-contact-candidate-m3u.mjs';
import {gazeEye,cameraView} from './npc-gaze-replay-m3o.mjs';
import {constrainLid,newEyeFaces} from './npc-lid-eye-constraint-m3v.mjs';
import {repairLockedLid} from './npc-lid-gaze-adaptive-m3w.mjs';
import {adjacentAudit} from './npc-adjacent-fold-audit-m3x.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
import {residualCandidate,extraFaceSets,residualWitnesses} from './npc-lid-residual-m3y.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head-repaired.gltf'),0),ed=read('./hero-portable-eyes.gltf'),eyes=ed.nodes.map(n=>({eye:readMesh(ed,n.mesh,n.translation),pivot:n.translation}));
const prepared=eyes.map(e=>prepareEye(e.eye)),fit=[.75,.85,.95,1].map(w=>[w,w,0]),q=lidContactCandidate(a,cornerCorrect,repairFaceMorph),neutral=newEyeFaces(a,q,prepared,fit,surfacePairs),h=constrainLid(a,q,neutral);
const gs=[[0,0],[-17,0],[17,0],[0,-9],[0,9],[-12,7],[12,-7]],ws=[.79,.91,1].map(w=>[w,w,0]),views=gs.flatMap(g=>eyes.map(e=>prepareEye(gazeEye(e.eye,e.pivot,...g))));
const lock=[...new Set([...neutral,...newEyeFaces(a,h,views,ws,surfacePairs),4180])],x=repairLockedLid(a,constrainLid(a,h,lock),lock,repairFaceMorph);
const fit2=[[.765,.765,0],[.815,.815,0],[.865,.865,0],[.915,.915,0],[.965,.965,0],[.995,.995,0],[.82,.97,0],[.97,.82,0]];
function row(v,w){const b=scanContactCoverage(a,w,triangleContact,transverse).pairs,p=scanContactCoverage(x,w,triangleContact,transverse).pairs,s=scanContactCoverage(v,w,triangleContact,transverse).pairs,ad=adjacentAudit(a,w),d=adjacentAudit(v,w);return {w,b:b.size,x:p.size,a:s.size,newSelf:[...s.keys()].filter(k=>!b.has(k)),newFold:[...d.folded].filter(k=>!ad.folded.has(k)),deg:d.degenerate.length};}
const search=extraFaceSets.map(extra=>{const {head}=residualCandidate(a,h,lock,constrainLid,repairLockedLid,repairFaceMorph,extra);const rows=fit2.map(w=>row(head,w));return {extra,total:rows.reduce((n,r)=>n+r.a,0),newSelf:rows.reduce((n,r)=>n+r.newSelf.length,0),newFold:rows.reduce((n,r)=>n+r.newFold.length,0),cert:certifyFaceMorphs(head.p,head.ix,head.d)};});
const held=[[.755,.755,0],[.805,.805,0],[.855,.855,0],[.905,.905,0],[.955,.955,0],[.992,.992,0],[.805,.945,0],[.945,.805,0],[.88,.99,.92],[.99,.88,.92]];
function evaluate(extra){const {head:v,faces}=residualCandidate(a,h,lock,constrainLid,repairLockedLid,repairFaceMorph,extra);assert.deepEqual(v.p,a.p);assert.deepEqual(v.ix,a.ix);assert.deepEqual(v.d[2],a.d[2]);
 const rows=held.map(w=>row(v,w)),gaze=[];
 for(const dir of [[-9,2],[9,-2],[3,8],[-3,-8],[-14,6],[14,-6]])for(const e of eyes){const p=prepareEye(gazeEye(e.eye,e.pivot,...dir));for(const w of [.845,.925,.997].map(w=>[w,w,0])){const s=surfacePairs(a,p,w).pairs,t=surfacePairs(v,p,w).pairs;gaze.push({dir,w,before:s.size,after:t.size,added:[...t].filter(k=>!s.has(k)).length,removed:[...s].filter(k=>!t.has(k)).length});}}
 const closure=[];for(const e of eyes)for(const dir of [[0,0],[9,-2],[-9,2]])for(const cam of [[0,0],[18,12],[-18,-12]]){const p=gazeEye(e.eye,e.pivot,...dir),a1=cameraView(a,p,...cam),a2=cameraView(v,p,...cam);closure.push({dir,cam,before:eyeVisibility(a1.head,a1.eye,[1,1,0],{resolution:96}).visible,after:eyeVisibility(a2.head,a2.eye,[1,1,0],{resolution:96}).visible});}
 const cert=certifyFaceMorphs(v.p,v.ix,v.d),strictPass=cert.certified&&rows.every(r=>r.a===0&&r.newSelf.length===0&&r.newFold.length===0&&r.deg===0)&&gaze.every(r=>r.added===0)&&closure.every(r=>r.after===0);
 return {extra,faces,cert,rows,gaze,closure,strictPass};}
const candidates=[[8373,4181,63],[8373,63,4178]].map(evaluate);
console.log(JSON.stringify({residualWitnesses,search,candidates},null,2));
if(process.argv.includes('--strict')&&!candidates.some(c=>c.strictPass))process.exitCode=1;
