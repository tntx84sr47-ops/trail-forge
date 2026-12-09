import test from "node:test";
import assert from "node:assert/strict";
import {buildRefinedSurfaceGltf} from "./m35-refined-surface-gltf.mjs";
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
test("V10.5 glTF embedded buffer, UV, normal and cap material contract",()=>{
 for(const seed of [42,73]){
  const {doc,metrics}=buildRefinedSurfaceGltf(seed),bytes=Buffer.from(doc.buffers[0].uri.split(",")[1],"base64");
  assert.equal(bytes.length,doc.buffers[0].byteLength);
  assert.equal(doc.nodes.length,4);assert.equal(doc.meshes.length,4);
  const read=i=>{
   const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],w=a.componentType===5126?4:2,c=a.type==="SCALAR"?1:Number(a.type.slice(3));
   assert.equal(v.byteOffset%4,0);assert.equal(a.count*c*w,v.byteLength);assert.ok(v.byteOffset+v.byteLength<=bytes.length);
   return Array.from({length:a.count*c},(_,j)=>w===4?bytes.readFloatLE(v.byteOffset+j*w):bytes.readUInt16LE(v.byteOffset+j*w));
  };
  for(let i=0;i<4;i++){
   const kind=i<2?"root_fan":"leaf_litter",lod=i%2,m=prepareRefinedGround(kind,seed,lod),mesh=doc.meshes[i];
   assert.equal(mesh.primitives.length,i<2?2:1);
   const p=mesh.primitives[0],attrs=p.attributes;
   for(const [key,values] of [["POSITION",m.positions],["NORMAL",m.normals],["COLOR_0",m.colors],["TEXCOORD_0",m.uv]])assert.deepEqual(read(attrs[key]),values.map(Math.fround));
   assert.deepEqual(read(p.indices),m.sideIndices);
   if(i<2){assert.equal(mesh.primitives[1].material,1);assert.deepEqual(read(mesh.primitives[1].indices),m.capIndices);}
   assert.equal(metrics[i].triangles,m.indices.length/3);
  }
 }
});
