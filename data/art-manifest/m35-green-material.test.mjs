import test from "node:test";
import assert from "node:assert/strict";
import {greenField,bakeGreen} from "./m35-green-material.mjs";
test("deterministic green maps, dielectric channels and normalized normals",()=>{
 for(const kind of ["grass","fern"])for(const size of [32,64,128]){
  const m=bakeGreen(kind,size,42);assert.deepEqual(m,bakeGreen(kind,size,42));
  assert.notDeepEqual(m.albedo,bakeGreen(kind,size,43).albedo);
  for(let i=0;i<m.albedo.length;i+=4){
   assert.equal(m.orm[i+2],0);assert.equal(m.normal[i+3],255);assert.equal(m.albedo[i+3],255);
   assert.ok(Math.abs(Math.hypot(...[0,1,2].map(j=>m.normal[i+j]/127.5-1))-1)<.007);
   assert.equal(m.thickness[i],m.thickness[i+1]);assert.equal(m.thickness[i],m.thickness[i+2]);
  }
  assert.ok(greenField(kind,.5,.5).thickness>greenField(kind,.1,.5).thickness);
 }
});
