import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {reviewSequence} from './m37-review-sequence.mjs';
const root=realpathSync(mkdtempSync(join(tmpdir(),'m37-motion-sequence-'))),path=join(root,'sequence.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
function chunk(type,bytes){const data=Buffer.concat([Buffer.from(type),bytes]),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(bytes.length);let c=0xffffffff;for(const x of data){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}tail.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([head,data,tail]);}
function png(value){const w=16,h=16,head=Buffer.alloc(13),raw=Buffer.alloc(h*(1+w*3));head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*(1+w*3)+1+x*3;raw.fill(x<2&&y<2?value:40,i,i+3);}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
const blobs=Array.from({length:71},(_,i)=>png(i===20?100:40));
const camera={position:[1,2,3],basis:[1,0,0,0,1,0,0,0,1],fov:60,near:.08,far:1600,window:[16,16],current:true};
const base={schema:1,capture_kind:'m37-interactive-weather-sequence',status:'CAPTURED',baseline_restored:true,scope:'manual sampled weather transition; not FPS or native acceptance',source_commit:'a'.repeat(40),world_commit:'b'.repeat(40),device:'synthetic',engine:'synthetic',driver:'none',method:'none',spot:'golden-camp',cameraLabel:'fixed Golden Scene camera',camera,hour:17,tier:'medium',weather_from:'clear',weather_to:'rain',sky_trial:false,thresholds:{stepThreshold:12,reversalThreshold:8,maxGapMs:250},spec_sha256:'a'.repeat(64),world_sha256:'b'.repeat(64),height_sha256:'c'.repeat(64),preview_sha256:'d'.repeat(64),width:16,height:16,total_bytes:blobs.reduce((n,b)=>n+b.length,0),visualAccepted:false,deviceAccepted:false,frames:blobs.map((b,i)=>({file:'frame-'+String(i+1).padStart(4,'0')+'.png',sha256:sha(b),ms:i*100,segment:'fixed-weather-transition',sim_seconds:i/10,weather_mix:Math.min(1,Math.max(0,(i/10-1)/4)),key:'sun',ev:0,gain:2,sky_updates:0}))};
const reset=()=>{for(let i=0;i<blobs.length;i++)writeFileSync(join(root,base.frames[i].file),blobs[i]);return structuredClone(base);};
const run=m=>{writeFileSync(path,JSON.stringify(m));return reviewSequence(path);};
let scenarios=0;const scenario=(name,fn)=>{fn(reset());scenarios++;console.log(name+': PASS');};
const reject=(m,re)=>assert.throws(()=>run(m),re);
try{
 scenario('complete actual PNG weather sequence',m=>{const r=run(m);assert.equal(r.frames,71);assert.equal(r.manualWeather.simSeconds,7);assert.equal(r.manualWeather.maxGapMs,100);assert.equal(r.manualWeather.wideGaps,0);assert.equal(r.manualWeather.nativeGateAccepted,false);assert.deepEqual(r.steps.map(x=>[x.index,x.tiles]),[[20,[0]],[21,[0]]]);assert.deepEqual(r.reversals.map(x=>[x.index,x.tiles]),[[21,[0]]]);assert.equal(r.visualAccepted,false);assert.equal(r.deviceAccepted,false);});
 scenario('real CLI equals API',m=>{const expected=run(m),r=spawnSync(process.execPath,[fileURLToPath(new URL('./m37-review-sequence.mjs',import.meta.url)),path],{encoding:'utf8',timeout:10000});assert.ifError(r.error);assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),expected);});
 scenario('sampling gap excluded',m=>{for(let i=21;i<m.frames.length;i++)m.frames[i].ms+=300;const r=run(m);assert.equal(r.manualWeather.wideGaps,1);assert.equal(r.manualWeather.maxGapMs,400);assert.deepEqual(r.skipped,[{index:21,reason:'sampling-gap'}]);assert.equal(r.reversals.length,0);});
 scenario('legacy reader compatibility',m=>{delete m.capture_kind;const r=run(m);assert.equal(r.frames,71);assert.equal(r.manualWeather,undefined);assert.equal(r.reversals.length,1);});
 scenario('failed restore',m=>{m.baseline_restored=false;reject(m,/restore failed/);});
 scenario('interrupted sequence',m=>{m.status='INCOMPLETE';reject(m,/incomplete/);});
 scenario('wrong weather pair',m=>{m.weather_to='storm';reject(m,/weather pair/);});
 scenario('invalid camera',m=>{m.camera.current=false;reject(m,/camera/);});
 scenario('invalid scope',m=>{m.visualAccepted=true;reject(m,/scope/);});
 scenario('invalid source hash',m=>{m.preview_sha256='x';reject(m,/preview_sha256/);});
 scenario('oversized frame declaration',m=>{m.width=4096;m.height=2160;reject(m,/dimensions/);});
 scenario('byte cap',m=>{m.total_bytes=134217729;reject(m,/byte budget/);});
 scenario('byte mismatch actual',m=>{m.total_bytes++;reject(m,/byte count mismatch/);});
 scenario('byte mismatch exceeded',m=>{m.total_bytes--;reject(m,/byte count exceeded/);});
 scenario('actual dimension mismatch',m=>{m.width=32;reject(m,/dimensions or byte count/);});
 scenario('wall time cap',m=>{m.frames.at(-1).ms=18001;reject(m,/timestamp/);});
 scenario('synthetic time beyond wall time',m=>{m.frames[5].sim_seconds=1;reject(m,/timestamp/);});
 scenario('sample too soon',m=>{m.frames[4].ms=399;m.frames[4].sim_seconds=.399;reject(m,/sequence ordering/);});
 scenario('weather mix reversal',m=>{m.frames[45].weather_mix=0;reject(m,/sequence ordering/);});
 scenario('missing final settling',m=>{m.frames.pop();reject(m,/transition coverage/);});
 scenario('wrong frame naming',m=>{m.frames[3].file='frame-9000.png';reject(m,/inventory/);});
 scenario('unexpected sky updates',m=>{m.frames[0].sky_updates=1;reject(m,/sky path/);});
 scenario('trial update counter monotonic',m=>{m.sky_trial=true;for(const f of m.frames)f.sky_updates=2;m.frames[40].sky_updates=1;reject(m,/sequence ordering/);});
 scenario('tampered image hash',m=>{m.frames[0].sha256='0'.repeat(64);reject(m,/hash mismatch/);});
 scenario('threshold change',m=>{m.thresholds.maxGapMs=300;reject(m,/review thresholds/);});
 console.log(JSON.stringify({suite:'M37 manual motion sequence',scenarios,syntheticPNG:true,nativeExecuted:false,visualAccepted:false,deviceAccepted:false}));
}finally{rmSync(root,{recursive:true,force:true});}
