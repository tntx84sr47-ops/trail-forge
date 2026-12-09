import test from "node:test";
import assert from "node:assert/strict";
import {bakeRegional,mipRegional,materialStats} from "./m35-litter-regional-material.mjs";
import {bakeRegionalDense} from "./m35-litter-regional-dense.mjs";
test("periodic regional materials and wet response",()=>{
 for(const [kind,key] of [["tropical","leaf"],["boreal","needle"],["temperate","leaf"],["arid","grit"]]){
 const a=bakeRegional(kind,128,42,0),d=bakeRegionalDense(kind,128,42,0),w=bakeRegionalDense(kind,128,42,1);
 assert.ok(d.coverage[key]>a.coverage[key]);assert.deepEqual(d.normal,w.normal);
 assert.ok(materialStats(w).luminance<materialStats(d).luminance);assert.ok(materialStats(w).roughness<materialStats(d).roughness);
 assert.deepEqual(d,bakeRegionalDense(kind,128,42,0));
 let m=d;while(m.size>1){const v=mipRegional(m),p=mipRegional(m,{variance:false});assert.ok(materialStats(v).roughness+1e-10>=materialStats(p).roughness);assert.ok(materialStats(v).maxNormalLengthError<.014);m=v}
 }
});
test("reject invalid input",()=>{assert.throws(()=>bakeRegional("unknown"));assert.throws(()=>bakeRegional("boreal",64,42,2));assert.throws(()=>bakeRegionalDense("arid",50));});
