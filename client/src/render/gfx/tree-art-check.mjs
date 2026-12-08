/** Run from repo: node client/src/render/gfx/tree-art-check.mjs */
import assert from 'node:assert/strict';
import {SPEC,treeBlueprint} from './tree-art-data.mjs';
let count=0;
const ok=(v,m)=>{assert.ok(v,m);count++;};
for(const species of Object.keys(SPEC))for(const age of ['young','mature','ancient'])for(const detail of ['near','far'])for(const seed of [1,42,99]){
 const a=treeBlueprint(species,age,seed,detail),b=treeBlueprint(species,age,seed,detail);
 ok(JSON.stringify(a)===JSON.stringify(b),'deterministic');
 for(const x of a.bark)ok([...x.a,...x.b,x.r0,x.r1].every(Number.isFinite)&&x.r0>0&&x.r1>0&&Math.hypot(...x.a.map((v,i)=>v-x.b[i]))>0,'branch');
 for(const x of [...a.crowns,...a.leaves])ok(Object.values(x).flat().every(Number.isFinite),'canopy');
 const estimated=a.bark.length*(detail==='near'?14:10)+a.crowns.length*(detail==='near'?80:20)+a.leaves.length*10;
 ok(estimated<=(detail==='near'?3200:950),'triangle estimate');
}
console.log('tree art:',count,'assertions passed');
