// node data/art-manifest/npc-lid-gaze-audit-m3w.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {cornerCorrect} from './npc-corner-correct-m3p.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {lidContactCandidate} from './npc-lid-contact-candidate-m3u.mjs';
import {gazeEye,cameraView} from './npc-gaze-replay-m3o.mjs';
import {constrainLid,newEyeFaces} from './npc-lid-eye-constraint-m3v.mjs';
import {repairLockedLid,gazeGain,gazeBlend} from './npc-lid-gaze-adaptive-m3w.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head-repaired.gltf'),0),ed=read('./hero-portable-eyes.gltf'),eyes=ed.nodes.map(n=>({eye:readMesh(ed,n.mesh,n.translation),pivot:n.translation}));
const prepared=eyes.map(e=>prepareEye(e.eye)),fit=[.75,.85,.95,1].map(w=>[w,w,0]),q=lidContactCandidate(a,cornerCorrect,repairFaceMorph),neutral=newEyeFaces(a,q,prepared,fit,surfacePairs),h=constrainLid(a,q,neutral);
const gs=[[0,0],[-17,0],[17,0],[0,-9],[0,9],[-12,7],[12,-7]],ws=[.79,.91,1].map(w=>[w,w,0]),views=gs.flatMap(g=>eyes.map(e=>prepareEye(gazeEye(e.eye,e.pivot,...g))));
const faces=[...new Set([...neutral,...newEyeFaces(a,h,views,ws,surfacePairs)])],z=repairLockedLid(a,constrainLid(a,h,faces),faces,repairFaceMorph);
assert.deepEqual(z.p,a.p);assert.deepEqual(z.ix,a.ix);assert.deepEqual(z.d[2],a.d[2]);
const cert=certifyFaceMorphs(z.p,z.ix,z.d);
function contact(c,g,weights){
 let added=0,removed=0,before=0,after=0,cases=0;
 for(const e of eyes){const v=prepareEye(gazeEye(e.eye,e.pivot,...g));for(const w of weights){const x=surfacePairs(a,v,w).pairs,y=surfacePairs(c,v,w).pairs;before+=x.size;after+=y.size;added+=[...y].filter(k=>!x.has(k)).length;removed+=[...x].filter(k=>!y.has(k)).length;cases++;}}
 return {g,added,removed,before,after,cases};
}
function self(c,w){
 const x=scanContactCoverage(a,w,triangleContact,transverse).pairs,y=scanContactCoverage(c,w,triangleContact,transverse).pairs;
 return {w,before:x.size,after:y.size,newPairs:[...y.keys()].filter(k=>!x.has(k)).length};
}
const training=gs.map(g=>contact(z,g,ws)),held=[[-8,-4],[8,4],[-13,-3],[13,3],[0,5],[0,-6],[-4,11],[4,-11]],weights=[.81,.935,.985].map(w=>[w,w,0]),holdout=held.map(g=>contact(z,g,weights)),selfTraining=fit.map(w=>self(z,w)),selfHeld=weights.map(w=>self(z,w));
const adaptiveGrid=[[0,0],[-3,0],[3,0],[-7,0],[7,0],[0,1],[0,2],[0,-5],[-5,-5],[5,-5],[-6,2],[6,2],[-12,-7],[12,-7],[0,9],[-17,0],[17,0]],adaptiveWeights=[.83,.94,1].map(w=>[w,w,0]);
const adaptive=adaptiveGrid.map(g=>{const gain=gazeGain(...g),c=gazeBlend(a,h,gain);return {gain,...contact(c,g,adaptiveWeights),self:adaptiveWeights.map(w=>self(c,w)),cert:certifyFaceMorphs(c.p,c.ix,c.d)};});
const closure=[];
for(const e of eyes)for(const g of [[0,0],[8,4],[-8,-4]])for(const cam of [[0,0],[20,10],[-20,-10]]){const v=gazeEye(e.eye,e.pivot,...g),x=cameraView(a,v,...cam),y=cameraView(z,v,...cam);closure.push({g,cam,before:eyeVisibility(x.head,x.eye,[1,1,0],{resolution:96}).visible,after:eyeVisibility(y.head,y.eye,[1,1,0],{resolution:96}).visible});}
const strictPass=cert.certified&&[...training,...holdout].every(x=>x.added===0)&&[...selfTraining,...selfHeld].every(x=>x.after===0)&&closure.every(x=>x.after===0);
console.log(JSON.stringify({faces,cert,training,holdout,selfTraining,selfHeld,adaptive,closure,strictPass,limitations:'Discrete offline neutral/rotating gaze samples; no swept or native validation.'},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
