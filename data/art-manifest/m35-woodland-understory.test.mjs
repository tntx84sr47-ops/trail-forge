import test from "node:test";
import assert from "node:assert/strict";
import {understoryMesh,carpetAt,buildUnderstory} from "./m35-woodland-understory.mjs";
import {compositionTerrain,compositionSignals} from "./m35-woodland-composition.mjs";
test("understory topology, deterministic geometry and finite bounded color",()=>{
 for(const kind of ["grass","fern","moss"])for(let seed=0;seed<64;seed++)for(const lod of [0,1]){
  const m=understoryMesh(kind,seed,lod);assert.deepEqual(m,understoryMesh(kind,seed,lod));assert.ok(m.positions.every(Number.isFinite));assert.ok(m.colors.every(v=>v>=0&&v<=1));assert.equal(m.positions.length,m.colors.length);
  for(let i=0;i<m.indices.length;i+=3){
   const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(Math.hypot(...cross)>1e-10);
  }
 }
});
test("understory retains base composition, obeys triangle caps and masks",()=>{
 for(let seed=42;seed<58;seed++)for(const budget of [0,1200,4200]){
  const a=buildUnderstory(seed,budget);assert.deepEqual(a,buildUnderstory(seed,budget));assert.equal(a.base.triangles,4738);assert.ok(a.triangles<=budget);assert.equal(a.totalTriangles,a.triangles+4738);
  for(const o of a.objects){assert.ok(compositionTerrain(o.x,o.z).clearance>=o.radius);assert.ok(!a.base.objects.some(b=>b.kind==="stone"&&Math.hypot(o.x-b.x,o.z-b.z)<b.radius+o.radius*.55));}
  for(let i=0;i<a.objects.length;i++)for(let j=0;j<i;j++){const a0=a.objects[i],b=a.objects[j];assert.ok(Math.hypot(a0.x-b.x,a0.z-b.z)>=(a0.radius+b.radius)*.68);}
 }
});
test("leaf carpet bounds and trail suppression",()=>{
 for(let i=0;i<81;i++)for(let j=0;j<81;j++){
  const x=(i-40)*.06,z=(j-40)*.06,a=carpetAt(x,z,42,.01);assert.ok([a.leaf,a.moss,a.relief,...a.color].every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  if(compositionSignals(x,z).trail===1){assert.equal(a.leaf,0);assert.equal(a.moss,0);}
 }
});

test("balanced allocation keeps all three families at low budgets",()=>{
 for(let seed=42;seed<58;seed++)for(const budget of [300,600,1200,2400,4200]){
  const a=buildUnderstory(seed,budget,"balanced");assert.ok(a.triangles<=budget);
  for(const kind of ["grass","fern","moss"])assert.ok(a.counts[kind]>0);
  assert.deepEqual(a,buildUnderstory(seed,budget,"balanced"));
  for(const o of a.objects)assert.ok(compositionTerrain(o.x,o.z).clearance>=o.radius);
 }
});
