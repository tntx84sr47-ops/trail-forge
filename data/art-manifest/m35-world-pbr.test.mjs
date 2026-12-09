import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,readdir,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {inflateSync} from "node:zlib";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {exportWorldPbr,pngRGBA} from "./m35-world-export.mjs";

for(const id of Object.keys(WORLD_SURFACES))test(id+" dry/wet physically consistent",()=>{
 const s=128,d=bakeWorldSurface(id,s,0,42),w=bakeWorldSurface(id,s,1,42);
 assert.deepEqual(d,bakeWorldSurface(id,s,0,42));
 assert.notDeepEqual(d.albedo,bakeWorldSurface(id,s,0,43).albedo);
 assert.deepEqual(d.normal,w.normal);
 let rough=0,luma=0;
 for(let i=0;i<d.albedo.length;i+=4){
  for(const maps of [d,w]){
   assert.equal(maps.orm[i+2],0);
   for(const key of ["albedo","normal","orm"])assert.equal(maps[key][i+3],255);
   const v=[0,1,2].map(c=>maps.normal[i+c]/127.5-1);
   assert.ok(Math.abs(Math.hypot(...v)-1)<.014);
   assert.ok(v[2]>0);
  }
  assert.equal(d.orm[i],w.orm[i]);
  rough+=d.orm[i+1]-w.orm[i+1];
  for(let c=0;c<3;c++)luma+=d.albedo[i+c]-w.albedo[i+c];
 }
 assert.ok(rough>0&&luma>0);
 // Quantized seamless maps need not have identical first and last pixel centres.
 // Compare wrap-adjacent variation to ordinary neighbours, not duplicate pixels.
 for(const axis of [0,1]){
  let edge=0,inner=0;
  const idx=(u,v)=>4*(axis===0?v*s+u:u*s+v);
  for(let v=0;v<s;v++)for(let c=0;c<3;c++){
   edge+=Math.abs(d.albedo[idx(0,v)+c]-d.albedo[idx(s-1,v)+c]);
   for(let u=1;u<s;u++)inner+=Math.abs(d.albedo[idx(u,v)+c]-d.albedo[idx(u-1,v)+c]);
  }
  assert.ok(edge<=3*inner/(s-1),id+" wrap boundary axis "+axis);
 }
});
test("invalid requests rejected",()=>{
 for(const args of [["__proto__"],["nope"],["forest_loam",33],["forest_loam",2048],["forest_loam",32,-1],["forest_loam",32,NaN],["forest_loam",32,0,1.5]])assert.throws(()=>bakeWorldSurface(...args));
});
function chunks(p){let pos=8,out=[];assert.deepEqual([...p.subarray(0,8)],[137,80,78,71,13,10,26,10]);while(pos<p.length){const n=p.readUInt32BE(pos),type=p.toString("ascii",pos+4,pos+8);out.push([type,p.subarray(pos+8,pos+8+n)]);pos+=12+n;}assert.equal(pos,p.length);return out;}
test("PNG color spaces and exact byte round trip",()=>{
 const bytes=Uint8Array.from([0,1,2,255,253,254,255,255,64,128,192,255,20,30,40,255]);
 for(const srgb of [false,true]){
  const c=chunks(pngRGBA(2,bytes,srgb));
  assert.equal(c.some(([t])=>t==="sRGB"),srgb);
  const raw=inflateSync(c.find(([t])=>t==="IDAT")[1]);
  assert.deepEqual([...raw],[0,...bytes.slice(0,8),0,...bytes.slice(8)]);
 }
});
test("export complete material references and binary bounds",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"tf-m35-"));
 try{
  const manifest=await exportWorldPbr(dir,32,42),files=new Set(await readdir(dir)),g=JSON.parse(await readFile(join(dir,"swatches.gltf"),"utf8"));
  assert.equal(manifest.entries.length,12);assert.equal(files.size,33);assert.equal(g.materials.length,12);assert.equal(g.images.length,30);
  for(const e of manifest.entries)for(const f of Object.values(e.maps))assert.ok(files.has(f));
  for(const im of g.images)assert.ok(files.has(im.uri));
  const bin=await readFile(join(dir,g.buffers[0].uri));assert.equal(bin.length,g.buffers[0].byteLength);
  for(const v of g.bufferViews)assert.ok(v.byteOffset%4===0&&v.byteOffset+v.byteLength<=bin.length);
  for(let i=0;i<g.materials.length;i+=2){
   assert.equal(g.materials[i].normalTexture.index,g.materials[i+1].normalTexture.index);
   assert.notEqual(g.materials[i].pbrMetallicRoughness.baseColorTexture.index,g.materials[i+1].pbrMetallicRoughness.baseColorTexture.index);
  }
  const tangent=g.accessors[4],view=g.bufferViews[tangent.bufferView];
  assert.equal(tangent.type,"VEC4");for(let i=0;i<4;i++)assert.deepEqual([0,1,2,3].map(c=>bin.readFloatLE(view.byteOffset+i*16+c*4)),[1,0,0,-1]);
  for(const mesh of g.meshes)assert.equal(mesh.primitives[0].attributes.TANGENT,4);
  for(const m of g.materials){
   assert.ok(g.textures[m.normalTexture.index]);assert.equal(m.occlusionTexture.index,m.pbrMetallicRoughness.metallicRoughnessTexture.index);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
