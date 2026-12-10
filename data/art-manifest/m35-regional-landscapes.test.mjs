import test from "node:test";
import assert from "node:assert/strict";
import {REGIONS,REGION_STYLE,buildRegion,regionHeight,regionNormal,regionRay,regionFloor,regionTrail} from "./m35-regional-landscapes.mjs";
test("regional composition is deterministic, bounded and distinct",()=>{
 for(const id of REGIONS)for(let seed=42;seed<50;seed++){
  const a=buildRegion(id,seed);assert.deepEqual(a,buildRegion(id,seed));assert.ok(a.triangles<=a.cap);assert.equal(a.triangles,a.objects.reduce((s,o)=>s+o.triangles,0));assert.ok(a.counts.tree>0&&a.counts.understory>0);
  for(const o of a.objects){assert.ok((Math.abs(o.x-regionTrail(id,o.z))-REGION_STYLE[id].trailWidth*.65)/1.03>=o.footprint+.06);assert.ok(o.radius>=o.footprint);}
 }
 const a=REGIONS.map(id=>buildRegion(id,42));assert.ok(a[2].counts.tree<a[1].counts.tree);assert.ok(a[0].objects.some(o=>o.kind==="fan_palm"));assert.ok(a[1].objects.some(o=>o.kind==="spruce"));assert.ok(a[2].objects.filter(o=>o.family==="tree").every(o=>o.kind==="acacia"));assert.ok(a[3].objects.filter(o=>o.family==="tree").every(o=>o.season==="autumn"));
});
test("terrain bounds, floor masks and sampled ray intersections",()=>{
 for(const id of REGIONS){
  assert.equal(regionHeight(id,0,0),0);
  for(let i=0;i<41;i++)for(let j=0;j<61;j++){
   const x=(i-20)*.5,z=j*.5,n=regionNormal(id,x,z),f=regionFloor(id,x,z);assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);assert.ok(n[1]>=1/Math.hypot(1,.85));assert.ok(f.trail>=0&&f.trail<=1&&f.cover>=0&&f.cover<=1);if(f.trail===1)assert.equal(f.cover,0);
  }
  for(let i=0;i<64;i++){const h=regionRay(id,[(i-32)*.25,4,i*.4],[.12,-.8,.21]);assert.ok(h&&h.gap>=-1e-10&&h.gap<=.001);}
 }
});

test("foreground candidate retains large scenery and budget",()=>{
 for(const id of REGIONS)for(let seed=42;seed<50;seed++){
  const a=buildRegion(id,seed),b=buildRegion(id,seed,43000,"foreground");assert.deepEqual(b,buildRegion(id,seed,43000,"foreground"));
  assert.deepEqual(a.objects.filter(o=>o.family!=="understory"),b.objects.filter(o=>o.family!=="understory"));
  assert.ok(b.triangles<=b.cap);assert.ok(b.counts.understory>0);
  for(const o of b.objects)assert.ok((Math.abs(o.x-regionTrail(id,o.z))-REGION_STYLE[id].trailWidth*.65)/1.03>=o.footprint+.06);
 }
});
