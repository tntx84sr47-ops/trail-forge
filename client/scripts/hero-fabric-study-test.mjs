import assert from 'node:assert/strict';
import {fabricSample,fabricMaps,fabricRepeat} from '../src/render/gfx/hero-fabric-study.mjs';
let periodic=0,texels=0,maxPeriodic=0,minR=255,maxR=0;
for(const kind of ['linen','twill']){
 for(let y=0;y<33;y++)for(let x=0;x<33;x++){
  const u=x/33,v=y/33,s=fabricSample(kind,u,v);
  for(const t of [fabricSample(kind,u+1,v),fabricSample(kind,u,v+1)])for(const key of ['h','tone','rough'])maxPeriodic=Math.max(maxPeriodic,Math.abs(s[key]-t[key]));
  periodic++;
 }
 for(const size of [128,256]){
  const m=fabricMaps(kind,size);assert.equal(m.albedo.length,size*size*4);
  for(let i=0;i<m.albedo.length;i+=4){const n=[0,1,2].map(k=>m.normal[i+k]/255*2-1);assert.ok(Math.abs(Math.hypot(...n)-1)<.008);assert.equal(m.normal[i+3],255);assert.equal(m.albedo[i+3],255);assert.equal(m.roughness[i+3],255);minR=Math.min(minR,m.roughness[i]);maxR=Math.max(maxR,m.roughness[i]);texels++;}
 }
}
assert.ok(maxPeriodic<1e-10);assert.deepEqual(fabricRepeat(1.15,.62),[18,10]);assert.deepEqual(fabricRepeat(.39,.65),[6,10]);assert.deepEqual(fabricRepeat(.53,.85),[8,13]);assert.deepEqual(fabricRepeat(1.08,.27),[17,4]);
console.log({periodic,texels,maxPeriodic,minR,maxR});
