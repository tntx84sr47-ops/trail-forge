import test from "node:test";
import assert from "node:assert/strict";
import {refinedTangentMesh} from "./m35-refined-tangent.mjs";
test("all refined variants have orthonormal tangent frames and welded seam tangents",()=>{
 let mirrored=0;
 for(const kind of ["root_fan","leaf_litter"])for(let seed=42;seed<74;seed++)for(const lod of [0,1]){
  const m=refinedTangentMesh(kind,seed,lod);
  assert.equal(m.tangents.length,m.positions.length/3*4);
  assert.equal(m.degenerate,0);assert.equal(m.mixed,0);mirrored+=m.mirrored;
  for(let i=0;i<m.positions.length/3;i++){
   const t=m.tangents.slice(i*4,i*4+3),n=m.normals.slice(i*3,i*3+3);
   assert.ok(Math.abs(Math.hypot(...t)-1)<1e-12);
   assert.ok(Math.abs(t.reduce((s,v,j)=>s+v*n[j],0))<1e-12);
   assert.ok(Math.abs(m.tangents[i*4+3])===1);
  }
  for(const [a,b] of m.seams)assert.deepEqual(m.tangents.slice(a*4,a*4+4),m.tangents.slice(b*4,b*4+4));
 }
 assert.ok(mirrored>0);
});
