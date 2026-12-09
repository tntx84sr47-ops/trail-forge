import test from "node:test";
import assert from "node:assert/strict";
import {GLOBAL_FLORA,WORLD_FLORA_PROFILES,globalPlant,globalFloraPatch} from "./m35-global-flora.mjs";
test("six families produce deterministic finite nondegenerate meshes",()=>{
 for(const kind of GLOBAL_FLORA)for(let seed=0;seed<32;seed++)for(const lod of [0,1]){
  const m=globalPlant(kind,seed,lod);assert.deepEqual(m,globalPlant(kind,seed,lod));assert.ok(m.positions.every(Number.isFinite));assert.ok(m.colors.every(x=>x>=0&&x<=1));assert.equal(m.flex.length,m.positions.length/3);assert.equal(m.uv.length,m.flex.length*2);assert.ok(m.height>0);
  for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(Math.hypot(...q)>1e-12);}
 }
});
test("region recipes respect caps and selected families",()=>{
 for(const profile of Object.keys(WORLD_FLORA_PROFILES))for(let seed=42;seed<58;seed++)for(const cap of [0,1200,4800]){
  const p=globalFloraPatch(profile,seed,cap);assert.deepEqual(p,globalFloraPatch(profile,seed,cap));assert.ok(p.triangles<=cap);assert.equal(p.triangles,p.objects.reduce((s,o)=>s+o.triangles,0));assert.ok(p.objects.every(o=>WORLD_FLORA_PROFILES[profile].plants[o.kind]>0&&o.radius<=.70));
  if(cap===4800)assert.equal(p.objects.length,12);
  for(let i=0;i<p.objects.length;i++)for(let j=0;j<i;j++){const a=p.objects[i],b=p.objects[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=a.radius+b.radius);}
 }
});
