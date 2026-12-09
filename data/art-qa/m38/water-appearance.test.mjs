import assert from 'node:assert/strict';
import {waterPalette,waterAppearance} from './water-appearance.mjs';
const m=(p,depth,flow)=>({p,depth,flow,norm:Array.from({length:p.length/3},()=>[0,1,0]).flat()});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
const flat=m([0,0,0,0,0,1,1,0,0],[.05,.5,1],[0,0,0,0,0,0]),sloped=m([0,0,1,1,1,1,1,0,0],[.5,1,1],[1,0,1,0,1,0]);
const r=waterAppearance({lake:flat,rivers:sloped});
assert.equal(r.stats.uniquePositions,4);
assert.deepEqual(r.lake.norm.slice(3,6),r.rivers.norm.slice(0,3));
assert.deepEqual(r.lake.col.slice(6,9),r.rivers.col.slice(6,9));
assert.equal(r.lake.p,flat.p);assert.equal(r.rivers.depth,sloped.depth);assert.equal(r.rivers.flow,sloped.flow);
for(const mesh of [r.lake,r.rivers])for(let i=0;i<mesh.norm.length;i+=3){close(Math.hypot(...mesh.norm.slice(i,i+3)),1);assert.ok(mesh.norm[i+1]>0);}
let previous=Infinity;
for(let i=0;i<=500;i++){const p=waterPalette(i/100,1);assert.ok(p.color.every(v=>v>=0&&v<=1));assert.ok(p.foam>=0&&p.foam<=1);assert.ok(p.roughness>=0&&p.roughness<=1);assert.ok(p.color[1]<=previous+1e-12);previous=p.color[1];}
assert.equal(waterPalette(.05,1).foam,1);assert.equal(waterPalette(.35,1).foam,0);assert.throws(()=>waterPalette(-1));assert.throws(()=>waterPalette(1,NaN));
console.log('Water appearance fixtures passed');
