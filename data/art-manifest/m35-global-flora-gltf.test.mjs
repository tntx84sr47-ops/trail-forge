import test from "node:test";
import assert from "node:assert/strict";
import {globalFloraGltf} from "./m35-global-flora-gltf.mjs";
import {GLOBAL_FLORA,globalPlant} from "./m35-global-flora.mjs";
test("portable geometry accessors reproduce original mesh and flex",()=>{
 const d=globalFloraGltf(42),b=Buffer.from(d.buffers[0].uri.split(",")[1],"base64");
 assert.equal(b.length,d.buffers[0].byteLength);assert.equal(d.meshes.length,12);
 for(let i=0;i<d.meshes.length;i++){
  const m=globalPlant(GLOBAL_FLORA[Math.floor(i/2)],42,i%2),p=d.meshes[i].primitives[0];
  for(const [name,src] of [["POSITION",m.positions],["TEXCOORD_0",m.uv],["COLOR_0",m.colors],["_FLEX",m.flex],["indices",m.indices]]){
   const a=d.accessors[name==="indices"?p.indices:p.attributes[name]],v=d.bufferViews[a.bufferView],w=a.componentType===5126?4:2;
   assert.equal(v.byteLength,src.length*w);assert.equal(v.byteOffset%4,0);
   for(let j=0;j<src.length;j++)assert.equal(w===4?b.readFloatLE(v.byteOffset+j*w):b.readUInt16LE(v.byteOffset+j*w),w===4?Math.fround(src[j]):src[j]);
  }
  const a=d.accessors[p.attributes.NORMAL],v=d.bufferViews[a.bufferView];
  for(let j=0;j<a.count;j++){const o=v.byteOffset+j*12;assert.ok(Math.abs(Math.hypot(b.readFloatLE(o),b.readFloatLE(o+4),b.readFloatLE(o+8))-1)<1e-6);}
 }
});
