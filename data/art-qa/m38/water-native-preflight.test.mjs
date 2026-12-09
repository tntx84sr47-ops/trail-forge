import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativeWaterShader} from './water-native-shader.mjs';
import {nativeWaterPayload} from './water-native-payload.mjs';
import {waveSample,WAVE_LAYERS} from './water-wave-model.mjs';
let checks=0;
const ok=x=>{checks++;assert.ok(x,'native preflight '+checks)};
const same=(a,b)=>{checks++;assert.deepEqual(a,b)};
const rejects=fn=>{checks++;assert.throws(fn)};
const near=(a,b,t=1e-7)=>ok(Math.abs(a-b)<=t);
function fixture(component=5123){
 const doc={asset:{version:'2.0'},nodes:[],meshes:[],buffers:[],bufferViews:[],accessors:[]};
 function put(values,type,componentType,count,normalized=false){
  const b=Buffer.alloc(values.length*({5121:1,5123:2,5125:4,5126:4}[componentType]));
  values.forEach((v,i)=>{if(componentType===5121)b.writeUInt8(v,i);else if(componentType===5123)b.writeUInt16LE(v,i*2);else if(componentType===5125)b.writeUInt32LE(v,i*4);else b.writeFloatLE(v,i*4)});
  const buffer=doc.buffers.push({byteLength:b.length,uri:'data:application/octet-stream;base64,'+b.toString('base64')})-1;
  const bufferView=doc.bufferViews.push({buffer,byteLength:b.length})-1;
  return doc.accessors.push({bufferView,type,componentType,count,...(normalized?{normalized:true}:{})})-1;
 }
 for(const kind of ['lake','rivers']){
  const at={POSITION:put([0,1,0,0,1,1,1,1,0],'VEC3',5126,3),NORMAL:put([0,1,0,0,1,0,0,1,0],'VEC3',5126,3),COLOR_0:put([.2,.3,.4,.2,.3,.4,.2,.3,.4],'VEC3',5126,3),TEXCOORD_0:put([0,0,0,1,1,0],'VEC2',5126,3),_DEPTH:put([.1,.2,.3],'SCALAR',5126,3),_FLOW:put([.3,.4,0,0,.6,.8],'VEC2',5126,3),_WATER_MASK:put([0,38,0,0,128,56,0,0,255,102,0,0],'VEC4',5121,3,true)};
  const mesh=doc.meshes.push({primitives:[{attributes:at,indices:put([0,1,2],'SCALAR',component,3)}]})-1;
  doc.nodes.push({name:kind+'_water_review',mesh});
 }
 return doc;
}
const decode=s=>Buffer.from(s,'base64');
for(const component of [5123,5125]){
 const d=fixture(component),before=JSON.stringify(d),r=nativeWaterPayload(d,decode);
 same(JSON.stringify(d),before);
 for(const k of ['lake','rivers']){
  const m=r.surfaces[k];same(m.indices,[0,2,1]);same(m.positions,[0,1,0,0,1,1,1,1,0]);same(m.masks,[0,38,0,0,128,56,0,0,255,102,0,0]);
  for(const [i,v] of [.1,.5,.2,0,.3,1].entries())near(m.uv2[i],v);
 }
}
for(const mutate of [d=>d.nodes[0].translation=[1,0,0],d=>d.nodes[0].name='wrong',d=>d.accessors[0].count=4,d=>d.accessors[0].byteOffset=4,d=>d.accessors[0].sparse={},d=>d.bufferViews[0].byteStride=16,d=>d.buffers[0].byteLength++,d=>d.buffers[0].uri='other',d=>d.accessors[6].normalized=false,d=>d.accessors[7].count=2,d=>d.accessors[7].componentType=5126]){
 const d=fixture();mutate(d);rejects(()=>nativeWaterPayload(d,decode));
}
const hashes={};
for(const n of [2,4,6]){
 const s=nativeWaterShader(n);same((s.match(/float phase=/g)||[]).length,n);ok(s.includes('review_enabled = false'));ok(s.includes('attributes_verified = false'));ok(!/\b(ALPHA|TIME|DEPTH|EMISSION)\s*=/.test(s));ok(!/hint_screen_texture|hint_depth_texture/.test(s));
 hashes[n]=createHash('sha256').update(s).digest('hex');
 for(let i=0;i<1024;i++){
  const depth=.05+(i%100)*.01,footprint=(i%60)*.01,wind=(i%11)*.1,x=i*.17,z=-i*.23,time=i*.031,heading=.7;
  const q=waveSample({x,z,time,depth,wind,heading,quality:n,footprint});ok(Number.isFinite(q.dx)&&Number.isFinite(q.dz));ok(q.active<=n);ok(Math.abs(q.height)<=q.amplitudeBound+1e-12);
  const bound=WAVE_LAYERS.slice(0,n).reduce((a,l)=>a+l.amplitude*2*Math.PI/l.wavelength,0);ok(Math.hypot(q.dx,q.dz)<=bound+1e-12);
 }
}
rejects(()=>nativeWaterShader(3));
console.log(JSON.stringify({checks,shaderSHA256:hashes,node:process.version,scope:'synthetic fixture and source generation; no Godot or GPU'},null,2));
