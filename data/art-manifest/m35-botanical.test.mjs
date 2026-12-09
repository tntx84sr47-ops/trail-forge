import test from "node:test";
import assert from "node:assert/strict";
import {botanicalMesh,windBotanical,botanicalNormals} from "./m35-botanical.mjs";
test("botanical topology and rooted deformation",()=>{
 for(const kind of ["grass","fern"])for(let seed=0;seed<32;seed++)for(const lod of [0,1]){
  const m=botanicalMesh(kind,seed,lod);assert.deepEqual(m,botanicalMesh(kind,seed,lod));assert.equal(m.flex.length,m.positions.length/3);
  assert.equal(m.uv.length,m.flex.length*2);assert.ok(m.flex.every(v=>v>=0&&v<=1));assert.ok(m.positions.every(Number.isFinite));
  if(kind==="fern")assert.equal(m.parts.filter(p=>p.type==="rachis").length,lod?3:5);
  for(const time of [0,.73,1.6]){
   const w=windBotanical(m,time,[1,2],1,seed),n=botanicalNormals(w);
   assert.deepEqual(w.indices,m.indices);assert.deepEqual(w.uv,m.uv);
   for(let i=0;i<m.flex.length;i++){
    const d=Math.hypot(w.positions[i*3]-m.positions[i*3],w.positions[i*3+2]-m.positions[i*3+2]);
    assert.ok(d<=(kind==="grass"?.045:.028)*m.flex[i]+1e-12);assert.equal(w.positions[i*3+1],m.positions[i*3+1]);assert.ok(Math.abs(Math.hypot(...n.slice(i*3,i*3+3))-1)<1e-12);
    if(m.flex[i]===0)assert.equal(d,0);
   }
   for(let i=0;i<w.indices.length;i+=3){const [a,b,c]=w.indices.slice(i,i+3).map(j=>w.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(Math.hypot(...q)>1e-12);}
  }
  assert.deepEqual(windBotanical(m,1,[0,0],0).positions,m.positions);
 }
});
