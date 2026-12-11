import {test} from 'node:test';
import assert from 'node:assert/strict';
import {instrumentGl, glMemory, gpuMemory, sceneMemory, textureBytes, mb, memRequested} from './client/src/render/gpu-mem.ts';
const names=['activeTexture','bindTexture','deleteTexture','texImage2D','texImage3D','texStorage2D','texStorage3D','compressedTexImage2D','compressedTexImage3D','bindBuffer','deleteBuffer','bufferData','bindRenderbuffer','deleteRenderbuffer','renderbufferStorage','renderbufferStorageMultisample'];
const fake=()=>{const calls=[],canvas=new EventTarget();const gl={canvas,calls,lost:false,isContextLost(){return this.lost}};for(const n of names)gl[n]=function(...args){assert.equal(this,gl);calls.push([n,...args]);return n};return gl};
const fresh=()=>{const gl=fake();instrumentGl(gl);return gl};
const tex=(g,target=3553)=>{const t={};g.bindTexture(target,t);return t};
const empty={textures:0,textureBytes:0,renderbufferBytes:0,bufferBytes:0,buffers:0};
const root={traverse(cb){cb(this)}};
test('ordinary textures: 2D numeric, DOM image, 3D and cube face, reallocation',()=>{
 const g=fresh();const t=tex(g);assert.equal(g.texImage2D(3553,0,0x8058,8,4,0,0x1908,0x1401,null),'texImage2D');assert.equal(glMemory(g).textureBytes,128);
 g.texImage2D(3553,0,0x8058,4,2,0,0x1908,0x1401,null);assert.equal(glMemory(g).textureBytes,32);
 tex(g);g.texImage2D(3553,0,0x8051,0x1907,0x1401,{naturalWidth:5,naturalHeight:3});assert.equal(glMemory(g).textureBytes,77);
 tex(g,0x806f);g.texImage3D(0x806f,0,0x881a,4,2,3);assert.equal(glMemory(g).textureBytes,269);
 tex(g,0x8513);g.texImage2D(0x8515,0,0x8058,2,2,0,0x1908,0x1401,null);g.texImage2D(0x8516,0,0x8058,2,2,0,0x1908,0x1401,null);assert.equal(glMemory(g).textureBytes,301);g.deleteTexture(t);assert.equal(glMemory(g).textureBytes,269);
});
test('immutable storage: mips, block rounding, cube, array and 3D',()=>{
 const g=fresh();tex(g);g.texStorage2D(3553,3,0x8058,4,4);assert.equal(glMemory(g).textureBytes,84);
 tex(g);g.texStorage2D(3553,2,0x83f0,5,5);assert.equal(glMemory(g).textureBytes,124);
 tex(g,0x8513);g.texStorage2D(0x8513,2,0x8058,2,2);assert.equal(glMemory(g).textureBytes,244);
 tex(g,0x8c1a);g.texStorage3D(0x8c1a,2,0x8058,4,4,3);assert.equal(glMemory(g).textureBytes,484);
 tex(g,0x806f);g.texStorage3D(0x806f,2,0x8058,4,4,4);assert.equal(glMemory(g).textureBytes,772);
});
test('compressed uploads: 2D PBO, 3D PBO, typed offsets and invalid ranges',()=>{
 const g=fresh();tex(g);g.compressedTexImage2D(3553,0,0x83f0,4,4,0,8,256);assert.equal(glMemory(g).textureBytes,8);
 g.compressedTexImage2D(3553,0,0x83f0,4,4,0,new Uint16Array(16),4,4);assert.equal(glMemory(g).textureBytes,8);
 g.compressedTexImage2D(3553,0,0x83f0,4,4,0,new Uint8Array(8),7,8);assert.equal(glMemory(g).textureBytes,8);
 tex(g,0x8c1a);g.compressedTexImage3D(0x8c1a,0,0x83f0,4,4,2,0,16,128);assert.equal(glMemory(g).textureBytes,24);
 g.compressedTexImage3D(0x8c1a,0,0x83f0,4,4,2,0,new Uint8Array(64),16,16);assert.equal(glMemory(g).textureBytes,24);
});
test('buffer allocations and renderbuffers: typed range, replacement, deletion',()=>{
 const g=fresh(),b={},rb={};g.bindBuffer(34962,b);g.bufferData(34962,512,35044);assert.equal(glMemory(g).bufferBytes,512);
 g.bufferData(34962,new Float32Array(100),35044,20,10);assert.equal(glMemory(g).bufferBytes,40);g.bufferData(34962,new DataView(new ArrayBuffer(64)),35044,8,12);assert.equal(glMemory(g).bufferBytes,12);
 g.bufferData(34962,new Uint8Array(8),35044,8,1);assert.equal(glMemory(g).bufferBytes,12);g.deleteBuffer(b);g.bufferData(34962,999);assert.equal(glMemory(g).bufferBytes,0);
 g.bindRenderbuffer(36161,rb);g.renderbufferStorage(36161,0x8058,4,4);assert.equal(glMemory(g).renderbufferBytes,64);g.renderbufferStorageMultisample(36161,4,0x8058,4,4);assert.equal(glMemory(g).renderbufferBytes,256);g.deleteRenderbuffer(rb);g.renderbufferStorage(36161,0x8058,4,4);assert.equal(glMemory(g).renderbufferBytes,0);
});
test('two contexts, texture units, deletion and loss/restore preserve independent records',()=>{
 const g=fresh(),h=fresh(),unknown=fake();const bind=g.bindTexture;instrumentGl(g);assert.equal(g.bindTexture,bind);assert.equal(glMemory(unknown),null);assert.deepEqual(glMemory(g),empty);
 const t=tex(g);g.activeTexture(0x84c1);g.bindTexture(3553,t);g.texImage2D(3553,0,0x8058,4,4,0,0,0,null);assert.equal(glMemory(g).textureBytes,64);tex(h);h.texStorage2D(3553,1,0x8058,8,8);assert.equal(glMemory(h).textureBytes,256);
 g.deleteTexture(t);g.texImage2D(3553,0,0x8058,8,8,0,0,0,null);g.activeTexture(0x84c0);g.texImage2D(3553,0,0x8058,8,8,0,0,0,null);assert.deepEqual(glMemory(g),empty);
 tex(g);g.texStorage2D(3553,1,0x8058,4,4);g.lost=true;assert.equal(glMemory(g),null);g.texStorage2D(3553,1,0x8058,8,8);g.canvas.dispatchEvent(new Event('webglcontextlost'));g.lost=false;assert.deepEqual(glMemory(g),empty);
 tex(g);g.texStorage2D(3553,1,0x8058,2,2);g.canvas.dispatchEvent(new Event('webglcontextrestored'));assert.equal(glMemory(g).textureBytes,16);assert.equal(glMemory(h).textureBytes,256);assert.equal(glMemory().textureBytes,256);
 assert.equal(gpuMemory(root,{getContext:()=>g,info:{memory:{textures:1,geometries:0}}}).gl.textureBytes,16);assert.equal(gpuMemory(root,{getContext:()=>unknown,info:{memory:{textures:0,geometries:0}}}).gl,null);
});
test('scene memory independent of GL, texture source and geometry deduplication',()=>{
 const t={isTexture:true,uuid:'a',name:'hero',image:{width:4,height:4},source:{uuid:'shared'},generateMipmaps:false};const t2={...t,uuid:'b'};const geom={uuid:'g',attributes:{position:{array:new Float32Array(9)}},index:{array:new Uint16Array(3)}};
 const sc={background:t,traverse(cb){cb({geometry:geom,material:{map:t2}});cb({geometry:geom,instanceMatrix:{array:new Float32Array(16)}})}};
 const m=sceneMemory(sc);assert.equal(m.textures,1);assert.equal(m.textureBytes,64);assert.equal(m.geometries,1);assert.equal(m.geometryBytes,106);assert.equal(m.top[0].name,'hero');assert.deepEqual(textureBytes({...t,isCompressedTexture:true,mipmaps:[{width:4,height:4,data:new Uint8Array(8)}]}),{w:4,h:4,bytes:8,compressed:true});assert.equal(mb(1048576),1);
});
test('diagnostics only opt-in',()=>{for(const [search,expected] of [['',false],['?mem',true],['?bench=1',true],['?other=1',false]]){globalThis.location={search};assert.equal(memRequested(),expected)}delete globalThis.location});
