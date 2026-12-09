// node data/art-manifest/npc-eye-surface-audit-m3l.mjs [--strict] [--all]
// --strict fails if a candidate introduces any new sampled transverse pair.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,compareEye,segmentHit,transverse} from './npc-eye-surface-m3l.mjs';
import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
import {npcPortraitProfiles,buildNpcPortrait} from './npc-portable-identity.mjs';
import {npcAgeProfiles,ageIdentityPoint,agePortraitColor} from './npc-portable-age.mjs';
import {bakeRepairedPortrait} from './npc-facial-bake.mjs';
const t=[[0,0,0],[1,0,0],[0,1,0]];
assert.equal(segmentHit([.2,.2,-1],[.2,.2,1],t),true);
assert.equal(segmentHit([2,2,-1],[2,2,1],t),false);
assert.equal(segmentHit([.2,.2,0],[.3,.3,0],t),false);
assert.equal(segmentHit([.2,.2,-1],[.2,.2,0],t),false);
assert.equal(transverse(t,[[.2,.2,-1],[.2,.2,1],[.8,.2,0]]),true);
assert.equal(transverse(t,[[2,2,-1],[2,2,1],[3,2,0]]),false);
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=read('./hero-portable-head.gltf'),b=read('./hero-portable-head-repaired.gltf'),e=read('./hero-portable-eyes.gltf');
const eyes=e.nodes.map(n=>prepareEye(readMesh(e,n.mesh,n.translation)));
const heads=[['hero',a,b]];
if(process.argv.includes('--all')){
 for(const v of npcPortraitProfiles){const d=buildNpcPortrait(a,v,heroGltfBuilder,weldedNormals);heads.push([v.id,d,bakeRepairedPortrait(d,a).doc]);}
 for(const v of npcAgeProfiles){const d=buildNpcPortrait(a,v,heroGltfBuilder,weldedNormals,{point:ageIdentityPoint,color:agePortraitColor});heads.push([v.id,d,bakeRepairedPortrait(d,a).doc]);}
}
let failed=false;const results=[];
for(const [id,original,repaired] of heads){
 const rows=compareEye(readMesh(original,0),readMesh(repaired,0),eyes),sum=k=>rows.reduce((s,r)=>s+r[k],0);
 const neutral=rows.filter(r=>r.weights.every(x=>x===0));
 assert.ok(neutral.length===eyes.length&&neutral.every(r=>r.newPairs===0&&r.removedPairs===0));
 const metrics={id,eyePoseCases:rows.length,before:sum('before'),after:sum('after'),newPairs:sum('newPairs'),removedPairs:sum('removedPairs'),regressed:rows.filter(r=>r.after>r.before).length,neutral,closed:rows.filter(r=>r.weights[0]===1&&r.weights[1]===1)};
 failed ||= metrics.newPairs>0;results.push(metrics);
}
console.log(JSON.stringify({eyeTopology:eyes.map(({openEdges,nonmanifoldEdges})=>({openEdges,nonmanifoldEdges})),results,strictPass:!failed},null,2));
if(process.argv.includes('--strict')&&failed)process.exitCode=1;
