import test from "node:test";
import assert from "node:assert/strict";
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {scatterGroundDetails,DETAIL_PROFILES,DETAIL_KINDS} from "./m35-ground-detail-scatter.mjs";
for(const kind of DETAIL_KINDS)test(kind+" mesh finite, deterministic, nondegenerate, reduced LOD",()=>{
 for(let seed=42;seed<58;seed++){
  const meshes=[0,1].map(l=>groundDetailMesh(kind,seed,l));
  assert.ok(meshes[1].indices.length<meshes[0].indices.length);
  for(const m of meshes){
   assert.deepEqual(m,groundDetailMesh(kind,seed,m.lod));
   assert.ok(m.positions.every(Number.isFinite));assert.equal(m.colors.length,m.positions.length);
   assert.ok(m.colors.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
   assert.ok(m.indices.every(v=>Number.isInteger(v)&&v>=0&&v<m.positions.length/3));
   assert.equal(m.indices.length%3,0);
   const edges=new Map();
   for(let i=0;i<m.indices.length;i+=3){
    const [a,b,c]=m.indices.slice(i,i+3),p=[a,b,c].map(j=>m.positions.slice(j*3,j*3+3)),u=p[1].map((v,k)=>v-p[0][k]),v=p[2].map((v,k)=>v-p[0][k]);
    assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-9);
    for(const [x,y] of [[a,b],[b,c],[c,a]]){const key=[Math.min(x,y),Math.max(x,y)].join(":");const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);}
   }
   if(!m.doubleSided)assert.ok([...edges.values()].every(([count,dir])=>count===2&&dir===0));
  }
 }
});
for(const profile of Object.keys(DETAIL_PROFILES))test(profile+" stable partition, nested LOD, bounded density",()=>{
 const opt={profile,minX:-4.3,minZ:-3.1,maxX:5.9,maxZ:4.7,seed:42};
 const all=scatterGroundDetails(opt),a=scatterGroundDetails({...opt,maxX:.17}),b=scatterGroundDetails({...opt,minX:.17}),sort=a=>a.map(x=>x.id).sort();
 assert.deepEqual(sort(all),sort([...a,...b]));assert.equal(new Set(sort(all)).size,all.length);
 assert.deepEqual(all,scatterGroundDetails(opt));
 for(const lod of [1,2]){
  const sub=scatterGroundDetails({...opt,lod});
  assert.ok(sub.length<all.length);for(const p of sub){const q=all.find(x=>x.id===p.id);assert.ok(q);assert.deepEqual(p,{...q,lod:1});}
 }
 assert.ok(all.every(p=>p.x>=opt.minX&&p.x<opt.maxX&&p.z>=opt.minZ&&p.z<opt.maxZ));
 assert.equal(scatterGroundDetails({...opt,density:0}).length,0);
});
test("input guards",()=>{
 assert.throws(()=>groundDetailMesh("bad"));assert.throws(()=>groundDetailMesh("stone",42,3));
 assert.throws(()=>scatterGroundDetails({profile:"hammock",minX:0,minZ:0,maxX:100,maxZ:1}));
});
