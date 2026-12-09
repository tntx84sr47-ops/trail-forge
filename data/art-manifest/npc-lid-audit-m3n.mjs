// node data/art-manifest/npc-lid-audit-m3n.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,compareEye} from './npc-eye-surface-m3l.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {lidTopology,lidMetrics,articulateLids} from './npc-lid-articulation-m3n.mjs';
import {restoreLidArea,blendLidStudy} from './npc-lid-area-restore-m3n.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const original=readMesh(read('./hero-portable-head.gltf'),0),base=readMesh(read('./hero-portable-head-repaired.gltf'),0),e=read('./hero-portable-eyes.gltf'),eyeMeshes=e.nodes.map(n=>readMesh(e,n.mesh,n.translation)),eyes=eyeMeshes.map(prepareEye),top=lidTopology(original);
assert.equal(top.p.length,4244);assert.equal(top.openEdges,46);assert.equal(top.nonmanifold,0);
const raw=articulateLids(original,base,top),fixed=restoreLidArea(original,raw,top,repairFaceMorph);
const heads=[['source',original],['M3k',base],['M3n-raw',raw],['M3n-area-restored',fixed],...[.125,.25,.5,.75].map(x=>['blend-'+x,blendLidStudy(original,base,raw,x)])];
const results=[];
for(const [id,h] of heads){
 assert.deepEqual(h.p,original.p);assert.deepEqual(h.ix,original.ix);
 if(id!=='source')assert.deepEqual(h.d[2],base.d[2]);
 const cert=certifyFaceMorphs(original.p,original.ix,h.d),rows=compareEye(original,h,eyes),q=lidMetrics(h,top).flat();
 const result={id,cert,newPairs:rows.reduce((s,x)=>s+x.newPairs,0),regressed:rows.filter(x=>x.after>x.before).length,landmarks:{gapRange:[Math.min(...q.map(x=>x.endGap)),Math.max(...q.map(x=>x.endGap))],meanAbsGap:q.reduce((s,x)=>s+Math.abs(x.endGap),0)/q.length,meanUpperTravel:q.reduce((s,x)=>s+x.upperTravel,0)/q.length,meanLowerTravel:q.reduce((s,x)=>s+x.lowerTravel,0)/q.length,meanEndDistance:q.reduce((s,x)=>s+x.endDistance,0)/q.length},visibility:[0,.25,.5,.75,1].map(w=>({w,eyes:eyeMeshes.map(eye=>eyeVisibility(h,eye,[w,w,0]))}))};
 results.push(result);
}
const candidate=results.find(x=>x.id==='M3n-area-restored');
assert.ok(candidate.cert.certified);
assert.ok(candidate.landmarks.gapRange.every(x=>Math.abs(x-.0005)<1e-8));
assert.ok(candidate.landmarks.meanLowerTravel>0);
const strictPass=candidate.cert.certified&&candidate.newPairs===0&&candidate.visibility.at(-1).eyes.every(x=>x.visible===0);
console.log(JSON.stringify({topology:{welded:top.p.length,openEdges:top.openEdges,nonmanifold:top.nonmanifold,landmarkPairs:top.pairs.flat().length},results,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
