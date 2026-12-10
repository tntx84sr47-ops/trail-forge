import test from "node:test";
import assert from "node:assert/strict";
import {reliefForest} from "./m35-relief-forest-scene.mjs";
import {trailCenter} from "./m35-forest-relief.mjs";
test("detail placement preserves base objects and conservative trail footprint",()=>{
 for(let seed=42;seed<58;seed++){
  const a=reliefForest(seed,false),b=reliefForest(seed,true);assert.deepEqual(b,reliefForest(seed,true));assert.deepEqual(b.objects.slice(0,a.objects.length),a.objects);
  assert.ok(b.added>70);assert.ok(b.triangles<32000);assert.equal(b.triangles,b.objects.reduce((s,o)=>s+o.triangles,0));
  for(const o of b.objects.slice(a.objects.length))assert.ok((Math.abs(o.x-trailCenter(o.z))-.75)/Math.hypot(1,.65*.23)>=o.radius+.05);
 }
});
