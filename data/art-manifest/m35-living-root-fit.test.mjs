import test from "node:test";
import assert from "node:assert/strict";
import {fitLivingRoot,rootEndVertexIds} from "./m35-living-root-fit.mjs";
import {livingGroundMesh} from "./m35-living-ground.mjs";
const p={id:"root",x:0,z:0,yaw:.6,scale:1,meshSeed:42,lod:0};
const terrain=(height,mask=()=>false,clearance=()=>10)=>(x,z)=>({height:height(x,z),blocked:mask(x,z),waterDepth:0,clearance:clearance(x,z)});
test("planar roots retain ground datum and buried caps, not minimum vertex lift",()=>{
 for(let seed=0;seed<64;seed++)for(const lod of [0,1])for(const slope of [0,.18,-.3]){
  const q={...p,meshSeed:seed,lod,scale:.75+(seed%4)*.25,yaw:seed*.31};
  const sample=terrain((x,z)=>2+slope*x+.1*z),a=fitLivingRoot(q,sample);
  assert.ok(a.accepted);assert.equal(a.position[1],2);assert.ok(a.minEndDepth>=.006);assert.ok(a.maxExposure>=.005);assert.ok(a.maxError<1e-12);
  const m=livingGroundMesh("root_fan",seed,lod),ends=new Set(rootEndVertexIds(m));let depth=Infinity;
  for(let i=0;i<m.positions.length/3;i++){
   const v=m.positions.slice(i*3,i*3+3).map(x=>x*q.scale),world=a.position.map((x,j)=>x+v.reduce((s,x,k)=>s+x*a.basis[k][j],0));
   if(ends.has(i))depth=Math.min(depth,sample(world[0],world[2]).height-world[1]);
  }
  assert.ok(Math.abs(depth-a.minEndDepth)<1e-12);assert.ok(a.legacyMinEndDepth<=a.minEndDepth);
  assert.deepEqual(a,fitLivingRoot(q,sample));
 }
});
test("safety masks, slope, curvature, exposed tips and buried roots are rejected",()=>{
 assert.equal(fitLivingRoot(p,terrain(()=>0,()=>true)).reason,"mask");
 assert.equal(fitLivingRoot(p,terrain(()=>0,()=>false,()=>.01)).reason,"mask");
 assert.equal(fitLivingRoot(p,terrain((x)=>2*x)).reason,"slope");
 assert.equal(fitLivingRoot(p,terrain((x,z)=>x*x+z*z)).reason,"relief");
 assert.equal(fitLivingRoot(p,terrain(()=>0),{minEndBurial:.2}).reason,"exposed_end");
 assert.equal(fitLivingRoot(p,terrain(()=>0),{minExposure:.5}).reason,"buried");
 assert.equal(fitLivingRoot(p,(x,z)=>({height:0,blocked:false,waterDepth:x>0?.01:0,clearance:10})).reason,"mask");
 assert.throws(()=>fitLivingRoot({...p,scale:0},terrain(()=>0)));
});
