import assert from 'node:assert/strict';
import {appendPackedWater} from './water-packed-gltf.mjs';
import {appendWaterReview} from './golden-water-review.mjs';
export function testPackedGltf(encode,decode){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'packed glTF assertion '+checks)};
 const mesh={p:[0,1,0,0,1,1,1,1,0],uv:[0,0,0,1,1,0],col:[.2,.3,.4,.2,.3,.4,.2,.3,.4],depth:[.1,.2,.3],flow:[0,0,0,0,0,0],norm:[0,1,0,0,1,0,0,1,0],foam:[0,.5,1],roughness:[.15,.22,.4]};
 const base={asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]};
 const result={lake:mesh,rivers:mesh},a=appendPackedWater(base,result,encode,appendWaterReview);
 ok(base.scenes[0].nodes.length===0);
 for(const k of ['lake','rivers']){
  const node=a.doc.nodes.find(n=>n.name===k+'_water_review'),p=a.doc.meshes[node.mesh].primitives[0],ac=a.doc.accessors[p.attributes._WATER_MASK],v=a.doc.bufferViews[ac.bufferView],raw=decode(a.doc.buffers[v.buffer].uri.split(',')[1]);
  ok(ac.componentType===5121&&ac.normalized===true&&ac.type==='VEC4'&&v.byteStride===4);
  ok(ac.count===3&&raw.length===12&&a.sidecars[k].length===6);
  for(let i=0;i<3;i++){ok(raw[i*4]===Math.round(mesh.foam[i]*255));ok(raw[i*4+1]===Math.round(mesh.roughness[i]*255));ok(raw[i*4+2]===0&&raw[i*4+3]===0);ok(raw[i*4]===a.sidecars[k][i*2]&&raw[i*4+1]===a.sidecars[k][i*2+1]);}
 }
 let rejected=false;try{appendPackedWater(base,{lake:{...mesh,foam:[0,NaN,1]},rivers:mesh},encode,appendWaterReview)}catch{rejected=true}ok(rejected);
 return {checks};
}
console.log(JSON.stringify(testPackedGltf(b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'base64'))));
