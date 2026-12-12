import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {assess,check,parseGLB,mipBytes,imageSize} from './h15-budget.mjs';
// Header and metadata fixtures only; Khronos validation remains separate.
function fixture(){return {asset:{version:'2.0',generator:'Герой'},buffers:[{byteLength:24}],bufferViews:[{buffer:0,byteLength:24}],nodes:[{mesh:0,skin:0},{}],skins:[{joints:[1]}],accessors:[{count:3},{count:3},{count:3},{count:3}],meshes:[{primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2},indices:3}]}]};}
function png(w=2,h=2){const b=Buffer.alloc(24);b.writeUInt32BE(0x89504e47,0);b.writeUInt32BE(0x0d0a1a0a,4);b.writeUInt32BE(0x49484452,12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;}
function glb(j,bin=png()){let a=Buffer.from(JSON.stringify(j));a=Buffer.concat([a,Buffer.alloc((4-a.length%4)%4,32)]);let head=Buffer.alloc(20),tail=Buffer.alloc(8);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+a.length+bin.length,8);head.writeUInt32LE(a.length,12);head.writeUInt32LE(0x4e4f534a,16);tail.writeUInt32LE(bin.length,0);tail.writeUInt32LE(0x004e4942,4);return Buffer.concat([head,a,tail,bin]);}
function textured(){const j=fixture();j.images=[{bufferView:0,mimeType:'image/png'}];j.textures=[{source:0}];j.materials=[{pbrMetallicRoughness:{baseColorTexture:{index:0}},emissiveTexture:{index:0}}];return j;}
test('GLB UTF-8 and basic budget',()=>{const b=glb(fixture());assert.equal(parseGLB(b).j.asset.generator,'Герой');assert.equal(check(b,'high').stats.triangles,1);});
test('bad header / tier / extension fail closed',()=>{assert.throws(()=>check(glb(fixture()).subarray(0,20),'low'));assert.throws(()=>check(glb(fixture()),'constructor'));const j=fixture();j.extensionsUsed=['KHR_texture_basisu'];assert.throws(()=>check(glb(j),'high'));});
test('skin must actually be attached to mesh',()=>{const j=fixture();delete j.nodes[0].skin;assert.throws(()=>assess(j,png(),'high'),/skinned character/);});
test('skin attributes must match count',()=>{const j=fixture();j.accessors[2].count=2;assert.throws(()=>assess(j,png(),'high'),/skin attributes/);});
test('instances consume additional draw, triangle and joint budget',()=>{const j=fixture();j.nodes.push({mesh:0,skin:0});let s=assess(j,png(),'high').stats;assert.deepEqual([s.draws,s.triangles,s.vertices,s.joints],[2,2,6,2]);});
test('shared color space only one logical texture; mixed roles two',()=>{const j=textured();assert.equal(assess(j,png(),'high').stats.textureBytes,20);j.materials[0].normalTexture={index:0};assert.equal(assess(j,png(),'high').stats.textureBytes,40);});
test('unused textures charged conservatively, invalid texture index fails',()=>{const j=textured();j.materials=[];assert.equal(assess(j,png(),'high').stats.textureBytes,40);j.materials=[{normalTexture:{index:9}}];assert.throws(()=>assess(j,png(),'high'),/texture index/);});
test('morph count and dense semantic union reserved',()=>{const j=fixture();j.meshes[0].primitives[0].targets=[{POSITION:0},{POSITION:0,NORMAL:0}];let s=assess(j,png(),'high').stats;assert.equal(s.morphTargets,2);assert.equal(s.morphBytes,3*16*2*2);});
test('morph cap and mismatched accessor fail',()=>{const j=fixture();j.meshes[0].primitives[0].targets=Array.from({length:9},()=>({POSITION:0}));assert.ok(assess(j,png(),'low').violations.some(x=>x.key==='morphTargets'));j.meshes[0].primitives[0].targets[0]={POSITION:99};assert.throws(()=>assess(j,png(),'high'),/morph attribute/);});
test('triangle and texture size limit',()=>{const j=textured();j.accessors[3].count=36003;const r=assess(j,png(2048,2048),'low');assert.deepEqual(r.violations.map(x=>x.key),['triangles','edge','textureBytes']);});
test('PNG/JPEG header dimensions and full NPOT mip arithmetic',()=>{assert.deepEqual(imageSize(png(512,1024),'image/png'),[512,1024]);const jpeg=Buffer.from([255,216,255,194,0,8,8,0,16,0,32,0,255,217]);assert.deepEqual(imageSize(jpeg,'image/jpeg'),[32,16]);assert.equal(mipBytes(3,5),72);});
test('CLI 0/1/2 exit codes',()=>{const dir=mkdtempSync(join(tmpdir(),'h15-'));try{const file=join(dir,'test.glb'),cli=fileURLToPath(new URL('./h15-budget.mjs',import.meta.url));const run=()=>spawnSync(process.execPath,[cli,file,'low'],{encoding:'utf8'});writeFileSync(file,glb(fixture()));assert.equal(run().status,0);const j=fixture();j.accessors[3].count=36003;writeFileSync(file,glb(j));assert.equal(run().status,1);writeFileSync(file,'bad');assert.equal(run().status,2);}finally{rmSync(dir,{recursive:true,force:true});}});
