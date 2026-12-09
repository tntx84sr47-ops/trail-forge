// node data/art-manifest/npc-lid-patch-audit-m4b.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {lidTopology} from './npc-lid-articulation-m3n.mjs';
import {gazeEye} from './npc-gaze-replay-m3o.mjs';
import {lidShell} from './npc-lid-shell-m3z.mjs';
import {fitShellRim} from './npc-lid-rim-fit-m4a.mjs';
import {patchBoundary,growPatch,withoutPatch} from './npc-lid-patch-boundary-m4b.mjs';
import {adjacentAudit} from './npc-adjacent-fold-audit-m3x.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const h=readMesh(read('./hero-portable-head.gltf'),0),a=readMesh(read('./hero-portable-head-repaired.gltf'),0),top=lidTopology(h),ed=read('./hero-portable-eyes.gltf'),all=new Set(),rows=[];
assert.deepEqual(h.p,a.p);assert.deepEqual(h.ix,a.ix);
for(const n of ed.nodes){
 const side=Math.sign(n.translation[0]),eye=readMesh(ed,n.mesh,n.translation),lm=top.pairs[side>0?0:1].map(([u,l])=>[top.p[u],top.p[l]]),rest=lidShell(eye,n.translation,lm,{radiusScale:.8}),views=[[0,0],[-15,0],[15,0],[0,10],[0,-10]].map(g=>gazeEye(eye,n.translation,...g));
 const shell=w=>fitShellRim(lidShell(eye,n.translation,lm,{blink:w,radiusScale:.8}),rest,lm,views),weights=w=>side>0?[w,0,0]:[0,w,0];
 const seeds=new Set();
 for(const w of [0,.17,.43,.71,.94,1]){
  const s=shell(w);
  for(const k of ['upper','lower'])for(const id of surfacePairs(a,prepareEye(s[k]),weights(w)).faceIds)seeds.add(id);
 }
 const stages=[0,1,2,3].map(r=>{const s=growPatch(h,seeds,r),b=patchBoundary(h,s);return {r,removed:s.size,components:b.components,branches:b.branches.length,loops:b.loops.map(x=>x.length),outer:b.outer.length,bad:b.bad.length};});
 const remove=growPatch(h,seeds,3),b=patchBoundary(h,remove);for(const i of remove)all.add(i);
 const cut=withoutPatch(a,remove),cases=[];
 for(const w of [.06,.28,.55,.82,.97]){
  const s=shell(w);let before=0,after=0;
  for(const k of ['upper','lower']){const e=prepareEye(s[k]);before+=surfacePairs(a,e,weights(w)).pairs.size;after+=surfacePairs(cut,e,weights(w)).pairs.size;}
  cases.push({w,before,after});
 }
 rows.push({side,stages,cases,seamBounds:[0,1,2].map(j=>[Math.min(...b.loops.flat().map(i=>b.p[i][j])),Math.max(...b.loops.flat().map(i=>b.p[i][j]))]),jawAffected:[...remove].filter(f=>a.ix.slice(3*f,3*f+3).some(i=>a.d[2].slice(3*i,3*i+3).some(v=>v!==0))).length});
}
const b=patchBoundary(a,all),cut=withoutPatch(a,all),audit=adjacentAudit(cut,[0,0,0]);
assert.deepEqual(cut.p,a.p);assert.deepEqual(cut.d,a.d);
const patchPass=b.components===2&&b.loops.length===2&&b.branches.length===0&&b.outer.length===0&&b.bad.length===0&&audit.nonmanifold.length===0&&audit.orientation.length===0&&audit.degenerate.length===0&&rows.every(r=>r.jawAffected===0&&r.cases.every(c=>c.after===0));
const strictPass=false; // Intentional open aperture; no connector geometry or integrated closure.
console.log(JSON.stringify({rows,removed:all.size,remaining:cut.ix.length/3,loops:b.loops.map(x=>x.length),components:b.components,boundary:audit.boundary,patchPass,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
