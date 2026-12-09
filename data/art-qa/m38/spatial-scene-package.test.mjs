import assert from 'node:assert/strict';
import {combineSpatialScene} from './spatial-scene-package.mjs';
export function testCombinedSpatialScene(encode,decode){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'combined spatial '+checks)};
 const fixture=(name,mat,offset=0)=>{
  const a=Uint8Array.from([1,2,3,4,5,6]),b=Uint8Array.from([0,0,1,0,2,0]);
  return {asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1,material:0}]}],materials:[mat],buffers:[a,b].map(v=>({byteLength:v.length,uri:'data:application/octet-stream;base64,'+encode(v)})),bufferViews:[{buffer:0,byteOffset:offset,byteLength:6-offset,target:34962},{buffer:1,byteLength:6,target:34963}],accessors:[{bufferView:0,count:1,type:'SCALAR',componentType:5123},{bufferView:1,count:3,type:'SCALAR',componentType:5123}]};
 };
 const mat={name:'shared',pbrMetallicRoughness:{roughnessFactor:.5}},a=fixture('terrain',mat),b=fixture('water',mat);
 const parts=[{kind:'terrain',doc:a},{kind:'water',doc:b}],before=JSON.stringify(parts),out=combineSpatialScene(parts,decode,encode),d=out.doc;
 ok(JSON.stringify(parts)===before);ok(d.materials.length===1);ok(d.nodes.length===2&&d.meshes.length===2);ok(d.buffers.length===1&&out.rawBytes===32&&out.paddingBytes===8);
 ok(d.bufferViews.map(v=>v.byteOffset).join()==='0,8,16,24');ok(d.meshes[1].primitives[0].attributes.POSITION===2);ok(d.meshes[1].primitives[0].indices===3);ok(d.meshes[1].primitives[0].material===0);
 const bytes=decode(d.buffers[0].uri.split(',')[1]);for(const r of out.ranges){ok(r.offset%4===0);ok(bytes[r.offset+r.length]===0);}
 const other=fixture('water',{...mat,pbrMetallicRoughness:{roughnessFactor:.6}});ok(combineSpatialScene([parts[0],{kind:'water',doc:other}],decode,encode).doc.materials.length===2);
 for(const mutate of [d=>d.nodes[0].name='terrain',d=>d.nodes[0].translation=[1,0,0],d=>d.bufferViews[0].byteLength=7,d=>d.accessors[0].bufferView=9,d=>d.meshes[0].primitives[0].material=9,d=>d.scenes[0].nodes=[],d=>d.textures=[{}]]){
  const bad=fixture('water',mat);mutate(bad);let rejected=false;try{combineSpatialScene([parts[0],{kind:'water',doc:bad}],decode,encode)}catch{rejected=true}ok(rejected);
 }
 return {checks};
}
console.log(JSON.stringify(testCombinedSpatialScene(b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'base64'))));
