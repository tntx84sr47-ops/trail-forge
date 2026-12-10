import test from "node:test";
import assert from "node:assert/strict";
import {tropicalScene,tropicalSceneMesh,replantTropical} from "./m35-tropical-scene.mjs";
import {regionTrail,REGION_STYLE} from "./m35-regional-landscapes.mjs";
test("tropical replacements preserve layout and budget, with explicit fallback",()=>{
 let total=0;
 for(let seed=42;seed<58;seed++){
  const a=tropicalScene(seed,false),b=tropicalScene(seed,true);total+=b.changed;assert.deepEqual(b,tropicalScene(seed,true));assert.equal(a.objects.length,b.objects.length);
  assert.ok(b.changed>=0);assert.ok(b.triangles<=b.cap);assert.equal(b.triangles,b.objects.reduce((s,o)=>s+o.triangles,0));
  assert.equal(b.changed+b.rejected.trail+b.rejected.spacing+b.rejected.budget,a.counts.tree);
  for(let i=0;i<a.objects.length;i++){
   const x=a.objects[i],y=b.objects[i];assert.deepEqual([x.x,x.z,x.meshSeed,x.scale,x.yaw],[y.x,y.z,y.meshSeed,y.scale,y.yaw]);
   if(y.kind!=="tropical_buttress"){assert.deepEqual(x,y);continue;}
   assert.ok((Math.abs(y.x-regionTrail("tropical",y.z))-REGION_STYLE.tropical.trailWidth*.65)/1.03>=y.footprint+.06);
   assert.equal(tropicalSceneMesh(y).indices.length/3,y.triangles);
   for(const q of b.objects)if(q!==y&&q.family==="tree")assert.ok(Math.hypot(q.x-y.x,q.z-y.z)>=1.2*(q.footprint+y.footprint)+.05);
  }
 }assert.ok(total>0);
});

test("replanted tropical trees meet lower footprint guards and preserve non-tree records",()=>{
 for(let seed=42;seed<58;seed++){
  const a=tropicalScene(seed,false),b=replantTropical(seed);assert.deepEqual(b,replantTropical(seed));assert.ok(b.triangles<=b.cap);
  assert.equal(b.triangles,b.objects.reduce((s,o)=>s+o.triangles,0));assert.equal(b.changed+b.failed.length,a.counts.tree);
  assert.deepEqual(a.objects.filter(o=>o.family!=="tree"),b.objects.filter(o=>o.family!=="tree"));
  for(const o of b.objects.filter(o=>o.family==="tree")){
   assert.equal(o.kind,"tropical_buttress");assert.ok((Math.abs(o.x-regionTrail("tropical",o.z))-REGION_STYLE.tropical.trailWidth*.65)/1.03>=o.footprint+.06);
   for(const q of b.objects){if(q===o)continue;if(q.family==="tree")assert.ok(Math.hypot(q.x-o.x,q.z-o.z)>=1.2*(q.footprint+o.footprint)+.05);if(["rock","deadwood"].includes(q.family))assert.ok(Math.hypot(q.x-o.x,q.z-o.z)>=q.footprint+o.footprint+.05);}
  }
 }
});
