import assert from 'node:assert/strict';
import {packCombinedNative,unpackCombinedNative} from './combined-native-compact.mjs';
export function testCompactNative(){
 let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m||'compact '+checks)};
 const kinds=['terrain','lake','rivers'],blocks=kinds.map((kind,material)=>{
  const b={name:kind+'_0_0',kind,material,min:[0,1,0],max:[2,1,2],positions:[0,1,0,0,1,2,2,1,0],normals:[0,1,0,0,1,0,0,1,0],colors:Array(9).fill(Math.fround(.3)),uv:[0,0,0,1,1,0],indices:[0,2,1]};
  if(kind!=='terrain'){b.depth=[.25,.5,.75];b.flow=[0,0,1,0,.5,.5];b.uv2=b.depth.flatMap((v,i)=>[v,Math.hypot(b.flow[i*2],b.flow[i*2+1])]);b.masks=[26,51,0,0,51,77,0,0,77,102,0,0];}return b;
 });
 const p={schema:1,reviewOnly:true,nativeAcceptance:false,coordinateSpace:'world XYZ, Y up; identity MeshInstance transform',winding:'Godot clockwise',materials:[{name:'relief'},{name:'lake'},{name:'rivers'}],blocks,stats:{nodes:3,triangles:3,byKind:{terrain:1,lake:1,rivers:1}},source:{test:true}};
 const {descriptor:d,binary:b}=packCombinedNative(p),round=unpackCombinedNative(d,b);
 assert.deepEqual(round,p);checks++;
 const repeat=packCombinedNative(round);assert.deepEqual(repeat.descriptor,d);checks++;assert.deepEqual(repeat.binary,b);checks++;
 ok(d.bytes===b.length&&d.bytes%4===0);ok(d.blocks.every(x=>Object.values(x.attrs).every(a=>a.offset%4===0)));
 for(const mut of [(d,b)=>d.blocks[0].attrs.normals.offset=0,(d,b)=>d.blocks[0].attrs.indices.format='u32',(d,b)=>d.blocks[1].name=d.blocks[0].name,(d,b)=>d.blocks[0].vertices++,(d,b)=>d.blocks[0].max[0]++,(d,b)=>d.bytes+=4,(d,b)=>b[d.blocks[1].attrs.masks.offset+2]=255,(d,b)=>new DataView(b.buffer).setUint16(d.blocks[0].attrs.indices.offset,99,true),(d,b)=>new DataView(b.buffer).setFloat32(d.blocks[0].attrs.positions.offset,NaN,true),(d,b)=>b[d.blocks[0].attrs.indices.offset+6]=1]){
  const x=JSON.parse(JSON.stringify(d)),y=b.slice();mut(x,y);let rejected=false;try{unpackCombinedNative(x,y)}catch{rejected=true}ok(rejected);
 }
 const bad=JSON.parse(JSON.stringify(p));bad.blocks[1].uv2[1]=.1;let rejected=false;try{packCombinedNative(bad)}catch{rejected=true}ok(rejected);
 return {checks};
}
console.log(JSON.stringify(testCompactNative()));
