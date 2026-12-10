import assert from 'node:assert/strict';
import {compareAppearancePair,APPEARANCE_VERSION} from './appearance-scene-pair.mjs';
export function testAppearancePair(encode,decode){
 let checks=0;const ok=v=>{checks++;assert.ok(v,'appearance pair '+checks)};
 const raw=new Uint8Array(28),dv=new DataView(raw.buffer);
 for(let i=0;i<6;i++)dv.setFloat32(i*4,.25,true);
 raw.set([20,50,0,0],24);
 const a={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[{mesh:0,extras:{reviewKind:'terrain'}},{mesh:1,extras:{reviewKind:'water'}}],meshes:[{primitives:[{attributes:{COLOR_0:0},indices:3}]},{primitives:[{attributes:{COLOR_0:1,_WATER_MASK:2},indices:3}]}],materials:[],accessors:[{type:'VEC3',componentType:5126,count:1,bufferView:0},{type:'VEC3',componentType:5126,count:1,bufferView:1},{type:'VEC4',componentType:5121,count:1,normalized:true,bufferView:2},{count:3}],bufferViews:[{byteOffset:0,byteLength:12},{byteOffset:12,byteLength:12},{byteOffset:24,byteLength:4}],buffers:[{byteLength:28,uri:'data:application/octet-stream;base64,'+encode(raw)}],extras:{reviewOnly:true}};
 const b=JSON.parse(JSON.stringify(a));b.extras.appearanceVersion=APPEARANCE_VERSION;
 const changed=raw.slice();new DataView(changed.buffer).setFloat32(0,.5,true);new DataView(changed.buffer).setFloat32(12,.125,true);changed[25]=80;
 const set=(d,v)=>d.buffers[0].uri='data:application/octet-stream;base64,'+encode(v);
 set(b,changed);const s=compareAppearancePair(a,b,decode);ok(s.terrainColorVertices===1&&s.waterColorVertices===1&&s.roughnessVertices===1);ok(s.vertices===2&&s.triangles===2&&s.bytes===28);
 const reject=mut=>{const d=JSON.parse(JSON.stringify(b)),v=changed.slice();mut(d,v);set(d,v);let thrown=false;try{compareAppearancePair(a,d,decode)}catch{thrown=true}ok(thrown);};
 for(const k of [24,26,27])reject((d,v)=>v[k]^=1);
 reject((d,v)=>new DataView(v.buffer).setFloat32(0,NaN,true));
 reject((d,v)=>new DataView(v.buffer).setFloat32(12,1.1,true));
 reject(d=>d.nodes[0].mesh=1);
 reject(d=>d.extras.appearanceVersion='wrong');
 reject(d=>d.accessors[0].count=2);
 return {checks};
}
console.log(JSON.stringify(testAppearancePair(b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'base64'))));
