// Node 22+ and TypeScript (project devDependency). Outputs are review artifacts, not game assets.
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
const temp=mkdtempSync(join(tmpdir(),'tf-pcm-'));const dest=resolve(process.argv[2]??'audio-preview');mkdirSync(dest,{recursive:true});
const rate=24000;const rows=[];
function wav(name,pcm){const b=Buffer.alloc(44+pcm.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.length*2,40);for(let i=0;i<pcm.length;i++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,pcm[i]))*32767),44+2*i);writeFileSync(join(dest,name+'.wav'),b);}
try{
  const compiler=process.platform==='win32'?'tsc.cmd':'tsc';
  execFileSync(compiler,['--target','ES2022','--module','commonjs','--strict','--skipLibCheck','--outDir',temp,'client/src/audio/bank.ts'],{stdio:'inherit'});
  const req=createRequire(join(temp,'loader.cjs'));const {SOUND_NAMES,synthesize}=req('./bank.js');const {bedLoop,impulseResponse}=req('./material.js');
  for(const name of SOUND_NAMES)for(let v=0;v<3;v++){const start=performance.now();const pcm=synthesize(name,v,rate);const ms=performance.now()-start;wav(`${name}__v${v+1}`,pcm);rows.push({name,variant:v+1,ms,bytes:pcm.byteLength});}
  for(const name of ['wind','rain','water','birds','night','cicadas'])for(let v=0;v<3;v++){const t=performance.now();const pcm=bedLoop(name,v,rate);wav(`loop-${name}__v${v+1}`,pcm);rows.push({name:`loop-${name}`,variant:v+1,ms:performance.now()-t,bytes:pcm.byteLength});}
  for(const space of ['field','forest','water','inside'])wav('ir-'+space,impulseResponse(space,rate));
  writeFileSync(join(dest,'timings.json'),JSON.stringify(rows,null,2));console.log(`Rendered ${rows.length} buffers and 4 IRs; ${rows.reduce((a,b)=>a+b.bytes,0)} bytes PCM.`);
}finally{rmSync(temp,{recursive:true,force:true});}
