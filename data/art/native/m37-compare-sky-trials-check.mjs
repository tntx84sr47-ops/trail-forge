import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {compareSkyTrials} from './m37-compare-sky-trials.mjs';
const root=realpathSync(mkdtempSync(join(tmpdir(),'m37-motion-sequence-'))),path=join(root,'sequence.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
function chunk(type,bytes){const data=Buffer.concat([Buffer.from(type),bytes]),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(bytes.length);let c=0xffffffff;for(const x of data){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}tail.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([head,data,tail]);}
function png(value){const w=16,h=16,head=Buffer.alloc(13),raw=Buffer.alloc(h*(1+w*3));head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*(1+w*3)+1+x*3;raw.fill(x<2&&y<2?value:40,i,i+3);}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
const blobs=Array.from({length:71},()=>png(40));
const camera={position:[1,2,3],basis:[1,0,0,0,1,0,0,0,1],fov:60,near:.08,far:1600,window:[16,16],current:true};
const base={schema:1,capture_kind:'m37-interactive-weather-sequence',status:'CAPTURED',baseline_restored:true,scope:'manual sampled weather transition; not FPS or native acceptance',source_commit:'a'.repeat(40),world_commit:'b'.repeat(40),device:'synthetic',engine:'synthetic',driver:'none',method:'none',spot:'golden-camp',cameraLabel:'fixed Golden Scene camera',camera,hour:17,tier:'medium',weather_from:'clear',weather_to:'rain',sky_trial:false,thresholds:{stepThreshold:12,reversalThreshold:8,maxGapMs:250},spec_sha256:'a'.repeat(64),world_sha256:'b'.repeat(64),height_sha256:'c'.repeat(64),preview_sha256:'d'.repeat(64),width:16,height:16,total_bytes:blobs.reduce((n,b)=>n+b.length,0),visualAccepted:false,deviceAccepted:false,frames:blobs.map((b,i)=>({file:'frame-'+String(i+1).padStart(4,'0')+'.png',sha256:sha(b),ms:i*100,segment:'fixed-weather-transition',sim_seconds:i/10,weather_mix:Math.min(1,Math.max(0,(i/10-1)/4)),key:'sun',ev:0,gain:2,sky_updates:0}))};
const fixedDir=join(root,'fixed'),trialDir=join(root,'trial');mkdirSync(fixedDir);mkdirSync(trialDir);
const fixedPath=join(fixedDir,'sequence.json'),trialPath=join(trialDir,'sequence.json');
const trialBlobs=Array.from({length:71},(_,i)=>png(i===20?100:40));
const trialBase={...structuredClone(base),sky_trial:true,total_bytes:trialBlobs.reduce((n,b)=>n+b.length,0),frames:base.frames.map((f,i)=>({...structuredClone(f),sha256:sha(trialBlobs[i]),sky_updates:i<20?1:2}))};
const reset=()=>{for(let i=0;i<71;i++){writeFileSync(join(fixedDir,base.frames[i].file),blobs[i]);writeFileSync(join(trialDir,trialBase.frames[i].file),trialBlobs[i]);}return [structuredClone(base),structuredClone(trialBase)];};
const run=(a,b)=>{writeFileSync(fixedPath,JSON.stringify(a));writeFileSync(trialPath,JSON.stringify(b));return compareSkyTrials(fixedPath,trialPath);};
let scenarios=0;const scenario=(name,fn)=>{fn(...reset());scenarios++;console.log(name+': PASS');};
const reject=(a,b,re)=>assert.throws(()=>run(a,b),re);
try{
 scenario('matched weather evidence', (a,b)=>{const r=run(a,b);assert.equal(r.alignment.matched,71);assert.equal(r.alignment.coverage,1);assert.deepEqual(r.alignment.phaseCounts,{before:11,transition:39,settled:21});assert.equal(r.pairs[20].maxTileDelta,60);assert.equal(r.pairs[20].meanAbsoluteLuma,.9375);assert.equal(r.fixed.steps,0);assert.equal(r.trial.steps,2);assert.equal(r.trial.reversals,1);assert.equal(r.trial.skyPaletteCommits,2);assert.equal(r.nativeGateAccepted,false);});
 scenario('CLI equals API',(a,b)=>{const expected=run(a,b),r=spawnSync(process.execPath,[fileURLToPath(new URL('./m37-compare-sky-trials.mjs',import.meta.url)),fixedPath,trialPath],{encoding:'utf8',timeout:10000});assert.ifError(r.error);assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),expected);});
 scenario('same receipt rejected',(a,b)=>{run(a,b);assert.throws(()=>compareSkyTrials(fixedPath,fixedPath),/Distinct/);});
 scenario('reversed sky roles rejected',(a,b)=>{run(a,b);assert.throws(()=>compareSkyTrials(trialPath,fixedPath),/Require fixed/);});
 scenario('mismatched time',(a,b)=>{b.hour=18;reject(a,b,/hour/);});
 scenario('mismatched hardware label',(a,b)=>{b.device='other';reject(a,b,/device/);});
 scenario('mismatched source hash',(a,b)=>{b.preview_sha256='e'.repeat(64);reject(a,b,/preview_sha256/);});
 scenario('mismatched camera',(a,b)=>{b.camera.position[0]+=.01;reject(a,b,/camera position/);});
 scenario('mismatched weather',(a,b)=>{b.weather_from='rain';b.weather_to='storm';reject(a,b,/weather_from/);});
 scenario('failed restore',(a,b)=>{b.baseline_restored=false;reject(a,b,/restore failed/);});
 scenario('sampling gap retained as warning',(a,b)=>{for(let i=21;i<b.frames.length;i++)b.frames[i].ms+=300;const r=run(a,b);assert.equal(r.trial.wideGaps,1);assert.ok(r.warnings.some(x=>x.includes('Sampling gaps')));});
 scenario('phase mismatch never paired',(a,b)=>{for(const f of b.frames)f.weather_mix=Math.min(1,Math.max(0,(f.sim_seconds-2)/4));const r=run(a,b);assert.ok(r.alignment.coverage<.75);assert.ok(r.warnings.some(x=>x.includes('Limited paired coverage')));assert.ok(r.pairs.every(p=>Math.abs(a.frames[p.fixedIndex].weather_mix-b.frames[p.trialIndex].weather_mix)<=.025));});
 scenario('different timestamps align by simulated time',(a,b)=>{for(let i=1;i<b.frames.length;i++)b.frames[i].ms+=50;const r=run(a,b);assert.equal(r.alignment.matched,71);assert.equal(r.pairs[20].offsetSeconds,0);});
 console.log(JSON.stringify({suite:'M37 paired sky diagnostics',scenarios,syntheticPNG:true,nativeExecuted:false,visualAccepted:false,deviceAccepted:false}));
}finally{rmSync(root,{recursive:true,force:true});}
