import assert from 'node:assert/strict';
import {spatialWaterGltf} from './water-spatial-gltf.mjs';
import {appendPackedWater} from './water-packed-gltf.mjs';
import {appendWaterReview} from './golden-water-review.mjs';
import {waveSample,waveNormal} from './water-wave-model.mjs';
export function testWaterSpatial(encode,decode){
 let checks=0;const ok=v=>{checks++;assert.ok(v,'water spatial '+checks)};
 // Two triangles share a diagonal, but their centroids occupy different blocks.
 const mesh={p:[0,1,0,0,1,2,2,1,0,2,1,0,0,1,2,2,1,2],norm:Array.from({length:6},()=>[0,1,0]).flat(),uv:[0,0,0,1,1,0,1,0,0,1,1,1],col:Array.from({length:6},()=>[.2,.3,.4]).flat(),depth:[.2,.3,.4,.4,.3,.5],flow:[0,0,0,1,1,0,1,0,0,1,.6,.8],foam:[.1,.2,.3,.3,.2,.4],roughness:[.2,.3,.4,.4,.3,.5]};
 const base={asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]};
 const source=appendPackedWater(base,{lake:mesh,rivers:mesh},encode,appendWaterReview).doc,before=JSON.stringify(source);
 const a=spatialWaterGltf(source,{minX:0,maxX:2,minZ:0,maxZ:2},1,decode,encode);
 ok(JSON.stringify(source)===before);ok(a.chunks.length===4);ok(a.chunks.reduce((s,c)=>s+c.triangles,0)===4);
 const seen=new Map();
 for(const c of a.chunks){
  ok(c.vertices===3&&c.triangles===1);
  for(let i=0;i<c.vertices;i++){
   const p=c.p.slice(3*i,3*i+3),n=c.norm.slice(3*i,3*i+3),key=c.kind+':'+c.sourceVertices[i],row=a.doc.nodes.find(v=>v.name===c.name),pr=a.doc.meshes[row.mesh].primitives[0];
   const read=k=>{const ac=a.doc.accessors[pr.attributes[k]],v=a.doc.bufferViews[ac.bufferView],b=decode(a.doc.buffers[v.buffer].uri.split(',')[1]);return new DataView(b.buffer,b.byteOffset,b.byteLength)};
   const depth=read('_DEPTH').getFloat32(4*i,true),mask=read('_WATER_MASK'),sig=[mask.getUint8(i*4),mask.getUint8(i*4+1)];
   for(const t of [0,1,20]){const w=waveSample({x:p[0],z:p[2],time:t,depth,wind:.7,heading:.3,quality:6,footprint:.01});sig.push(...waveNormal(n,w));}
   if(seen.has(key))ok(JSON.stringify(sig)===seen.get(key));else seen.set(key,JSON.stringify(sig));
  }
 }
 ok(seen.size===8);
 return {checks};
}
console.log(JSON.stringify(testWaterSpatial(b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'base64'))));
