import test from "node:test";
import assert from "node:assert/strict";
import {inflateSync} from "node:zlib";
import {buildTexturedRefinedGltf,encodeRefinedPng} from "./m35-refined-textured-gltf.mjs";
import {bakeRefinedMaterial,SURFACE_KINDS} from "./m35-refined-material.mjs";
test("PNG RGB samples and color space tags survive encoding",()=>{
 for(const kind of SURFACE_KINDS){
  const m=bakeRefinedMaterial(kind,64,42);
  for(const [i,map] of [m.albedo,m.normal,m.orm].entries()){
   const bytes=Buffer.from(encodeRefinedPng(64,64,map,i===0)),tags=[],idat=[];
   for(let p=8;p<bytes.length;){const n=bytes.readUInt32BE(p),tag=bytes.toString("ascii",p+4,p+8);tags.push(tag);if(tag==="IDAT")idat.push(bytes.subarray(p+8,p+8+n));p+=n+12;}
   assert.equal(tags.includes("sRGB"),i===0);const raw=inflateSync(Buffer.concat(idat));assert.equal(raw.length,64*193);
   for(let y=0;y<64;y++){assert.equal(raw[y*193],0);for(let x=0;x<64;x++)for(let c=0;c<3;c++)assert.equal(raw[y*193+1+x*3+c],map[(y*64+x)*4+c]);}
  }
 }
});
test("textured export has complete material links and tangent buffer ranges",()=>{
 const {doc}=buildTexturedRefinedGltf(32,42),bytes=Buffer.from(doc.buffers[0].uri.split(",")[1],"base64");
 assert.equal(bytes.length,doc.buffers[0].byteLength);assert.equal(doc.images.length,9);assert.equal(doc.textures.length,9);
 for(const [i,m] of doc.materials.entries()){
  const ids=[m.pbrMetallicRoughness.baseColorTexture.index,m.normalTexture.index,m.occlusionTexture.index];
  assert.deepEqual(ids,[i*3,i*3+1,i*3+2]);assert.equal(m.pbrMetallicRoughness.metallicRoughnessTexture.index,ids[2]);assert.equal(doc.textures[ids[0]].sampler,i?1:0);
 }
 for(const m of doc.meshes)for(const p of m.primitives){
  assert.ok(!("COLOR_0" in p.attributes));const a=doc.accessors[p.attributes.TANGENT],v=doc.bufferViews[a.bufferView];
  assert.equal(a.type,"VEC4");assert.equal(a.count,doc.accessors[p.attributes.POSITION].count);assert.equal(v.byteOffset%4,0);assert.equal(v.byteLength,a.count*16);assert.ok(v.byteOffset+v.byteLength<=bytes.length);
  for(let i=0;i<a.count;i++){const o=v.byteOffset+i*16;assert.ok(Math.abs(Math.hypot(bytes.readFloatLE(o),bytes.readFloatLE(o+4),bytes.readFloatLE(o+8))-1)<1e-6);assert.ok(Math.abs(bytes.readFloatLE(o+12))===1);}
 }
});
