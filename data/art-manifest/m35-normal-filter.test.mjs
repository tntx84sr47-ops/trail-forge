import test from "node:test";
import assert from "node:assert/strict";
import {filterNormalRoughness} from "./m35-normal-filter.mjs";
import {makeSurfaceSampler,worldMaterial} from "./m35-world-sampling.mjs";
import {bakeWorldSurface,WORLD_SURFACES} from "./m35-world-pbr.mjs";
test("bounded monotone variance compensation and zero strength",()=>{
 for(let r=0;r<=100;r++)for(let l=0;l<=100;l++){
  const p=filterNormalRoughness([0,0,l/100],r/100);
  const q=filterNormalRoughness([0,0,l/100],r/100,0);
  assert.ok(p.roughness>=r/100-1e-12&&p.roughness<=1);
  assert.ok(Math.abs(q.roughness-r/100)<1e-12);
  assert.ok(Math.abs(Math.hypot(...p.normal)-1)<1e-12);
  if(l>0)assert.ok(p.roughness<=filterNormalRoughness([0,0,(l-1)/100],r/100).roughness+1e-12);
 }
 assert.throws(()=>filterNormalRoughness([0,0,NaN],.5));
 assert.throws(()=>filterNormalRoughness([0,0,1],-.1));
 assert.throws(()=>filterNormalRoughness([0,0,1],.5,2));
});
for(const [id,cfg] of Object.entries(WORLD_SURFACES))test(id+" dry/wet, repeat/multiscale, near/mid/far",()=>{
 for(const wet of [0,1]){
  const s=makeSurfaceSampler(bakeWorldSurface(id,64,wet,42),cfg.meters);
  for(const mode of ["repeat","multiscale"])for(const distance of [1,5,15]){
   const footprint=2*distance*Math.tan(Math.PI/6)/440;
   for(let i=0;i<100;i++){
    const x=i*.071-3,z=i*.083-4;
    const a=worldMaterial(s,x,z,footprint,42,mode),b=worldMaterial(s,x,z,footprint,42,mode+"-aa");
    assert.deepEqual(a.base,b.base);assert.equal(a.ao,b.ao);
    assert.ok(b.roughness>=a.roughness-1e-12&&b.roughness<=1);
    assert.ok(Math.abs(Math.hypot(...b.normal)-1)<1e-12);
    assert.ok(a.normal.every((v,j)=>Math.abs(v-b.normal[j])<1e-12));
   }
  }
 }
});
