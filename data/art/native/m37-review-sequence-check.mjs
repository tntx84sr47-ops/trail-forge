import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,writeFileSync,rmSync,mkdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {reviewSequence} from './m37-review-sequence.mjs';
const root=realpathSync(mkdtempSync(join(tmpdir(),'m37-sequence-'))),path=join(root,'manifest.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
function chunk(type,bytes){const data=Buffer.concat([Buffer.from(type),bytes]),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(bytes.length);let c=0xffffffff;for(const x of data){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}tail.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([head,data,tail]);}
function png(value,{w=16,h=16,alpha=255,rgba=false,tile=false}={}){const n=rgba?4:3,head=Buffer.alloc(13),raw=Buffer.alloc(h*(1+w*n));head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=rgba?6:2;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*(1+w*n)+1+x*n;raw.fill(!tile||x<2&&y<2?value:40,i,i+3);if(rgba)raw[i+3]=alpha;}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
const blobs=[png(40),png(100,{rgba:true,tile:true}),png(40),png(180),png(60),png(60)];
const base={schema:1,source_commit:'a'.repeat(40),world_commit:'b'.repeat(40),device:'synthetic',engine:'synthetic',driver:'none',method:'none',spot:'golden-camp',cameraLabel:'fixed',thresholds:{stepThreshold:20,reversalThreshold:20,maxGapMs:50},frames:blobs.map((b,i)=>({file:'frame-'+String(i+1).padStart(4,'0')+'.png',sha256:sha(b),ms:[0,16,32,48,150,166][i],segment:i<3?'a':'b'}))};
const reset=()=>{for(let i=0;i<blobs.length;i++){const p=join(root,base.frames[i].file);rmSync(p,{recursive:true,force:true});writeFileSync(p,blobs[i]);}return structuredClone(base);};
const save=m=>writeFileSync(path,JSON.stringify(m));let checks=0;
const scenario=(name,fn)=>{fn(reset());checks++;console.log(name+': PASS');};
const reject=(m,re)=>{save(m);assert.throws(()=>reviewSequence(path),re);};
try{
 scenario('actual PNG decode, localized step and reversal',m=>{save(m);const r=reviewSequence(path);assert.equal(r.frames,6);assert.equal(r.width,16);assert.equal(r.height,16);assert.deepEqual(r.steps.map(x=>[x.index,x.tiles]),[[1,[0]],[2,[0]]]);assert.deepEqual(r.reversals.map(x=>[x.index,x.tiles]),[[2,[0]]]);assert.deepEqual(r.skipped,[{index:3,reason:'segment-boundary'},{index:4,reason:'sampling-gap'}]);assert.equal(r.visualAccepted,false);assert.equal(r.deviceAccepted,false);});
 scenario('real CLI result',m=>{save(m);const r=spawnSync(process.execPath,[fileURLToPath(new URL('./m37-review-sequence.mjs',import.meta.url)),path],{encoding:'utf8',timeout:10000});assert.ifError(r.error);assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),reviewSequence(path));});
 scenario('hash mismatch',m=>{m.frames[0].sha256='0'.repeat(64);reject(m,/hash mismatch/);});
 scenario('duplicate frame',m=>{m.frames[1].file=m.frames[0].file;reject(m,/duplicate frame/);});
 scenario('invalid timestamp',m=>{m.frames[1].ms=0;reject(m,/Nonincreasing timestamp/);});
 scenario('invalid threshold',m=>{m.thresholds.stepThreshold=0;reject(m,/thresholds/);});
 scenario('path traversal',m=>{m.frames[0].file='../frame-0001.png';reject(m,/Invalid or duplicate/);});
 scenario('resolution mismatch',m=>{const b=png(40,{w:24});writeFileSync(join(root,m.frames[1].file),b);m.frames[1].sha256=sha(b);reject(m,/Resolution changed/);});
 scenario('transparent frame',m=>{const b=png(40,{rgba:true,alpha:128});writeFileSync(join(root,m.frames[1].file),b);m.frames[1].sha256=sha(b);reject(m,/Nonopaque/);});
 scenario('symlink frame',m=>{const p=join(root,m.frames[0].file);rmSync(p);symlinkSync(join(root,m.frames[2].file),p);reject(m,/Frame path/);});
 scenario('directory frame',m=>{const p=join(root,m.frames[0].file);rmSync(p);mkdirSync(p);reject(m,/Frame path/);});
 scenario('invalid provenance',m=>{m.device='';reject(m,/Missing context/);});
 scenario('CLI rejects invalid manifest',m=>{m.schema=9;save(m);const r=spawnSync(process.execPath,[fileURLToPath(new URL('./m37-review-sequence.mjs',import.meta.url)),path],{encoding:'utf8',timeout:10000});assert.ifError(r.error);assert.notEqual(r.status,0);assert.match(r.stderr,/schema 1/);});
 console.log(JSON.stringify({suite:'M37 sequence CLI',scenarios:checks,syntheticPNG:true,visualAccepted:false,deviceAccepted:false}));
}finally{rmSync(root,{recursive:true,force:true});}
