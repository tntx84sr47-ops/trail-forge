import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildBenchDetailKit} from "./m35-bench-detail-kit.mjs";
const audit=JSON.parse(readFileSync(new URL("../../docs/shots/m35-v11b2-market-bench.json",import.meta.url),"utf8"));
test("matched kit transforms, buffers and shared geometry",()=>{
 const g=buildBenchDetailKit(audit),{control:c,pbr:p,binary:b}=g;
 const read=i=>{const a=c.accessors[i],v=c.bufferViews[a.bufferView],n=a.type==="SCALAR"?1:Number(a.type.slice(3)),d=new DataView(b.buffer,b.byteOffset+v.byteOffset,v.byteLength),w=a.componentType===5126?4:2;
  assert.equal(v.byteOffset%4,0);assert.equal(v.byteLength,a.count*n*w);assert.ok(v.byteOffset+v.byteLength<=b.length);
  return Array.from({length:a.count*n},(_,i)=>w===4?d.getFloat32(i*w,true):d.getUint16(i*w,true));};
 assert.deepEqual(c.nodes,p.nodes);assert.equal(g.metrics.nodes,215);assert.equal(g.metrics.triangles,9596);assert.equal(g.metrics.uniqueMeshes,46);
 for(const [i,node] of c.nodes.entries()){
  const src=audit.results[0].placements[i],v=read(c.meshes[node.mesh].primitives[0].attributes.POSITION);
  for(let j=0;j<v.length;j+=3)for(let k=0;k<3;k++){
   const a=node.matrix[k]*v[j]+node.matrix[4+k]*v[j+1]+node.matrix[8+k]*v[j+2]+node.matrix[12+k]+c.extras.worldOrigin[k],e=src.position[k]+src.scale*(src.basis[0][k]*v[j]+src.basis[1][k]*v[j+1]+src.basis[2][k]*v[j+2]);
   assert.ok(Math.abs(a-e)<1e-10);
  }
 }
 for(const [i,m] of c.meshes.entries()){
  const a=m.primitives[0],q=p.meshes[i];assert.equal(read(a.indices).length,q.primitives.reduce((s,v)=>s+read(v.indices).length,0));
  for(const v of q.primitives){assert.equal(v.attributes.POSITION,a.attributes.POSITION);assert.equal(v.attributes.NORMAL,a.attributes.NORMAL);assert.ok(read(v.indices).every(j=>j<c.accessors[a.attributes.POSITION].count));}
 }
});
test("invalid placements fail instead of silently changing the audited geometry",()=>{
 const a=structuredClone(audit);a.results[0].placements[0].triangles++;
 assert.throws(()=>buildBenchDetailKit(a));
});
