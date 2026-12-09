// node data/art-manifest/npc-lid-contact-audit-m3u.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {cornerCorrect} from './npc-corner-correct-m3p.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
import {lidContactCandidate} from './npc-lid-contact-candidate-m3u.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head-repaired.gltf'),0),doc=read('./hero-portable-eyes.gltf'),eyes=doc.nodes.map(n=>readMesh(doc,n.mesh,n.translation)),prepared=eyes.map(prepareEye);
const q=lidContactCandidate(a,cornerCorrect,repairFaceMorph);
assert.deepEqual(q.p,a.p);assert.deepEqual(q.ix,a.ix);assert.deepEqual(q.d[2],a.d[2]);
const cert=certifyFaceMorphs(q.p,q.ix,q.d);assert.ok(cert.certified);
const fit=[.75,.85,.95,1].map(w=>[w,w,0]),held=[[.725,.725,0],[.775,.775,0],[.825,.825,0],[.875,.875,0],[.925,.925,0],[.975,.975,0],[.76,.93,0],[.93,.76,0]];
function compare(w){
 const x=scanContactCoverage(a,w,triangleContact,transverse),y=scanContactCoverage(q,w,triangleContact,transverse);
 let eyeAdded=0,eyeRemoved=0;
 for(const e of prepared){const p=surfacePairs(a,e,w).pairs,z=surfacePairs(q,e,w).pairs;eyeAdded+=[...z].filter(k=>!p.has(k)).length;eyeRemoved+=[...p].filter(k=>!z.has(k)).length;}
 return {w,before:x.counts,after:y.counts,newSelf:[...y.pairs.keys()].filter(k=>!x.pairs.has(k)).length,eyeAdded,eyeRemoved};
}
const training=fit.map(compare),holdout=held.map(compare);
const closure=eyes.map(e=>({before:eyeVisibility(a,e,[1,1,0],{resolution:128}),after:eyeVisibility(q,e,[1,1,0],{resolution:128})}));
const strictPass=cert.certified&&[...training,...holdout].every(x=>Object.values(x.after).every(v=>v===0)&&x.newSelf===0&&x.eyeAdded===0)&&closure.every(x=>x.after.visible===0);
console.log(JSON.stringify({cert,training,holdout,closure,strictPass,limitations:'Hero discrete neutral gaze and front depth only; no runtime or physical anatomy certificate.'},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
