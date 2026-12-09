import test from "node:test";
import assert from "node:assert/strict";
import {tropicalTree} from "./m35-tropical-tree.mjs";
test("buttressed tree geometry, seams, vine anchors and LOD budgets",()=>{
 for(let seed=0;seed<32;seed++)for(const lod of [0,1]){
  const m=tropicalTree(seed,lod);assert.deepEqual(m,tropicalTree(seed,lod));assert.ok(m.positions.every(Number.isFinite));assert.equal(m.uv.length,m.positions.length/3*2);
  assert.ok(m.footprint>1.5);assert.ok(m.vines.length>0);assert.ok(m.height>10);assert.ok(m.indices.length/3<3000);
  for(const v of m.vines){assert.deepEqual(v.anchor,v.points[0]);assert.ok(m.branches.some(b=>JSON.stringify(b.end)===JSON.stringify(v.anchor)));for(let j=1;j<v.points.length;j++)assert.ok(v.points[j][1]<v.points[j-1][1]);}
  for(const [a,b] of m.seams)assert.deepEqual(m.positions.slice(a*3,a*3+3),m.positions.slice(b*3,b*3+3));
  for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3);assert.ok(ids.every(j=>j>=0&&j<m.positions.length/3));const [a,b,c]=ids.map(j=>m.positions.slice(j*3,j*3+3)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10);}
 }
});
