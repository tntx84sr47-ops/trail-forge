import assert from 'node:assert/strict';
import {combinedNativePayload} from './combined-native-payload.mjs';
import {combineSpatialScene} from './spatial-scene-package.mjs';
import {terrainReviewGltf} from './golden-landscape-review.mjs';
import {appendPackedWater} from './water-packed-gltf.mjs';
import {appendWaterReview} from './golden-water-review.mjs';
import {spatialWaterGltf} from './water-spatial-gltf.mjs';
export function testCombinedNative(encode,decode){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'native '+checks)};
 const p=[0,1,0,0,1,2,2,1,0],norm=[0,1,0,0,1,0,0,1,0],uv=[0,0,0,1,1,0],indices=[0,1,2],w={minX:0,maxX:2,minZ:0,maxZ:2};
 const terrain=terrainReviewGltf({meta:{waterLevel:0,hStep:.01}},{p,norm,uv,indices,step:'adaptive'},encode,{name:'Corridor_0_0'});
 terrain.nodes[0].extras={min:[0,1,0],max:[2,1,2],triangles:1};
 const mesh={p,norm,uv,col:[.2,.3,.4,.2,.3,.4,.2,.3,.4],depth:[.2,.3,.4],flow:[0,0,0,1,1,0],foam:[.1,.2,.3],roughness:[.2,.3,.4]};
 const base={asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]};
 const source=appendPackedWater(base,{lake:mesh,rivers:mesh},encode,appendWaterReview).doc;
 const water=spatialWaterGltf(source,w,2,decode,encode).doc;
 const combined=combineSpatialScene([{kind:'terrain',doc:terrain},{kind:'water',doc:water}],decode,encode),d=combined.doc,expected={nodes:3,triangles:3,materials:3,rawBytes:combined.rawBytes};
 const before=JSON.stringify(d),out=combinedNativePayload(d,decode,expected);
 ok(JSON.stringify(d)===before);ok(out.blocks.length===3);ok(out.stats.triangles===3);
 for(const b of out.blocks){
  ok(b.indices.join()==='0,2,1');ok(b.positions.join()===p.join());ok(b.normals.join()===norm.join());ok(b.uv.join()===uv.join());
  if(b.kind!=='terrain'){ok(b.masks.join()==='26,51,0,0,51,77,0,0,77,102,0,0');ok(b.flow.join()===mesh.flow.join());ok(b.uv2[1]===0&&b.uv2[3]===1&&b.uv2[5]===1);}
 }
 const reject=(mut)=>{const x=JSON.parse(before);mut(x);let thrown=false;try{combinedNativePayload(x,decode,expected)}catch{thrown=true}ok(thrown);};
 for(const mut of [x=>x.extras.nativeAcceptance=true,x=>x.scenes[0].nodes[1]=0,x=>x.nodes[1].translation=[1,0,0],x=>x.nodes[0].extras.max[1]+=1,x=>x.bufferViews[0].byteOffset=1,x=>x.bufferViews[0].byteLength+=4,x=>x.accessors[1].bufferView=x.accessors[0].bufferView,x=>x.meshes[0].primitives[0].material=99,x=>delete x.meshes[0].primitives[0].attributes.NORMAL,x=>x.nodes[0].extras.triangles=2,x=>x.extras.inventory[0].name='wrong'])reject(mut);
 return {checks};
}
console.log(JSON.stringify(testCombinedNative(b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'base64'))));
