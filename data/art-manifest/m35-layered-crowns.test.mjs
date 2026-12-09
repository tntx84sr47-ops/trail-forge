import test from "node:test";
import assert from "node:assert/strict";
import {TREE_FORMS,matureTree} from "./m35-mature-trees.mjs";
import {layeredTree,crownAtlas} from "./m35-layered-crowns.mjs";
test("layered cards preserve wood and finite nondegenerate geometry",()=>{
 for(const kind of TREE_FORMS)for(let seed=0;seed<16;seed++)for(const lod of [0,1])for(const season of ["summer","winter"]){
  const a=matureTree(kind,seed,lod,season,"full"),m=layeredTree(kind,seed,lod,season);
  assert.deepEqual(m.positions.slice(0,m.woodVertexCount*3),a.positions.slice(0,a.woodVertexCount*3));assert.deepEqual(m.woodIndices,a.woodIndices);
  assert.equal(m.leafIndices.length,m.cards.length*12);assert.equal(m.uv.length,m.positions.length/3*2);
  assert.ok(m.positions.every(Number.isFinite));assert.ok(m.uv.every(v=>v>=0&&v<=1));
  if(kind!=="spruce"&&season==="winter")assert.equal(m.cards.length,0);
  for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10);}
 }
});
test("atlas transparency, deterministic coverage and winter retention",()=>{
 for(const kind of TREE_FORMS)for(const size of [32,64])for(const season of ["summer","autumn","winter"]){
  const a=crownAtlas(kind,size,42,season);assert.deepEqual(a,crownAtlas(kind,size,42,season));assert.equal(a.rgba.length,size*size*4);
  let n=0,clear=0;for(let i=3;i<a.rgba.length;i+=4){if(a.rgba[i]>=128)n++;if(!a.rgba[i])clear++;}
  assert.ok(clear>0);if(kind!=="spruce"&&season==="winter")assert.equal(n,0);else assert.ok(n>0);
 }
});

test("layered bounds enclose every new vertex",()=>{
 for(const kind of TREE_FORMS)for(let seed=0;seed<32;seed++)for(const lod of [0,1]){
  const m=layeredTree(kind,seed,lod);
  for(let i=0;i<m.positions.length;i+=3){assert.ok(Math.hypot(m.positions[i],m.positions[i+2])<=m.radius+1e-12);assert.ok(m.positions[i+1]<=m.height+1e-12);}
 }
});
