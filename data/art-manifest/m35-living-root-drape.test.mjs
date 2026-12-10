import test from "node:test";
import assert from "node:assert/strict";
import {drapeLivingRoot} from "./m35-living-root-drape.mjs";
import {rootEndVertexIds} from "./m35-living-root-fit.mjs";
const candidate={id:"root",x:0,z:0,yaw:.4,scale:1,meshSeed:42,lod:0};
const sample=(x,z)=>({height:2+.13*x+.07*z+.045*Math.sin(4*x)*Math.sin(4*z),blocked:false,waterDepth:0,clearance:10});
test("bounded drape preserves burial, topology, UVs and orthogonal frames",()=>{
 for(let seed=0;seed<32;seed++)for(const lod of [0,1]){
  const p={...candidate,meshSeed:seed,lod,yaw:seed*.27},a=drapeLivingRoot(p,sample);
  assert.ok(a.accepted);assert.ok(a.worstStretch<=1.55);assert.ok(a.maxDisplacement<=.09);
  const m=a.mesh;assert.equal(a.triangles,lod?150:800);
  for(let i=0;i<m.positions.length;i+=3){
   const n=m.normals.slice(i,i+3),t=m.tangents.slice(i/3*4,i/3*4+3);
   assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);assert.ok(Math.abs(Math.hypot(...t)-1)<1e-12);assert.ok(Math.abs(n.reduce((s,v,j)=>s+v*t[j],0))<1e-12);
  }
  for(const id of rootEndVertexIds(m)){const [x,y,z]=m.positions.slice(id*3,id*3+3);assert.ok(sample(x+a.position[0],z+a.position[2]).height-y-a.position[1]>=.006);}
  for(const [a,b] of m.seams){assert.deepEqual(m.positions.slice(a*3,a*3+3),m.positions.slice(b*3,b*3+3));assert.deepEqual(m.tangents.slice(a*4,a*4+4),m.tangents.slice(b*4,b*4+4));}
 }
});
test("unsafe drapes fail closed",()=>{
 assert.equal(drapeLivingRoot(candidate,sample,{maxCorrection:0}).reason,"correction");
 assert.equal(drapeLivingRoot(candidate,sample,{maxEdgeStretch:1}).reason,"stretch");
 assert.equal(drapeLivingRoot(candidate,(x,z)=>({...sample(x,z),blocked:true})).reason,"mask");
 assert.equal(drapeLivingRoot(candidate,(x,z)=>({...sample(x,z),height:2*x})).reason,"slope");
});
