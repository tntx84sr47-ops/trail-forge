import test from "node:test";
import assert from "node:assert/strict";
import {attachedBotanicalMesh,windBotanical,botanicalNormals} from "./m35-botanical-attached.mjs";
test("eight low grass blades retain the original 24 triangle cap",()=>{
 for(let seed=0;seed<64;seed++){
  const m=attachedBotanicalMesh("grass",seed,1);
  assert.equal(m.parts.length,8);assert.equal(m.indices.length/3,24);
  assert.deepEqual(m,attachedBotanicalMesh("grass",seed,1));
 }
});
test("fern anchors coincide at rest and in sampled wind poses",()=>{
 for(let seed=0;seed<64;seed++)for(const lod of [0,1]){
  const m=attachedBotanicalMesh("fern",seed,lod);
  assert.equal(m.attachments.length,lod?21:65);
  for(const [a,b] of m.attachments){assert.deepEqual(m.positions.slice(a*3,a*3+3),m.positions.slice(b*3,b*3+3));assert.equal(m.flex[a],m.flex[b]);}
  for(const time of [0,.25,.75,1.5,3.1]){
   const w=windBotanical(m,time,[2,3],1,seed),n=botanicalNormals(w);
   for(const [a,b] of m.attachments)assert.ok(Math.hypot(...w.positions.slice(a*3,a*3+3).map((x,j)=>x-w.positions[b*3+j]))<1e-12);
   for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(...n.slice(i,i+3))-1)<1e-12);
   for(let i=0;i<w.indices.length;i+=3){const [a,b,c]=w.indices.slice(i,i+3).map(j=>w.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(Math.hypot(...q)>1e-12);}
  }
 }
});
