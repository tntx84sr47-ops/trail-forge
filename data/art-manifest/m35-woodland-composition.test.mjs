import test from "node:test";
import assert from "node:assert/strict";
import {buildComposition,compositionMetrics,compositionTerrain,compositionWeights,COMPOSITION_COUNTS,DENSE_COUNTS} from "./m35-woodland-composition.mjs";
test("matched scene budgets, deterministic candidates, footprint exclusions and regional affinities",()=>{
 let rootGain=0,stoneGain=0,shadeGain=0;
 for(let seed=42;seed<58;seed++){
  const a=buildComposition(seed,"uniform"),b=buildComposition(seed,"spatial");
  for(const scene of [a,b]){
   assert.deepEqual(scene,buildComposition(seed,scene.mode));
   assert.equal(scene.objects.length,35);assert.equal(scene.triangles,5440);
   assert.equal(new Set(scene.objects.map(o=>o.id)).size,35);
   for(const [kind,count] of Object.entries(COMPOSITION_COUNTS))assert.equal(scene.objects.filter(o=>o.kind===kind).length,count);
   for(const o of scene.objects){
    assert.ok(compositionTerrain(o.x,o.z).clearance>=o.radius);
    if(o.kind==="root"){assert.ok(o.placement.accepted);assert.ok(o.placement.minEndDepth>=.006);}
   }
   for(let i=0;i<scene.objects.length;i++)for(let j=0;j<i;j++){
    const a=scene.objects[i],b=scene.objects[j];
    if(a.kind===b.kind)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=a.radius+b.radius+.025);
   }
  }
  const x=compositionMetrics(a),y=compositionMetrics(b);
  rootGain+=y.rootAffinity-x.rootAffinity;stoneGain+=y.stoneAffinity-x.stoneAffinity;shadeGain+=y.leafShade-x.leafShade;
 }
 assert.ok(rootGain>0);assert.ok(stoneGain>0);assert.ok(shadeGain>0);
});
test("continuous palette weights are bounded, normalized and independent of placement",()=>{
 for(let i=0;i<41;i++)for(let j=0;j<41;j++){
  const x=(i-20)*.12,z=(j-20)*.12,a=compositionWeights(x,z),b=compositionWeights(x+1e-6,z);
  assert.ok(a.weights.every(v=>v>=0&&v<=1));assert.ok(Math.abs(a.weights.reduce((s,v)=>s+v,0)-1)<1e-12);
  assert.ok(a.wet>=0&&a.wet<=1);assert.ok(a.weights.every((v,k)=>Math.abs(v-b.weights[k])<1e-5));
 }
});

test("dense budget preserves candidate safety and reduces triangles",()=>{
 for(let seed=42;seed<58;seed++){
  const a=buildComposition(seed,"spatial"),b=buildComposition(seed,"spatial","dense");
  assert.equal(a.objects.length,35);assert.equal(a.triangles,5440);
  assert.equal(b.objects.length,61);assert.equal(b.triangles,4738);
  assert.deepEqual(b,buildComposition(seed,"spatial","dense"));
  assert.equal(new Set(b.objects.map(o=>o.id)).size,61);
  assert.equal(b.objects.filter(o=>o.kind==="root"&&o.lod===0).length,2);
  assert.equal(b.objects.filter(o=>o.kind==="root"&&o.lod===1).length,3);
  for(const [kind,count] of Object.entries(DENSE_COUNTS))assert.equal(b.objects.filter(o=>o.kind===kind).length,count);
  for(const o of b.objects){assert.ok(compositionTerrain(o.x,o.z).clearance>=o.radius);if(o.kind==="root"){assert.ok(o.placement.accepted);assert.ok(o.placement.minEndDepth>=.006);}}
  for(let i=0;i<b.objects.length;i++)for(let j=0;j<i;j++){const a=b.objects[i],c=b.objects[j];if(a.kind===c.kind)assert.ok(Math.hypot(a.x-c.x,a.z-c.z)>=a.radius+c.radius+.025);}
 }
});
