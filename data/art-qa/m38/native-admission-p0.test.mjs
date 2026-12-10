// Regression for P0 native admission mismatch in the existing M38 minimal trial.
import assert from 'node:assert/strict';
import {combinedNativePayload} from './combined-native-payload.mjs';
import {packCombinedNative,unpackCombinedNative} from './combined-native-compact.mjs';
import {combineSpatialScene} from './spatial-scene-package.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
import {appendPackedWater} from './water-packed-gltf.mjs';
import {appendWaterReview} from './golden-water-review.mjs';
import {spatialWaterGltf} from './water-spatial-gltf.mjs';
export function testNativeAdmission(encode,decode){
 const p=[0,1,0,0,1,2,2,1,0],norm=[0,1,0,0,1,0,0,1,0],uv=[0,0,0,1,1,0],indices=[0,1,2],w={minX:0,maxX:2,minZ:0,maxZ:2};
 const terrain=terrainReviewGltf({meta:{waterLevel:0,hStep:.01}},{p,norm,uv,indices,step:'adaptive'},encode,{name:'Corridor_0_0'});
 terrain.nodes[0].extras={min:[0,1,0],max:[2,1,2],triangles:1};
 const mesh={p,norm,uv,col:[.2,.3,.4,.2,.3,.4,.2,.3,.4],depth:[.2,.3,.4],flow:[0,0,0,1,1,0],foam:[.1,.2,.3],roughness:[.2,.3,.4]};
 const source=appendPackedWater({asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]},{lake:mesh,rivers:mesh},encode,appendWaterReview).doc;
 const wet=spatialWaterGltf(source,w,2,decode,encode).doc;
 const {doc,rawBytes}=combineSpatialScene([{kind:'terrain',doc:terrain},{kind:'water',doc:wet}],decode,encode),expected={nodes:3,triangles:3,materials:3,rawBytes};
 const clean=combinedNativePayload(doc,decode,expected),packed=packCombinedNative(clean);
 let checks=0;const ok=v=>{checks++;assert.ok(v,'native admission '+checks);},equal=(a,b)=>{checks++;assert.deepEqual(a,b);};
 equal(unpackCombinedNative(packed.descriptor,packed.binary),clean);
 const clone=x=>JSON.parse(JSON.stringify(x)),max=Math.fround(3.4028234663852886e38);
 const reject=(fn,message)=>{checks++;assert.throws(fn,e=>e.message===message);};
 const mutate=(fn,message)=>{const d=clone(doc);fn(d);reject(()=>combinedNativePayload(d,decode,expected),message);};
 mutate(d=>d.meshes[0].primitives[0].material=1,'native material assignment');
 mutate(d=>d.materials[0].name='wrong','native material definition');
 mutate(d=>d.materials[0].pbrMetallicRoughness.roughnessFactor=.3,'native material definition');
 mutate(d=>d.materials[1].alphaMode='BLEND','native material features');
 mutate(d=>d.materials[1].pbrMetallicRoughness.baseColorFactor[0]=.5,'native material definition');
 mutate(d=>d.materials[2].normalTexture={index:0},'native material features');
 mutate(d=>{const node=d.nodes.find(n=>n.extras.reviewKind==='water'),a=d.accessors[d.meshes[node.mesh].primitives[0].attributes._FLOW],v=d.bufferViews[a.bufferView],bytes=decode(d.buffers[0].uri.split(',')[1]),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);dv.setFloat32(v.byteOffset,max,true);dv.setFloat32(v.byteOffset+4,max,true);d.buffers[0].uri='data:application/octet-stream;base64,'+encode(bytes);},'UV2 Float32 overflow');
 const bad=clone(clean),index=bad.blocks.findIndex(b=>b.kind!=='terrain');bad.blocks[index].flow[0]=max;bad.blocks[index].flow[1]=max;bad.blocks[index].uv2[1]=Math.hypot(max,max);
 ok(!Number.isFinite(Math.fround(bad.blocks[index].uv2[1])));reject(()=>packCombinedNative(bad),'UV2 Float32 overflow');
 const bytes=packed.binary.slice(),off=packed.descriptor.blocks[index].attrs.flow.offset,dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 dv.setFloat32(off,max,true);dv.setFloat32(off+4,max,true);reject(()=>unpackCombinedNative(packed.descriptor,bytes),'UV2 Float32 overflow');
 return {checks};
}
console.log(JSON.stringify(testNativeAdmission(b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'base64'))));
