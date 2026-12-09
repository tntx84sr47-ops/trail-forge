import assert from 'node:assert/strict';
import {compareRuns,requireMatched,compareFolders,loadRun} from './m37-repeatability.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
const rejects=(fn,msg)=>{assert.throws(fn,msg);checks++;};
const sha40='a'.repeat(40),sha64='b'.repeat(64);
const report={schema:3,saved:true,source_commit:sha40,world_commit:sha40,world_sha256:sha64,height_sha256:sha64,spec_sha256:sha64,world:'res://data/golden-v2-s42',spot:'golden-camp',zone:'camp',hour:17,weather:'clear',tier:'medium',static_sky_requested:true,settle_frames:120,method:'mobile',driver:'metal',engine:'4.5',adapter:'test',device:'test',build:'test',camera_position:'(1,2,3)',camera_basis:'test',viewport:'(2,1)',spot_ground_y:1,height_path:'height.bin',camera_contract:{back:6,up:3,look:18,lookUp:1,fovY:60,near:.08,far:1600},effective:{active:true,method:'mobile',driver:'metal',static_sky_preview:true,volume:false,frontier_x:false,local_lights:0},restore_effective:{active:false}};
const frame=v=>({width:2,height:1,channels:3,pixels:Uint8Array.from([v,v,v,v,v,v])});
const run=(before,after,restored)=>({report:structuredClone(report),frames:{before:frame(before),after:frame(after),restored:frame(restored)}});
const a=run(50,90,53),b=run(51,91,52);
const r=compareRuns(a,b);
eq(r.beforeNoise.mae,1);eq(r.afterNoise.mae,1);eq(r.restoreA.mae,3);eq(r.restoreB.mae,1);eq(r.effectA.mae,40);eq(r.effectB.mae,40);eq(r.restoreToBaselineRatio,[3,1]);eq(r.excessTileMAE[0],2);eq(r.excessTileMAE[4],2);eq(r.flags.restorationRGBMAEAboveObservedBaseline,true);eq(r.flags.zeroObservedBaseline,false);eq(r.visualAccepted,false);eq(r.deviceAccepted,false);
const z=compareRuns(a,a);eq(z.restoreToBaselineRatio,[null,null]);eq(z.flags.zeroObservedBaseline,true);
const q=compareRuns(run(50,90,50),run(51,91,51));eq(q.flags.restorationRGBMAEAboveObservedBaseline,false);
const alpha=run(50,90,50);alpha.frames.restored={width:2,height:1,channels:4,pixels:Uint8Array.from([50,50,50,128,50,50,50,255])};eq(compareRuns(alpha,run(50,90,50)).flags.restorationAlphaChangesAboveObservedBaseline,true);
for(const key of ['source_commit','world_commit','world_sha256','spot','hour','tier','driver','device','camera_position','camera_basis','viewport','settle_frames']){const m=run(51,91,52);m.report[key]='different';rejects(()=>compareRuns(a,m),/Unmatched capture/);}
const m=run(51,91,52);m.report.camera_contract.fovY=75;rejects(()=>compareRuns(a,m),/Unmatched camera/);delete m.report.camera_contract;rejects(()=>requireMatched(m.report,a.report),/Unmatched camera/);
function crc(bytes){let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const n=Buffer.alloc(4),c=Buffer.alloc(4),body=Buffer.concat([Buffer.from(type),data]);n.writeUInt32BE(data.length);c.writeUInt32BE(crc(body));return Buffer.concat([n,body,c]);}
function png(f){const h=Buffer.alloc(13);h.writeUInt32BE(2);h.writeUInt32BE(1,4);h[8]=8;h[9]=2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(Buffer.from([0,...f.pixels]))),chunk('IEND',Buffer.alloc(0))]);}
const tmp=mkdtempSync(join(tmpdir(),'m37-repeat-'));
try{
 function write(id,data){const dir=join(tmp,id);mkdirSync(dir);const rr=structuredClone(data.report);rr.hashes={};for(const role of ['before','after','restored']){const p=png(data.frames[role]);writeFileSync(join(dir,role+'.png'),p);rr.hashes[role]=createHash('sha256').update(p).digest('hex');}writeFileSync(join(dir,'report.json'),JSON.stringify(rr));return dir;}
 const x=write('a',a),y=write('b',b);
 eq(compareFolders(x,y),r);rejects(()=>compareFolders(x,x),/Two separate/);
 writeFileSync(join(y,'before.png'),png(frame(52)));rejects(()=>loadRun(y),/hash mismatch/);
}finally{rmSync(tmp,{recursive:true,force:true});}
console.log(JSON.stringify({suite:'M37 repeatability',checks,synthetic:true,visualAccepted:false,deviceAccepted:false}));
