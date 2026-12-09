import test from "node:test";
import assert from "node:assert/strict";
import {livingGroundMesh,LEAF_FORMS,leafHalfWidth} from "./m35-living-ground.mjs";
import {buildRefinedTangents} from "./m35-refined-tangent.mjs";
test("living ground mesh topology, UV frames and nested anatomy",()=>{
 for(let seed=0;seed<64;seed++)for(const kind of ["root_fan","leaf_litter"]){
  const near=livingGroundMesh(kind,seed,0),low=livingGroundMesh(kind,seed,1);
  assert.deepEqual(near,livingGroundMesh(kind,seed,0));
  for(const m of [near,low]){
   assert.ok(m.indices.length/3<=(kind==="root_fan"?(m.lod?150:900):(m.lod?48:576)));
   assert.equal(m.positions.length,m.normals.length);assert.equal(m.uv.length,m.positions.length/3*2);
   assert.ok([...m.positions,...m.normals,...m.uv,...m.colors].every(Number.isFinite));
   assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));
   const t=buildRefinedTangents(m);assert.equal(t.degenerate,0);assert.equal(t.mixed,0);
   for(let i=0;i<m.normals.length;i+=3){const n=m.normals.slice(i,i+3),q=t.tangents.slice(i/3*4,i/3*4+3);assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);assert.ok(Math.abs(n.reduce((s,v,j)=>s+v*q[j],0))<1e-12);}
   let vol=0;
   for(let i=0;i<m.indices.length;i+=3){
    const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    assert.ok(Math.hypot(...n)>1e-12);vol+=a.reduce((s,x,j)=>s+x*n[j],0)/6;
    if(kind==="leaf_litter")assert.ok(n[1]>0);
   }
   if(kind==="root_fan"){
    assert.ok(vol>0);
    for(const b of m.branches){assert.ok(b.end[1]+b.tipRadius*1.1<0);assert.ok(b.tipRadius/b.radius<.03);if(b.parent>=0)assert.ok(b.radius<b.parentRadius);}
    for(const [a,b] of m.seams)assert.deepEqual(t.tangents.slice(a*4,a*4+4),t.tangents.slice(b*4,b*4+4));
   }else assert.equal(new Set(m.leaves.map(l=>l.form)).size,4);
  }
  if(kind==="root_fan")assert.deepEqual(low.branches,near.branches.slice(0,3));
  else assert.deepEqual(low.leaves.map(({form,len,width,age})=>({form,len,width,age})),near.leaves.slice(0,4).map(({form,len,width,age})=>({form,len,width,age})));
 }
});
test("four distinct bounded leaf profiles and exact tips",()=>{
 const profiles=LEAF_FORMS.map(form=>Array.from({length:101},(_,i)=>leafHalfWidth(form,i/100)));
 for(const p of profiles){assert.equal(p[0],0);assert.equal(p[100],0);assert.ok(p.every(v=>v>=0&&v<=1.1));}
 for(let i=0;i<profiles.length;i++)for(let j=0;j<i;j++)assert.ok(profiles[i].some((v,k)=>Math.abs(v-profiles[j][k])>.1));
});
