import test from "node:test";
import assert from "node:assert/strict";
import {inflateSync} from "node:zlib";
import {bakeDetailMaterial,DETAIL_MATERIALS} from "./m35-detail-materials.mjs";
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
import {detailTangents,buildTexturedDetailGltf,detailPng} from "./m35-textured-detail-gltf.mjs";
for(const kind of DETAIL_MATERIALS)test(kind+" deterministic, nonmetal, normalized normals and PNG",()=>{
 for(const seed of [42,43])for(const size of [32,128]){
  const m=bakeDetailMaterial(kind,size,seed),b=bakeDetailMaterial(kind,size,seed);
  assert.deepEqual(m,b);let range=[255,0];
  for(let i=0;i<m.albedo.length;i+=4){
   assert.equal(m.orm[i+2],0);assert.equal(m.albedo[i+3],255);
   assert.ok(Math.abs(Math.hypot(...Array.from(m.normal.slice(i,i+3),x=>x/127.5-1))-1)<.008);
   range=[Math.min(range[0],m.albedo[i]),Math.max(range[1],m.albedo[i])];
  }
  assert.ok(range[1]-range[0]>10);
  for(const key of ["albedo","normal","orm"]){
   const png=detailPng(size,size,m[key],key==="albedo"),dv=new DataView(png.buffer,png.byteOffset,png.byteLength);
   let offset=8,parts=[],tag=false;while(offset<png.length){const len=dv.getUint32(offset),name=String.fromCharCode(...png.slice(offset+4,offset+8));if(name==="IDAT")parts.push(png.slice(offset+8,offset+8+len));if(name==="sRGB")tag=true;offset+=12+len;}
   assert.equal(tag,key==="albedo");const raw=inflateSync(parts[0]);assert.equal(raw.length,(size*4+1)*size);
   for(let y=0;y<size;y++){assert.equal(raw[y*(size*4+1)],0);assert.deepEqual(Array.from(raw.slice(y*(size*4+1)+1,(y+1)*(size*4+1))),Array.from(m[key].slice(y*size*4,(y+1)*size*4)));}
  }
 }
});
test("tangent frame and root seam continuity",()=>{
 for(const kind of ["root_fan","leaf_litter"])for(const lod of [0,1])for(let seed=42;seed<58;seed++){
  const m=prepareRefinedGround(kind,seed,lod),t=detailTangents(m);assert.equal(t.degenerate,0);assert.equal(t.fallback,0);
  for(let i=0;i<m.positions.length/3;i++){const a=t.tangents.slice(i*4,i*4+3),n=m.normals.slice(i*3,i*3+3);assert.ok(Math.abs(Math.hypot(...a)-1)<1e-9);assert.ok(Math.abs(a.reduce((s,v,j)=>s+v*n[j],0))<1e-9);assert.ok([-1,1].includes(t.tangents[i*4+3]));}
  for(const [a,b] of m.seams)assert.deepEqual(t.tangents.slice(a*4,a*4+4),t.tangents.slice(b*4,b*4+4));
 }
});
test("textured glTF references, map roles and UV attributes",()=>{
 const {doc:d,files,metrics}=buildTexturedDetailGltf(128,42);
 assert.equal(Object.keys(files).length,9);assert.equal(d.meshes.length,4);
 assert.ok(d.images.every(i=>files[i.uri]?.length>0));
 for(const m of d.meshes)for(const p of m.primitives){assert.equal(d.accessors[p.attributes.TANGENT].type,"VEC4");assert.equal(d.accessors[p.attributes.TEXCOORD_0].type,"VEC2");assert.ok(!Object.hasOwn(p.attributes,"COLOR_0"));}
 for(const m of d.materials){assert.equal(m.pbrMetallicRoughness.metallicRoughnessTexture.index,m.occlusionTexture.index);assert.ok(m.normalTexture.index!==m.pbrMetallicRoughness.baseColorTexture.index);}
 assert.ok(metrics.every(m=>m.degenerateUV===0&&m.fallbackTangents===0));
});
