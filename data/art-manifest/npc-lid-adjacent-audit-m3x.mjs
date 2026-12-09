// node data/art-manifest/npc-lid-adjacent-audit-m3x.mjs [--strict]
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
const square={p:[0,0,0,1,0,0,0,1,0,1,1,0],ix:[0,1,2,1,3,2],d:[[0,0,0,0,0,0,0,0,0,-1,-1,0]]};
assert.equal(adjacentAudit(square,[0]).folded.size,0);
assert.equal(adjacentAudit(square,[1]).folded.size,1);
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head-repaired.gltf'),0),ed=read('./hero-portable-eyes.gltf'),eyes=ed.nodes.map(n=>({eye:readMesh(ed,n.mesh,n.translation),pivot:n.translation}));
const prepared=eyes.map(e=>prepareEye(e.eye)),fit=[.75,.85,.95,1].map(w=>[w,w,0]),q=lidContactCandidate(a,cornerCorrect,repairFaceMorph),neutral=newEyeFaces(a,q,prepared,fit,surfacePairs),h=constrainLid(a,q,neutral);
const gs=[[0,0],[-17,0],[17,0],[0,-9],[0,9],[-12,7],[12,-7]],ws=[.79,.91,1].map(w=>[w,w,0]),views=gs.flatMap(g=>eyes.map(e=>prepareEye(gazeEye(e.eye,e.pivot,...g))));
const faces=[...new Set([...neutral,...newEyeFaces(a,h,views,ws,surfacePairs)])];
const z=repairLockedLid(a,constrainLid(a,h,faces),faces,repairFaceMorph);
const lock=[...faces,4180],v=repairLockedLid(a,constrainLid(a,h,lock),lock,repairFaceMorph);
assert.deepEqual(v.p,a.p);assert.deepEqual(v.ix,a.ix);assert.deepEqual(v.d[2],a.d[2]);
const cert=certifyFaceMorphs(v.p,v.ix,v.d);
function row(w){const s=[a,z,v].map(x=>scanContactCoverage(x,w,triangleContact,transverse).pairs),d=[a,z,v].map(x=>adjacentAudit(x,w));return {w,counts:s.map(x=>x.size),newSelf:[...s[2].keys()].filter(k=>!s[0].has(k)),folds:d.map(x=>x.folded.size),newFold:[...d[2].folded].filter(k=>!d[0].folded.has(k)),deg:d.map(x=>x.degenerate.length),edges:d[0].manifold,boundary:d[0].boundary,orientation:d[0].orientation.length,nonmanifold:d[0].nonmanifold.length};}
const training=[.75,.81,.85,.935,.95,.985,1].map(w=>row([w,w,0]));
const held=[[.765,.765,0],[.815,.815,0],[.865,.865,0],[.915,.915,0],[.965,.965,0],[.995,.995,0],[.82,.97,0],[.97,.82,0]].map(row);
const gazeRows=[];
for(const dir of [[-6,6],[6,-6],[-11,4],[11,-4],[2,12],[-2,-12]])for(const e of eyes){const p=prepareEye(gazeEye(e.eye,e.pivot,...dir));for(const w of [.825,.955,1].map(w=>[w,w,0])){const x=surfacePairs(a,p,w).pairs,y=surfacePairs(v,p,w).pairs;gazeRows.push({dir,w,before:x.size,after:y.size,added:[...y].filter(k=>!x.has(k)).length,removed:[...x].filter(k=>!y.has(k)).length});}}
const closure=[];
for(const e of eyes)for(const dir of [[0,0],[6,-6],[-6,6]])for(const cam of [[0,0],[22,8],[-22,-8]]){const p=gazeEye(e.eye,e.pivot,...dir),x=cameraView(a,p,...cam),y=cameraView(v,p,...cam);closure.push({dir,cam,before:eyeVisibility(x.head,x.eye,[1,1,0],{resolution:96}).visible,after:eyeVisibility(y.head,y.eye,[1,1,0],{resolution:96}).visible});}
const strictPass=cert.certified&&[...training,...held].every(x=>x.counts[2]===0&&x.newSelf.length===0&&x.newFold.length===0&&x.deg[2]===0)&&gazeRows.every(x=>x.added===0)&&closure.every(x=>x.after===0);
console.log(JSON.stringify({lock,cert,training,held,gazeRows,closure,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
