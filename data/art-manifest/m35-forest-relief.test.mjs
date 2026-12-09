import test from "node:test";
import assert from "node:assert/strict";
import {forestHeight,terrainNormal,forestRay,forestFloor,trailCenter,forestReliefMetrics} from "./m35-forest-relief.mjs";
test("bounded terrain, normal and trail masks",()=>{
 assert.equal(forestHeight(0,0),0);
 for(let i=0;i<81;i++)for(let j=0;j<129;j++){
  const x=(i-40)*.25,z=j*.25,n=terrainNormal(x,z),f=forestFloor(x,z);
  assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);assert.ok(n[1]>=1/Math.hypot(1,.85));
  assert.ok([f.trail,f.leaf,f.moss,...f.base].every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  if(f.trail===1){assert.equal(f.leaf,0);assert.equal(f.moss,0);}
 }
 assert.equal(forestReliefMetrics().trailViolations,0);
});
test("downward rays reach the analytic surface without overshoot",()=>{
 for(let i=0;i<64;i++)for(let j=0;j<8;j++){
  const o=[(i-32)*.2,4,j*2],d=[.1*Math.sin(i),-.45-j*.08,.16],hit=forestRay(o,d);
  assert.ok(hit);assert.ok(hit.gap>=-1e-10&&hit.gap<=.001);assert.ok(Math.abs(hit.p[1]-forestHeight(hit.p[0],hit.p[2]))<=.001);
 }
 assert.equal(forestRay([0,4,0],[0,1,0]),null);
});
