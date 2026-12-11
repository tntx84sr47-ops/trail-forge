// node data/art-manifest/npc-eye-search-audit-m3m.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,compareEye,transverse,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {certifyFaceMorphs} from './npc-facial-repair.mjs';
import {optimizeEyeMorph as local} from './npc-eye-local-search-m3m.mjs';
import {optimizeEyeMorph as wide} from './npc-eye-neighborhood-m3m.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=read('./hero-portable-head.gltf'),b=read('./hero-portable-head-repaired.gltf'),e=read('./hero-portable-eyes.gltf'),original=readMesh(a,0),repaired=readMesh(b,0),eyes=e.nodes.map(n=>prepareEye(readMesh(e,n.mesh,n.translation)));
const held=Array.from({length:20},(_,i)=>[(i+.5)/20,(i+.5)/20,0]);for(const w of [.125,.375,.625,.875])for(const u of [.25,.75])held.push([w,1-w,u]);
function heldMetrics(head){let added=0,removed=0,regressed=0;for(const eye of eyes)for(const w of held){const before=surfacePairs(original,eye,w),after=surfacePairs(head,eye,w);added+=[...after.pairs].filter(k=>!before.pairs.has(k)).length;removed+=[...before.pairs].filter(k=>!after.pairs.has(k)).length;regressed+=+(after.pairs.size>before.pairs.size);}return {added,removed,regressed};}
function metrics(id,head){const rows=compareEye(original,head,eyes),sum=k=>rows.reduce((s,x)=>s+x[k],0),cert=certifyFaceMorphs(original.p,original.ix,head.d);return {id,cert,training:{added:sum('newPairs'),removed:sum('removedPairs'),regressed:rows.filter(x=>x.after>x.before).length},held:heldMetrics(head)};}
const results=[metrics('M3k',repaired)];
for(const [id,solve,margin] of [['local',local,.101],['wide',wide,.1001]]){const out=solve(original,repaired,eyes,transverse,{passes:4,margin}),head={...original,d:out.d},report=metrics(id,head);assert.ok(report.cert.certified&&report.cert.min>=.10);assert.deepEqual(head.d[2],repaired.d[2]);report.history=out.history;report.candidates=out.candidates;report.eligible=out.eligible;results.push(report);}
console.log(JSON.stringify({trainingCases:72,heldCases:held.length*eyes.length,results},null,2));
if(process.argv.includes('--strict')&&results.slice(1).some(x=>x.training.added||x.held.added))process.exitCode=1;
