import test from "node:test";
import assert from "node:assert/strict";
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
import {prepareRefinedGround,rootSeamDiagnostic} from "./m35-refined-surface.mjs";
for(const kind of ["root_fan","leaf_litter"])test(kind+" prepared surface contract",()=>{
 for(let seed=42;seed<74;seed++)for(const lod of [0,1]){
  const raw=refinedGroundMesh(kind,seed,lod),m=prepareRefinedGround(kind,seed,lod);
  assert.equal(m.indices.length,raw.indices.length);
  assert.equal(m.positions.length,m.normals.length);assert.equal(m.positions.length,m.colors.length);
  assert.equal(m.uv.length,m.positions.length/3*2);
  assert.ok([...m.positions,...m.normals,...m.uv].every(Number.isFinite));
  assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));
  assert.deepEqual(m,prepareRefinedGround(kind,seed,lod));
  for(let i=0;i<m.normals.length;i+=3)assert.ok(Math.abs(Math.hypot(...m.normals.slice(i,i+3))-1)<1e-12);
  for(const [a,b] of m.seams){
   assert.deepEqual(m.normals.slice(a*3,a*3+3),m.normals.slice(b*3,b*3+3));
   assert.equal(m.uv[2*a],0);assert.equal(m.uv[2*b],1);
  }
  for(const cap of m.capRings){
   const n=m.normals.slice(cap.center*3,cap.center*3+3);
   for(const v of cap.vertices){
    assert.ok(m.uv.slice(v*2,v*2+2).every(x=>x>=0&&x<=1));
    const q=m.normals.slice(v*3,v*3+3);assert.ok(n.reduce((s,x,j)=>s+x*q[j],0)>.999999);
   }
  }
  if(kind==="root_fan"){
   assert.equal(m.seams.length,lod?15:50);
   assert.equal(m.capRings.length,lod?6:10);
   assert.ok(rootSeamDiagnostic(seed,lod).maxAfter<1e-9);
   assert.ok(m.capIndices.every(i=>!m.sideIndices.includes(i)));
  }else {assert.equal(m.capIndices.length,0);assert.deepEqual(m.indices,raw.indices);}
 }
});
