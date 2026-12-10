import test from "node:test";
import assert from "node:assert/strict";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {enrichGround} from "./m35-world-details.mjs";
for(const [id,s] of Object.entries(WORLD_SURFACES))test(id+" metric detail and wetness invariants",()=>{
 const n=256,d=bakeWorldSurface(id,n,0,42),w=bakeWorldSurface(id,n,1,42);
 const a=enrichGround(id,d,s.meters),b=enrichGround(id,w,s.meters,1);
 assert.deepEqual(a,enrichGround(id,d,s.meters));
 assert.deepEqual(a.normal,b.normal);
 assert.deepEqual(a.coverage,b.coverage);
 let changed=0,wet=0,coverage=0,maxNormal=0;
 for(let i=0;i<n*n;i++){
  const j=i*4;coverage+=a.coverage[i]>0?1:0;
  assert.equal(a.orm[j+2],0);assert.equal(a.albedo[j+3],255);
  if(a.albedo[j]!==d.albedo[j]||a.albedo[j+1]!==d.albedo[j+1]||a.albedo[j+2]!==d.albedo[j+2])changed++;
  for(let c=0;c<3;c++)wet+=a.albedo[j+c]-b.albedo[j+c];
  maxNormal=Math.max(maxNormal,Math.abs(Math.hypot(...[0,1,2].map(c=>a.normal[j+c]/127.5-1))-1));
 }
 assert.ok(coverage>0&&coverage<n*n*.55);
 assert.ok(changed>0&&wet>0&&maxNormal<.014);
});
test("invalid parameters fail and input remains untouched",()=>{
 const m=bakeWorldSurface("forest_loam",64,0,42),copy=m.albedo.slice();
 enrichGround("forest_loam",m,1);assert.deepEqual(m.albedo,copy);
 assert.throws(()=>enrichGround("bad",m,1));assert.throws(()=>enrichGround("forest_loam",m,0));
});
