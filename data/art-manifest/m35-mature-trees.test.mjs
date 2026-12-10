import test from "node:test";
import assert from "node:assert/strict";
import {TREE_FORMS,TREE_SEASONS,matureTree} from "./m35-mature-trees.mjs";
test("seasonal wood invariance, foliage retention and geometry integrity",()=>{
 for(const kind of TREE_FORMS)for(let seed=0;seed<16;seed++)for(const lod of [0,1]){
  const summer=matureTree(kind,seed,lod,"summer");
  for(const season of TREE_SEASONS){
   const m=matureTree(kind,seed,lod,season);
   assert.deepEqual(m.woodIndices,summer.woodIndices);assert.deepEqual(m.positions.slice(0,m.woodVertexCount*3),summer.positions.slice(0,summer.woodVertexCount*3));assert.deepEqual(m.branches,summer.branches);
   assert.ok(m.positions.every(Number.isFinite));assert.ok(m.colors.every(x=>x>=0&&x<=1));assert.equal(m.uv.length,m.positions.length/3*2);
   assert.ok(m.leafIndices.length<=summer.leafIndices.length);
   if(kind==="spruce")assert.deepEqual(m.positions,summer.positions);
   else if(season==="winter")assert.equal(m.leafIndices.length,0);
   for(let i=0;i<m.indices.length;i+=3){
    const ids=m.indices.slice(i,i+3);assert.ok(ids.every(j=>Number.isInteger(j)&&j>=0&&j<m.positions.length/3));
    const [a,b,c]=ids.map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(Math.hypot(...n)>1e-10);
   }
  }
 }
});

test("reduced crown retains shared cluster coordinates and upper branch",()=>{
 for(const kind of TREE_FORMS)for(let seed=0;seed<32;seed++){
  const high=matureTree(kind,seed,0),low=matureTree(kind,seed,1);
  for(const c of low.clusters)assert.deepEqual(c,high.clusters.find(x=>x.id===c.id));
  assert.equal(Math.max(...low.clusters.map(x=>x.id)),Math.max(...high.clusters.map(x=>x.id)));
  assert.ok(low.indices.length<high.indices.length);
 }
});

test("fuller crown proxies preserve wood, counts and seasonal behavior",()=>{
 for(const kind of TREE_FORMS)for(let seed=0;seed<32;seed++)for(const lod of [0,1])for(const season of TREE_SEASONS){
  const a=matureTree(kind,seed,lod,season),b=matureTree(kind,seed,lod,season,"full");
  assert.deepEqual(a.indices,b.indices);assert.deepEqual(a.colors,b.colors);assert.deepEqual(a.uv,b.uv);
  assert.deepEqual(a.positions.slice(0,a.woodVertexCount*3),b.positions.slice(0,b.woodVertexCount*3));
  assert.ok(b.positions.every(Number.isFinite));
  if(!a.leafIndices.length)assert.deepEqual(a.positions,b.positions);
  else assert.notDeepEqual(a.positions,b.positions);
 }
});
