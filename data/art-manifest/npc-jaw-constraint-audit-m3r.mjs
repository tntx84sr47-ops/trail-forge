// node data/art-manifest/npc-jaw-constraint-audit-m3r.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse,prepareEye,compareEye} from './npc-eye-surface-m3l.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {jawTopology,fitJaw,jawCandidate,jawError} from './npc-jaw-hinge-m3q.mjs';
import {restoreJawArea} from './npc-jaw-area-m3q.mjs';
import {jawEdges,jawStrain,protectedJawDelta} from './npc-jaw-strain-m3q.mjs';
import {projectJawEdges,jawEdgeWitnesses} from './npc-jaw-edge-project-m3r.mjs';
import {compareSelfContact} from './npc-jaw-self-contact-m3r.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head.gltf'),0),b=readMesh(read('./hero-portable-head-repaired.gltf'),0),top=jawTopology(a),fit=fitJaw(top),h=restoreJawArea(a,jawCandidate(b,top,fit,{strength:1,rings:6,neckRings:6}),top,repairFaceMorph,{lockAnchors:true}),edges=jawEdges(top);
let q=h;for(let i=0;i<3;i++){q=projectJawEdges(q,top,edges.all,{cap:6,floor:.3,passes:30});q=restoreJawArea(a,q,top,repairFaceMorph,{lockAnchors:true});}
const ed=read('./hero-portable-eyes.gltf'),eyes=ed.nodes.map(n=>prepareEye(readMesh(ed,n.mesh,n.translation))),eye=compareEye(b,q,eyes),eyeAdded=eye.reduce((s,x)=>s+x.newPairs,0),eyeRemoved=eye.reduce((s,x)=>s+x.removedPairs,0),protectedRegions=protectedJawDelta(b,q,top),cert=certifyFaceMorphs(a.p,a.ix,q.d);
assert.deepEqual(q.p,b.p);assert.deepEqual(q.ix,b.ix);assert.deepEqual(q.d.slice(0,2),b.d.slice(0,2));
assert.ok(cert.certified&&Object.values(protectedRegions).every(x=>x===0)&&eyeAdded===0&&eyeRemoved===0);
const weights=[0,.25,.5,.75,1],held=Array.from({length:16},(_,i)=>(i+.5)/16),self=compareSelfContact(b,q,top,transverse,weights),independent=compareSelfContact(b,q,top,transverse,held),metrics=[['M3k',b],['M3q',h],['M3r',q]].map(([id,v])=>({id,fit:jawError(v,top,fit),strain:weights.slice(1).map(w=>({w,all:jawStrain(v,top,edges.all,w),anchor:jawStrain(v,top,edges.anchor,w)})),worst:jawEdgeWitnesses(v,top,edges.all).slice(0,5)}));
const baseline=metrics[0].strain.at(-1).all,after=metrics[2].strain.at(-1).all;
// A 2x rest-length ratio is a provisional study ceiling, not anatomical truth.
const strictPass=cert.certified&&eyeAdded===0&&[...self,...independent].every(x=>x.after===0)&&after.max<=1&&after.gt50<=baseline.gt50;
console.log(JSON.stringify({cert,protectedRegions,eye:{cases:eye.length,added:eyeAdded,removed:eyeRemoved},metrics,self,independent,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
