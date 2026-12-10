import test from "node:test";
import assert from "node:assert/strict";
import {planBotanicalUpgrades} from "./m35-botanical-budget.mjs";
import {buildUnderstory} from "./m35-woodland-understory.mjs";
import {compositionTerrain} from "./m35-woodland-composition.mjs";
test("static upgrades preserve base object count and wind-expanded clearance",()=>{
 for(let seed=42;seed<58;seed++)for(const cap of [0,600,1200,2400]){
  const a=planBotanicalUpgrades(seed,[-1.22,-.52],cap),base=buildUnderstory(seed);
  assert.deepEqual(a,planBotanicalUpgrades(seed,[-1.22,-.52],cap));assert.equal(a.objects,221);assert.ok(a.extra<=cap);
  assert.equal(a.totalTriangles,a.baseTriangles+a.extra);assert.equal(a.extra,a.upgrades.reduce((s,o)=>s+o.delta,0));assert.equal(new Set(a.upgrades.map(o=>o.id)).size,a.upgrades.length);
  for(const u of a.upgrades){const o=base.objects.find(o=>o.id===u.id);assert.ok(o&&o.kind===u.kind);assert.ok(compositionTerrain(o.x,o.z).clearance>=u.radius);assert.ok(u.distance<=1.5);assert.equal(u.delta,u.triangles-o.triangles);}
 }
});
