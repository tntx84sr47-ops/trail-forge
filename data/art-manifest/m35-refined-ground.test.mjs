import test from "node:test";
import assert from "node:assert/strict";
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
for(const kind of ["root_fan","leaf_litter"])test(kind+" topology, UV counts and deterministic LOD",()=>{
 for(let seed=42;seed<74;seed++){
  const a=refinedGroundMesh(kind,seed,0),b=refinedGroundMesh(kind,seed,1);
  assert.ok(b.indices.length<a.indices.length);
  assert.deepEqual(a,refinedGroundMesh(kind,seed,0));
  for(const m of [a,b]){
   assert.equal(m.uv.length,m.positions.length/3*2);assert.equal(m.colors.length,m.positions.length);
   assert.ok([...m.positions,...m.uv,...m.colors].every(Number.isFinite));
   assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));
   assert.ok(m.colors.every(v=>v>=0&&v<=1));
   let volume=0,up=0,down=0;
   for(let i=0;i<m.indices.length;i+=3){
    const [p,q,r]=m.indices.slice(i,i+3).map(j=>m.positions.slice(j*3,j*3+3)),u=q.map((v,j)=>v-p[j]),v=r.map((v,j)=>v-p[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    assert.ok(Math.hypot(...n)>1e-10);volume+=(p[0]*n[0]+p[1]*n[1]+p[2]*n[2])/6;
    if(n[1]>0)up++;else if(n[1]<0)down++;
   }
   if(kind==="root_fan")assert.ok(volume>0);
   else assert.ok(up>down*10);
  }
 }
});
