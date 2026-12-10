/** End-to-end offline package regression; no Godot or dependencies.
 * node data/art-manifest/m34-pbr-package-check.mjs
 */
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
import {exportSwatches} from './m34-pbr-export.mjs';
let count=0;const check=(v,m)=>{assert.ok(v,m);count++};
const mean=(a,c)=>a.reduce((s,v,i)=>s+(i%4===c?v:0),0)/(a.length/4)/255;
for(const id of Object.keys(SURFACES)){
 for(const size of [32,64,128,256])for(const grade of [0,2,4])for(const condition of [0,1]){
  const a=bakeMaterial(id,size,grade,42,condition),b=bakeMaterial(id,size,grade,42,condition);
  for(const k of ['albedo','normal','orm']){
   check(a[k].length===size*size*4,id+' size');
   check(a[k].every((v,i)=>v===b[k][i]),id+' deterministic');
   check(a[k].every((v,i)=>i%4!==3||v===255),id+' alpha');
  }
  let e=0;for(let i=0;i<a.normal.length;i+=4)e=Math.max(e,Math.abs(1-Math.hypot(a.normal[i]/127.5-1,a.normal[i+1]/127.5-1,a.normal[i+2]/127.5-1)));
  check(e<.015,id+' unit normals');
 }
 const cheap=bakeMaterial(id,128,0,42,1),fine=bakeMaterial(id,128,4,42,1),old=bakeMaterial(id,128,4,42,0);
 check(cheap.albedo.some((v,i)=>v!==fine.albedo[i]),id+' grade');
 check(old.albedo.some((v,i)=>v!==fine.albedo[i]),id+' condition');
 check(mean(cheap.orm,1)>=mean(fine.orm,1),id+' workmanship roughness');
 check(mean(old.orm,1)>=mean(fine.orm,1),id+' condition roughness');
}
function crc32(buf){let c=0xffffffff;for(const x of buf){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function readPNG(file,size,srgb,expected){
 const p=readFileSync(file);check(p.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'PNG magic');
 let off=8,head=false,s=false,ended=false;const idat=[];
 while(off<p.length){
  const n=p.readUInt32BE(off),tag=p.toString('ascii',off+4,off+8),data=p.subarray(off+8,off+8+n);
  check(off+12+n<=p.length,'PNG chunk bounds');
  check(crc32(p.subarray(off+4,off+8+n))===p.readUInt32BE(off+8+n),'PNG CRC '+tag);
  if(tag==='IHDR'){head=true;check(data.readUInt32BE(0)===size&&data.readUInt32BE(4)===size&&data[8]===8&&data[9]===6,'PNG RGBA dimensions');}
  if(tag==='sRGB')s=true;if(tag==='IDAT')idat.push(data);if(tag==='IEND')ended=true;off+=n+12;
 }
 check(head&&ended&&s===srgb,'PNG colour encoding');
 const raw=inflateSync(Buffer.concat(idat));check(raw.length===size*(size*4+1),'PNG inflated size');
 for(let y=0;y<size;y++){const start=y*(size*4+1);check(raw[start]===0,'PNG filter');check(raw.subarray(start+1,start+1+size*4).equals(Buffer.from(expected.subarray(y*size*4,(y+1)*size*4))),'PNG pixel roundtrip');}
}
const out=mkdtempSync(join(tmpdir(),'tf-m34-'));
try{
 const size=64,condition=.35,grade=2;
 const {gltf:g,rows,images}=exportSwatches(out,size,[grade],condition);
 check(rows.length===10&&images===30,'package counts');
 check(g.scenes.length===2&&g.scenes.every(s=>s.nodes.length===10),'matched scenes');
 const bin=readFileSync(join(out,'swatch.bin'));check(bin.length===g.buffers[0].byteLength,'binary length');
 for(const v of g.bufferViews)check(v.byteOffset%4===0&&v.byteOffset+v.byteLength<=bin.length,'buffer bounds');
 for(let i=0;i<4;i++){check(bin.readFloatLE(128+i*16+12)===-1,'UV V-down tangent handedness');}
 for(let i=0;i<rows.length;i++){
  const row=rows[i],a=g.nodes[g.scenes[0].nodes[i]],b=g.nodes[g.scenes[1].nodes[i]],m=g.materials[g.meshes[a.mesh].primitives[0].material],flat=g.materials[g.meshes[b.mesh].primitives[0].material];
  check(JSON.stringify(a.translation)===JSON.stringify(b.translation)&&JSON.stringify(a.scale)===JSON.stringify(b.scale),'matched geometry');
  check(m.pbrMetallicRoughness.metallicRoughnessTexture.index===m.occlusionTexture.index,'ORM reuse');
  check(!flat.normalTexture&&!flat.pbrMetallicRoughness.baseColorTexture,'flat baseline');
  const bake=bakeMaterial(row.id,size,grade,42,condition);
  for(const [k,j] of [['albedo',0],['normal',1],['orm',2]])readPNG(join(out,row.files[j]),size,k==='albedo',bake[k]);
 }
 const manifest=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8'));check(manifest.condition===condition&&manifest.gpuEstimateRGBA8MipBytes===10*size*size*16,'manifest');
}finally{rmSync(out,{recursive:true,force:true});}
console.log('M3.4 package:',count,'assertions passed');
