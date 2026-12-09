import test from "node:test";
import assert from "node:assert/strict";
import {BARK_FORMS,barkField,bakeSpeciesBark} from "./m35-species-bark.mjs";
test("periodic bark and valid dielectric maps",()=>{
 for(const kind of BARK_FORMS){
  for(let i=0;i<64;i++){const u=i*.041,v=i*.039,a=barkField(kind,u,v);for(const b of [barkField(kind,u+1,v),barkField(kind,u,v+1)]){assert.ok(Math.abs(a.height-b.height)<1e-10);assert.ok(a.base.every((x,j)=>Math.abs(x-b.base[j])<1e-10));}}
  const m=bakeSpeciesBark(kind,64);assert.deepEqual(m,bakeSpeciesBark(kind,64));
  for(let i=0;i<m.albedo.length;i+=4){assert.equal(m.orm[i+2],0);assert.equal(m.albedo[i+3],255);assert.ok(Math.abs(Math.hypot(...[0,1,2].map(k=>m.normal[i+k]/127.5-1))-1)<.007);}
 }
});
