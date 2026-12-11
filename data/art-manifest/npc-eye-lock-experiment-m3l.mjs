// M3l diagnostic experiment: locking all vertices of newly intersecting faces.
// No asset export; failure of either gate prevents promotion.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,surfacePairs,compareEye} from './npc-eye-surface-m3l.mjs';
import {eyeProxies,eyeSensitiveVertices} from './npc-facial-bake.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=read('./hero-portable-head.gltf'),b=read('./hero-portable-head-repaired.gltf'),e=read('./hero-portable-eyes.gltf');
const original=readMesh(a,0),repaired=readMesh(b,0),eyes=e.nodes.map(n=>prepareEye(readMesh(e,n.mesh,n.translation)));
const poses=Array.from({length:21},(_,i)=>[i/20,i/20,0]);
for(const w of [0,.25,.5,.75,1])for(const u of [0,.5,1])poses.push([w,1-w,u]);
const faces=new Set();
for(const eye of eyes)for(const w of poses){
 const before=surfacePairs(original,eye,w),after=surfacePairs(repaired,eye,w);
 for(const k of after.pairs)if(!before.pairs.has(k))faces.add(Number(k.split(':')[0]));
}
const locked=[...new Set([...faces].flatMap(i=>original.ix.slice(i*3,i*3+3)))],proxies=eyeProxies(a);
const attempts=original.d.map((d,k)=>repairFaceMorph(original.p,original.ix,d,{locked:k<2?[...new Set([...eyeSensitiveVertices(original.p,d,proxies[k]),...locked])]:[]}));
const deltas=attempts.map(x=>x.delta.map(Math.fround)),cert=certifyFaceMorphs(original.p,original.ix,deltas),rows=compareEye(original,{...original,d:deltas},eyes),sum=k=>rows.reduce((s,r)=>s+r[k],0);
assert.ok(deltas.every(d=>d.length===original.p.length&&d.every(Number.isFinite)));
const report={faces:faces.size,lockedVertices:locked.length,cert,areaBad:attempts.map(x=>x.after.bad),before:sum('before'),after:sum('after'),newPairs:sum('newPairs'),regressed:rows.filter(r=>r.after>r.before).length,retainedDisplacement:attempts.map(x=>x.after.energy/x.before.energy)};
console.log(JSON.stringify(report,null,2));
if(!cert.certified||report.newPairs>0)process.exitCode=1;
