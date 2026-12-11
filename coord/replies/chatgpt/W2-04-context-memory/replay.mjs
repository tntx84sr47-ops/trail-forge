import assert from 'node:assert/strict';
const [mode] = process.argv.slice(2);
const {instrumentGl,glMemory} = await import(mode==='fixed'?'./fixed.ts':'./base.ts');
const empty={textures:0,textureBytes:0,renderbufferBytes:0,bufferBytes:0,buffers:0};
let id=0;
function makeGl(){
 let lost=false;
 const canvas=new EventTarget();
 const gl={canvas,isContextLost:()=>lost,lose(){lost=true;},restore(){lost=false;canvas.dispatchEvent(new Event('webglcontextrestored'));},
 activeTexture(){},bindTexture(){},deleteTexture(){},texImage2D(){},texStorage2D(){},bindBuffer(){},deleteBuffer(){},bufferData(){},bindRenderbuffer(){},deleteRenderbuffer(){},renderbufferStorage(){},renderbufferStorageMultisample(){}};
 return gl;
}
function allocate(gl,n){
 const tex={id:++id},buf={id:++id},rb={id:++id};
 gl.activeTexture(0x84c2);gl.bindTexture(0x0de1,tex);gl.texStorage2D(0x0de1,1,0x8058,n,n);
 gl.bindBuffer(0x8892,buf);gl.bufferData(0x8892,new Uint8Array(n*8),0x88e4);
 gl.bindRenderbuffer(0x8d41,rb);gl.renderbufferStorageMultisample(0x8d41,4,0x88f0,n,n);
 return {tex,buf,rb};
}
function free(gl,x){gl.deleteTexture(x.tex);gl.deleteBuffer(x.buf);gl.deleteRenderbuffer(x.rb);}
const expected=n=>({textures:1,textureBytes:n*n*4,renderbufferBytes:n*n*16,bufferBytes:n*8,buffers:1});
const rows=[];
for(const size of [128,512]){
 const gl=makeGl();let restored;
 // Three registers its own restore handler before the tracker is installed.
 gl.canvas.addEventListener('webglcontextrestored',()=>{restored=allocate(gl,size);});
 instrumentGl(gl);const wrap=gl.bufferData;instrumentGl(gl);assert.equal(gl.bufferData,wrap);
 assert.deepEqual(glMemory(),empty);
 let live=allocate(gl,size);assert.deepEqual(glMemory(),expected(size));
 for(let cycle=1;cycle<=3;cycle++){
  const before=glMemory();gl.lose();
  // Commands sent while the event is still queued cannot create valid objects.
  allocate(gl,16);const beforeEvent=glMemory();
  gl.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));
  const lost=glMemory();
  // Commands sent after the event must not repopulate the tracker either.
  allocate(gl,32);const whileLost=glMemory();
  gl.restore();const afterRestore=glMemory();free(gl,restored);const afterFree=glMemory();
  if(mode==='fixed'){
   assert.deepEqual(beforeEvent,before);assert.deepEqual(lost,empty);assert.deepEqual(whileLost,empty);assert.deepEqual(afterRestore,expected(size));assert.deepEqual(afterFree,empty);
  }else{
   assert(lost.textureBytes>0);assert(whileLost.textureBytes>lost.textureBytes);assert(afterRestore.textures>1);assert(afterFree.textures>0);
  }
  rows.push({size,cycle,before,beforeEvent,lost,whileLost,afterRestore,afterFree});
  if(cycle<3)live=allocate(gl,size);
 }
}
console.log(JSON.stringify({mode,cycles:rows.length,rows}));
