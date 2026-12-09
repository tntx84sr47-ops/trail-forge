// node data/art-manifest/npc-lid-eye-audit-m3v.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {cornerCorrect} from './npc-corner-correct-m3p.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
import {gazeEye,cameraView} from './npc-gaze-replay-m3o.mjs';
import {lidContactCandidate} from './npc-lid-contact-candidate-m3u.mjs';
import {constrainLid,newEyeFaces} from './npc-lid-eye-constraint-m3v.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head-repaired.gltf'),0),ed=read('./hero-portable-eyes.gltf'),eyes=ed.nodes.map(n=>({eye:readMesh(ed,n.mesh,n.translation),pivot:n.translation})),prepared=eyes.map(e=>prepareEye(e.eye));
const fit=[.75,.85,.95,1].map(w=>[w,w,0]),q=lidContactCandidate(a,cornerCorrect,repairFaceMorph),faces=newEyeFaces(a,q,prepared,fit,surfacePairs),h=constrainLid(a,q,faces);
assert.deepEqual(h.p,a.p);assert.deepEqual(h.ix,a.ix);assert.deepEqual(h.d[2],a.d[2]);
const cert=certifyFaceMorphs(h.p,h.ix,h.d);
assert.ok(cert.certified);
const held=[[.735,.735,0],[.785,.785,0],[.835,.835,0],[.885,.885,0],[.935,.935,0],[.985,.985,0],[.81,.96,0],[.96,.81,0]];
function self(w){const x=scanContactCoverage(a,w,triangleContact,transverse).pairs,y=scanContactCoverage(h,w,triangleContact,transverse).pairs;return {w,before:x.size,after:y.size,newSelf:[...y.keys()].filter(k=>!x.has(k)).length};}
function eye(e,w){const x=surfacePairs(a,e,w).pairs,y=surfacePairs(h,e,w).pairs;return {before:x.size,after:y.size,added:[...y].filter(k=>!x.has(k)).length,removed:[...x].filter(k=>!y.has(k)).length};}
const training=fit.map(w=>({self:self(w),eye:prepared.map(e=>eye(e,w))})),holdout=held.map(self);
const gazeRows=[];
for(const gaze of [[-17,0],[17,0],[0,-9],[0,9],[-12,7],[12,-7]])for(const e of eyes){const moved=prepareEye(gazeEye(e.eye,e.pivot,...gaze));for(const w of [[.79,.79,0],[.91,.91,0],[1,1,0]])gazeRows.push({gaze,w,side:Math.sign(e.pivot[0]),...eye(moved,w)});}
const closure=[];
for(const e of eyes)for(const gaze of [[0,0],[-17,0],[17,0]])for(const cam of [[0,0],[-25,0],[25,0]]){
 const moved=gazeEye(e.eye,e.pivot,...gaze),x=cameraView(a,moved,...cam),y=cameraView(h,moved,...cam);
 closure.push({gaze,cam,before:eyeVisibility(x.head,x.eye,[1,1,0],{resolution:96}).visible,after:eyeVisibility(y.head,y.eye,[1,1,0],{resolution:96}).visible});
}
const strictPass=cert.certified&&training.every(x=>x.self.after===0&&x.eye.every(z=>z.added===0))&&holdout.every(x=>x.after===0)&&gazeRows.every(x=>x.added===0)&&closure.every(x=>x.after===0);
console.log(JSON.stringify({faces,cert,training,holdout,gazeRows,closure,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
