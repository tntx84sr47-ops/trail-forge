import test from "node:test";
import assert from "node:assert/strict";
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster,CLUSTER_KINDS} from "./m35-ground-cluster.mjs";
import {vertexNormals,buildGroundClusterGltf} from "./m35-ground-cluster-gltf.mjs";
function volume(m){let v=0;for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3).map(k=>m.positions.slice(k*3,k*3+3));v+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}return v;}
test("closed detail winding",()=>{for(const k of ["stone","root","twig"])for(let s=42;s<74;s++)for(let l=0;l<2;l++)assert.ok(volume(groundDetailMesh(k,s,l))>0);});
for(const kind of CLUSTER_KINDS)test(kind+" deterministic nested clusters and valid normals",()=>{
 for(let s=42;s<74;s++){
  const a=groundCluster(kind,s,0),b=groundCluster(kind,s,1);
  assert.deepEqual(a,groundCluster(kind,s,0));assert.ok(b.indices.length<a.indices.length);
  assert.deepEqual(b.parts.map(x=>x.type),a.parts.slice(0,b.parts.length).map(x=>x.type));
  for(const m of [a,b]){assert.ok(m.positions.every(Number.isFinite));assert.equal(m.colors.length,m.positions.length);
   assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));
   const n=vertexNormals(m);for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(...n.slice(i,i+3))-1)<1e-9);
  }
 }
});
test("self-contained glTF actual binary bounds, index ranges and normalized normals",()=>{
 const {doc:d}=buildGroundClusterGltf(),raw=Buffer.from(d.buffers[0].uri.split(",")[1],"base64"),dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 assert.equal(raw.length,d.buffers[0].byteLength);assert.equal(d.meshes.length,20);
 for(const v of d.bufferViews){assert.equal(v.byteOffset%4,0);assert.ok(v.byteOffset+v.byteLength<=raw.length);}
 for(const m of d.meshes){const p=m.primitives[0],pos=d.accessors[p.attributes.POSITION],norm=d.accessors[p.attributes.NORMAL],color=d.accessors[p.attributes.COLOR_0],idx=d.accessors[p.indices];
  assert.equal(pos.count,norm.count);assert.equal(pos.count,color.count);assert.equal(idx.count%3,0);
  const read=(a,i)=>dv.getFloat32(d.bufferViews[a.bufferView].byteOffset+i*4,true);
  for(let i=0;i<pos.count;i++){for(let c=0;c<3;c++){const v=read(pos,i*3+c);assert.ok(v>=pos.min[c]&&v<=pos.max[c]);assert.ok(read(color,i*3+c)>=0&&read(color,i*3+c)<=1);}assert.ok(Math.abs(Math.hypot(...[0,1,2].map(c=>read(norm,i*3+c)))-1)<1e-6);}
  for(let i=0;i<idx.count;i++)assert.ok(dv.getUint16(d.bufferViews[idx.bufferView].byteOffset+i*2,true)<pos.count);
 }
});
