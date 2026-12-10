import test from "node:test";
import assert from "node:assert/strict";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {makeSurfaceSampler,worldMaterial,blendWorldMaterials} from "./m35-world-sampling.mjs";
const delta=(a,b)=>a.base.reduce((sum,v,c)=>sum+Math.abs(v-b.base[c]),0)/3;
const footprint=d=>2*d*Math.tan(Math.PI/6)/440;
for(const [id,config] of Object.entries(WORLD_SURFACES))test(id+" metric sampling, periodicity, seam and distance",()=>{
 const s=makeSurfaceSampler(bakeWorldSurface(id,128,0,42),config.meters);
 let old=0,now=0,n=0;
 const std=[];
 for(const d of [1,5,15]){
  const values=[];
  for(let j=0;j<20;j++)for(let i=0;i<20;i++){
   const x=i*.49-4.5,z=j*.43-4.5,p=worldMaterial(s,x,z,footprint(d));
   assert.ok(Math.abs(Math.hypot(...p.normal)-1)<1e-12);
   assert.ok([...p.base,p.ao,p.roughness].every(v=>v>=0&&v<=1&&Number.isFinite(v)));
   values.push(p.base.reduce((a,b)=>a+b,0)/3);
   if(d===1){
    old+=delta(worldMaterial(s,x,z,footprint(d),42,"repeat"),worldMaterial(s,x+config.meters,z,footprint(d),42,"repeat"));
    now+=delta(p,worldMaterial(s,x+config.meters,z,footprint(d)));n++;
   }
  }
  const mean=values.reduce((a,b)=>a+b,0)/values.length;
  std.push(Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/values.length));
 }
 assert.ok(old/n<1e-10);
 assert.ok(now/n>.002);
 assert.ok(std[2]<=std[0]*1.02);
 for(let k=-2;k<=2;k++)for(let j=-10;j<=10;j++)for(const axis of [0,1]){
  const v=j*.29,p=axis?[v,k*4.3-1e-6]:[k*4.3-1e-6,v],q=axis?[v,k*4.3+1e-6]:[k*4.3+1e-6,v];
  const a=worldMaterial(s,...p,.01),b=worldMaterial(s,...q,.01);
  assert.ok(Math.max(...a.base.map((v,c)=>Math.abs(v-b.base[c])))<.0001);
 }
});
test("smooth transition, endpoints, linear colors and squared roughness",()=>{
 const a={base:[.2,.3,.4],normal:[0,0,1],ao:.5,roughness:.2},b={base:[.8,.7,.6],normal:[.6,0,.8],ao:1,roughness:.8};
 assert.equal(blendWorldMaterials(a,b,0),a);assert.equal(blendWorldMaterials(a,b,1),b);
 const m=blendWorldMaterials(a,b,.5);
 assert.ok(m.base.every(x=>Math.abs(x-.5)<1e-12));
 assert.ok(Math.abs(m.roughness-Math.sqrt(.34))<1e-12);
 assert.ok(Math.abs(Math.hypot(...m.normal)-1)<1e-12);
 assert.ok(delta(a,blendWorldMaterials(a,b,1e-6))<1e-10);
 assert.throws(()=>blendWorldMaterials(a,b,-1));
});
test("sampler input guards and large-footprint average",()=>{
 const maps=bakeWorldSurface("trail_clay",32,0,42),s=makeSurfaceSampler(maps,1);
 assert.throws(()=>makeSurfaceSampler(maps,0));
 assert.throws(()=>makeSurfaceSampler({...maps,orm:[]},1));
 assert.throws(()=>worldMaterial(s,0,0,0));
 assert.throws(()=>worldMaterial(s,NaN,0,1));
 assert.deepEqual(s.read(.1,.2,100),s.read(.9,.8,100));
});
