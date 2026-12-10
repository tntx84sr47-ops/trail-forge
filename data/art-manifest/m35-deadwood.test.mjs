import test from "node:test";
import assert from "node:assert/strict";
import {DEADWOOD_FORMS,deadwoodMesh} from "./m35-deadwood.mjs";
test("deadwood mesh determinism, bounds, seams and nondegenerate triangles",()=>{
 for(const kind of DEADWOOD_FORMS)for(let seed=0;seed<32;seed++)for(const lod of [0,1]){
  const m=deadwoodMesh(kind,seed,lod);assert.deepEqual(m,deadwoodMesh(kind,seed,lod));assert.equal(m.uv.length,m.positions.length/3*2);
  assert.ok(m.positions.every(Number.isFinite));assert.equal(m.indices.length,m.barkIndices.length+m.cutIndices.length+m.innerIndices.length);
  for(const [a,b] of m.seams)assert.deepEqual(m.positions.slice(a*3,a*3+3),m.positions.slice(b*3,b*3+3));
  for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3);assert.ok(ids.every(j=>Number.isInteger(j)&&j>=0&&j<m.positions.length/3));const [a,b,c]=ids.map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10);}
  if(kind==="hollow_stump"){assert.ok(m.parts[0].depth>.4);assert.ok(m.innerIndices.length>0);}else assert.equal(m.innerIndices.length,0);
 }
});
