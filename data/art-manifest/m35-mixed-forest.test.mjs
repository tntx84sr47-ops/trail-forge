import test from "node:test";
import assert from "node:assert/strict";
import {buildMixedForest} from "./m35-mixed-forest.mjs";
test("mixed scene preserves tree placements and adds bounded detail",()=>{
 for(let seed=42;seed<58;seed++){
  const a=buildMixedForest(seed,"uniform"),b=buildMixedForest(seed);
  assert.deepEqual(b,buildMixedForest(seed));assert.equal(a.objects.length,13);assert.equal(b.objects.length,41);assert.ok(b.triangles<24000);
  assert.deepEqual(a.objects.map(({scale,...o})=>o),b.objects.slice(0,13).map(({scale,...o})=>o));
  assert.equal(b.objects.filter(o=>o.family==="deadwood").length,4);assert.equal(b.objects.filter(o=>o.family==="understory").length,24);
  assert.ok(b.objects.every(o=>o.z>0&&Number.isFinite(o.scale)&&o.scale>0));assert.equal(b.triangles,b.objects.reduce((s,o)=>s+o.triangles,0));
 }
});
