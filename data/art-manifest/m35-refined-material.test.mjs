import test from "node:test";
import assert from "node:assert/strict";
import {SURFACE_KINDS,surfaceField,bakeRefinedMaterial} from "./m35-refined-material.mjs";
test("bark repeat field is continuous in both UV directions",()=>{
 for(let i=0;i<100;i++){
  const u=i*.071,v=i*.037;
  const a=surfaceField("bark",u,v,42);
  for(const b of [surfaceField("bark",u+1,v,42),surfaceField("bark",u,v+1,42)]){
   assert.ok(Math.abs(a.height-b.height)<1e-12);
   assert.ok(a.base.every((v,j)=>Math.abs(v-b.base[j])<1e-12));
   assert.ok(Math.abs(a.rough-b.rough)<1e-12);
  }
 }
});
test("all three maps are deterministic, dielectric, distinct and normalized",()=>{
 const results=[];
 for(const kind of SURFACE_KINDS)for(const size of [32,64,128]){
  const m=bakeRefinedMaterial(kind,size,42),again=bakeRefinedMaterial(kind,size,42);
  assert.deepEqual(m,again);assert.notDeepEqual(m.albedo,bakeRefinedMaterial(kind,size,43).albedo);
  for(const map of [m.albedo,m.normal,m.orm])assert.equal(map.length,size*size*4);
  let min=255,max=0;
  for(let i=0;i<m.albedo.length;i+=4){
   assert.equal(m.albedo[i+3],255);assert.equal(m.normal[i+3],255);assert.equal(m.orm[i+3],255);assert.equal(m.orm[i+2],0);
   assert.ok(m.orm[i+1]>=Math.round(.65*255));assert.ok(m.normal[i+2]>=128);
   const n=[0,1,2].map(j=>m.normal[i+j]/255*2-1);assert.ok(Math.abs(Math.hypot(...n)-1)<.007);
   min=Math.min(min,m.albedo[i]);max=Math.max(max,m.albedo[i]);
  }
  assert.ok(max-min>10);
  if(size===64)results.push(m.albedo);
 }
 assert.notDeepEqual(results[0],results[1]);assert.notDeepEqual(results[1],results[2]);
});
test("reject invalid inputs",()=>{
 for(const args of [["bad",64,42],["bark",0,42],["leaf",64,NaN],["endgrain",32.5,42]])assert.throws(()=>bakeRefinedMaterial(...args));
});
