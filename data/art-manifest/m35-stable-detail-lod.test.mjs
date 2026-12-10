import test from "node:test";
import assert from "node:assert/strict";
import {stableTier,stableDetailFrame,prepareStableDetails} from "./m35-stable-detail-lod.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
test("hysteresis suppresses boundary oscillation and allows teleports",()=>{
 for(const [i,b] of [3,9,16].entries()){
  let t=i;for(let j=0;j<100;j++){t=stableTier(b+(j%2?.15:-.15),t);assert.equal(t,i);}
  assert.equal(stableTier(b+1.1,i),i+1);assert.equal(stableTier(b-1.1,i+1),i);
 }
 assert.equal(stableTier(100,0),3);assert.equal(stableTier(0,3),0);
 assert.throws(()=>stableTier(1,0,[3,3,9]));
});
const flat=(x,z)=>({height:.04*x,blocked:false,waterDepth:0,clearance:100});
test("cached variants respect terrain masks and preserve transforms",()=>{
 const a=scatterGroundDetails({profile:"wetland_margin",minX:-3,minZ:-3,maxX:3,maxZ:3,seed:42});
 const items=prepareStableDetails(a,flat);assert.equal(items.length,a.length);
 assert.equal(prepareStableDetails(a,()=>({height:0,blocked:true,waterDepth:0,clearance:0})).length,0);
 const f=stableDetailFrame(items,[0,0]);
 for(const p of f.selected){const v=items.find(i=>i.id===p.id).variants[p.actualTier];assert.deepEqual(p.position,v.position);assert.deepEqual(p.basis,v.basis);}
});
test("tier budgets, downgrade, deterministic ordering and retention",()=>{
 const items=Array.from({length:120},(_,i)=>({id:"id"+i,x:(i%20)*.9,z:Math.floor(i/20)*.3,variants:[{triangles:900},{triangles:60},{triangles:8}]}));
 const opts={triangleCaps:[1000,400,100],instanceCaps:[4,6,8]};
 let prev=null;
 for(let j=0;j<80;j++){
  const camera=[Math.sin(j*.1)*.4,0],f=stableDetailFrame(items,camera,prev,opts),g=stableDetailFrame(items.slice().reverse(),camera,prev,opts);
  assert.deepEqual(f,g);assert.ok(f.triangles.every((v,i)=>v<=opts.triangleCaps[i]));assert.ok(f.counts.every((v,i)=>v<=opts.instanceCaps[i]));
  assert.equal(new Set(f.selected.map(p=>p.id)).size,f.selected.length);
  assert.equal(f.selected.reduce((a,p)=>a+p.triangles,0),f.triangles.reduce((a,b)=>a+b,0));
  assert.ok(f.selected.every(p=>p.actualTier>=p.desiredTier));
  for(const p of f.selected){const q=prev?.selected.find(x=>x.id===p.id);if(q&&p.desiredTier===q.desiredTier)assert.ok(p.actualTier>=q.actualTier);}
  prev=f;
 }
 assert.ok(prev.counts.every(v=>v>0));
});
