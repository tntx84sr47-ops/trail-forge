// Existing Quaternius CC0 comparison assets only. No production overwrite.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=(b)=>createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
const [input,output]=process.argv.slice(2);assert(input&&output,'usage: node prepare-comparison.mjs INPUT_DIR NEW_OUTPUT_DIR');
assert(!fs.existsSync(output),'output directory must not exist');
const specs=[['Adventurer','1f7208c84d68a66527c12a1c541fcecb6d0e8953'],['Casual','f64c3d48148aef1e431abec40ae0cf33c1db93d5']];
function load([name,pin]){
 const bytes=fs.readFileSync(path.join(input,name+'.glb'));assert.equal(sha(bytes),pin);
 assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
 const n=bytes.readUInt32LE(12);assert.equal(bytes.toString('ascii',16,20),'JSON');const j=JSON.parse(bytes.toString('utf8',20,20+n));assert.equal(bytes.toString('ascii',24+n,28+n),'BIN\0');
 const bin=Buffer.from(bytes.subarray(28+n));assert.equal(bin.length,bytes.readUInt32LE(20+n));assert.equal(j.buffers.length,1);assert(!j.animations?.length);assert(!j.extensionsUsed?.length);
 return {name,pin,j,bin};
}
const assets=specs.map(load);
function accessor(a,id,type){const d=a.j.accessors[id],v=a.j.bufferViews[d.bufferView];assert.equal(d.type,type);assert(!d.sparse&&!d.normalized&&!v.byteStride);assert.equal(v.buffer,0);assert.equal(d.componentType,5126);const k={VEC3:3,VEC4:4,MAT4:16}[type];return {d,k,offset:(v.byteOffset??0)+(d.byteOffset??0),size:d.count*k*4};}
function floats(a,id,type){const x=accessor(a,id,type);return new Float32Array(a.bin.buffer,a.bin.byteOffset+x.offset,x.d.count*x.k);}
function joints(a,id){const d=a.j.accessors[id],v=a.j.bufferViews[d.bufferView];assert.equal(d.type,'VEC4');assert(!d.sparse&&!d.normalized&&!v.byteStride);const o=a.bin.byteOffset+(v.byteOffset??0)+(d.byteOffset??0);assert.equal(d.componentType,5123);return new Uint16Array(a.bin.buffer,o,d.count*4);}
function legParts(a){return a.j.meshes.filter(m=>m.name===a.name+'_Legs').flatMap(m=>m.primitives).map(p=>{const t=p.attributes;return {p:floats(a,t.POSITION,'VEC3'),w:floats(a,t.WEIGHTS_0,'VEC4'),j:joints(a,t.JOINTS_0)};});}
// All original donor skeletons must be exactly compatible, not merely similar names.
const reference=assets[0].j.skins[0];for(const a of assets)for(const s of a.j.skins){assert.deepEqual(s.joints,reference.joints);assert.deepEqual(floats(a,s.inverseBindMatrices,'MAT4'),floats(assets[0],reference.inverseBindMatrices,'MAT4'));}
const donors=[],targets=[];
for(const a of assets)for(const part of legParts(a))for(let i=0;i<part.p.length/3;i++){
 const v=Array.from(part.w.subarray(i*4,i*4+4));const js=Array.from(part.j.subarray(i*4,i*4+4));const xyz=Array.from(part.p.subarray(i*3,i*3+3));
 if(v.every(Number.isFinite)){assert(v.every(w=>w>=0)&&Math.abs(v.reduce((x,y)=>x+y,0)-1)<1e-5&&js.every(j=>j<51));donors.push({xyz,v,js});}
 else {assert.equal(a.name,'Adventurer');assert(v.every(Number.isNaN));targets.push({part,i,xyz});}
}
assert.equal(targets.length,1860);assert.equal(donors.length,3014);let maxDistance=0;
for(const t of targets){let best=Infinity,chosen;for(const d of donors){const x=t.xyz[0]-d.xyz[0],y=t.xyz[1]-d.xyz[1],z=t.xyz[2]-d.xyz[2];const distance=x*x+y*y+z*z;if(distance<best){best=distance;chosen=d;}}maxDistance=Math.max(maxDistance,Math.sqrt(best)*100);assert(Math.sqrt(best)*100<0.06);t.part.w.set(chosen.v,t.i*4);t.part.j.set(chosen.js,t.i*4);}
function write(a,suffix){let json=Buffer.from(JSON.stringify(a.j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const h=Buffer.alloc(28);h.write('glTF',0);h.writeUInt32LE(2,4);h.writeUInt32LE(h.length+json.length+a.bin.length,8);h.writeUInt32LE(json.length,12);h.write('JSON',16);h.writeUInt32LE(a.bin.length,20);h.write('BIN\0',24);const b=Buffer.concat([h.subarray(0,20),json,h.subarray(20),a.bin]);const file=a.name+suffix+'.glb';fs.writeFileSync(path.join(output,file),b);return {file,sha256:createHash('sha256').update(b).digest('hex'),gitBlob:sha(b),bytes:b.length};}
fs.mkdirSync(output,{recursive:true});const written=[write(assets[0],'-weights-review')];
for(const a of assets){
 const j=a.j;assert.deepEqual(j.scenes[0].nodes,[0]);const scaled=j.nodes[0].children;assert.equal(scaled.length,5);
 const done=new Set();function below(i){const n=j.nodes[i];assert(!n.matrix);if(n.translation)n.translation=n.translation.map(x=>x*100);for(const c of n.children??[])below(c);}
 for(const i of scaled){const n=j.nodes[i];assert.deepEqual(n.scale,[100,100,100]);assert((n.translation??[0,0,0]).every(x=>x===0));n.scale=[1,1,1];for(const c of n.children??[])below(c);}
 for(const mesh of j.meshes)for(const p of mesh.primitives){assert(!p.targets);const id=p.attributes.POSITION;if(done.has(id))continue;done.add(id);const xyz=floats(a,id,'VEC3');for(let i=0;i<xyz.length;i++)xyz[i]*=100;const acc=j.accessors[id];for(const key of ['min','max']){assert(acc[key]);acc[key]=[0,1,2].map(k=>{let v=key==='min'?Infinity:-Infinity;for(let i=k;i<xyz.length;i+=3)v=key==='min'?Math.min(v,xyz[i]):Math.max(v,xyz[i]);return v;});}}
 for(const skin of j.skins){const id=skin.inverseBindMatrices;if(done.has(id))continue;done.add(id);const m=floats(a,id,'MAT4');for(let i=0;i<m.length;i+=16){for(let k=12;k<15;k++)m[i+k]*=100;}}
 written.push(write(a,'-meter-review'));
}
console.log(JSON.stringify({source:specs,donors:donors.length,repaired:targets.length,maxDonorDistanceM:maxDistance,outputs:written},null,2));
