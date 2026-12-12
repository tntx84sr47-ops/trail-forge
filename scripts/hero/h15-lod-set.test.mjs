import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {checkSet} from './h15-lod-set.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
function glb(n,names=['blink']){
 const j={asset:{version:'2.0'},buffers:[{byteLength:4}],nodes:[{mesh:0,skin:0},{}],skins:[{joints:[1]}],accessors:[{count:n},{count:n},{count:n},{count:n*3}],meshes:[{extras:{targetNames:names},primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2},indices:3,targets:names.map(()=>({POSITION:0}))}]}]};
 let a=Buffer.from(JSON.stringify(j));a=Buffer.concat([a,Buffer.alloc((4-a.length%4)%4,32)]);const h=Buffer.alloc(20),b=Buffer.alloc(12);h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(32+a.length,8);h.writeUInt32LE(a.length,12);h.writeUInt32LE(0x4e4f534a,16);b.writeUInt32LE(4,0);b.writeUInt32LE(0x004e4942,4);return Buffer.concat([h,a,b]);
}
function fixture(){const files=new Map(),m={schema:'hero-lod-set/1',character:'fixture',tiers:{}};for(const [tier,n] of [['high',90],['medium',60],['low',30]]){const file=tier+'.glb',b=glb(n);files.set(file,b);m.tiers[tier]={file,sha256:sha(b),requiredMorphs:['blink']};}return {m,files,run:()=>checkSet(m,n=>files.get(n))};}
function replace(f,tier,b){const e=f.m.tiers[tier];f.files.set(e.file,b);e.sha256=sha(b);}
test('three reducing tiers pass',()=>{const f=fixture(),r=f.run();assert.equal(r.pass,true);assert.deepEqual(r.results.map(x=>x.stats.triangles),[90,60,30]);});
test('duplicate file or hash rejected',()=>{const f=fixture();f.m.tiers.low.sha256=f.m.tiers.high.sha256;assert.throws(f.run,/duplicate/);});
test('stale SHA rejected',()=>{const f=fixture();f.files.set('low.glb',glb(29));assert.throws(f.run,/SHA256 mismatch/);});
test('missing tier and unsafe filename rejected',()=>{const f=fixture();delete f.m.tiers.low;assert.throws(f.run,/exactly/);const g=fixture();g.m.tiers.low.file='../low.glb';assert.throws(g.run,/filename/);});
test('missing required expression rejected',()=>{const f=fixture();replace(f,'low',glb(30,['smile']));assert.equal(f.run().issues.some(x=>x.reason==='missing required morph'),true);});
test('increasing costs rejected despite single tier passing',()=>{const f=fixture();replace(f,'low',glb(70));assert.equal(f.run().issues.some(x=>x.reason.includes('cost increased')),true);});
test('over-cap mobile rejected',()=>{const f=fixture();replace(f,'low',glb(12001));assert.equal(f.run().issues.some(x=>x.reason==='budget'&&x.key==='triangles'),true);});
test('equal costs different bytes rejected',()=>{const f=fixture();replace(f,'low',glb(60,['smile']));f.m.tiers.low.requiredMorphs=['smile'];assert.equal(f.run().issues.some(x=>x.reason.includes('no measured budget reduction')),true);});
test('explicit morph list required',()=>{const f=fixture();delete f.m.tiers.low.requiredMorphs;assert.throws(f.run,/requiredMorphs/);});
test('unused mesh cannot satisfy required expression',()=>{const f=fixture();const b=glb(30,['smile']);const len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len).toString());j.meshes.push({...j.meshes[0],extras:{targetNames:['blink']}});let a=Buffer.from(JSON.stringify(j));a=Buffer.concat([a,Buffer.alloc((4-a.length%4)%4,32)]);const h=Buffer.from(b.subarray(0,20));h.writeUInt32LE(32+a.length,8);h.writeUInt32LE(a.length,12);replace(f,'low',Buffer.concat([h,a,b.subarray(20+len)]));assert.equal(f.run().issues.some(x=>x.reason==='missing required morph'),true);});
