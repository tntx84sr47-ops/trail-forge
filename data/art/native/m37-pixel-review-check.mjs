import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng,comparePixels,reviewCapturePixels} from './m37-pixel-review.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};const rejects=(f)=>{assert.throws(f);checks++;};
// Independent bitwise CRC fixture; compatible with Node 20 (no node:zlib crc32 dependency).
function crc32(bytes){let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
const chunk=(t,d)=>{const body=Buffer.concat([Buffer.from(t),d]),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(d.length);c.writeUInt32BE(crc32(body));return Buffer.concat([n,body,c]);};
function png(w,h,c,rows,split=false){const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=c===3?2:6;const z=deflateSync(Buffer.from(rows)),idat=split?[chunk('IDAT',z.subarray(0,3)),chunk('IDAT',z.subarray(3))]:[chunk('IDAT',z)];return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),...idat,chunk('IEND',Buffer.alloc(0))]);}
const rgb=[10,20,30,40,50,60];
// All five filter types, including prior row and left/upper-left predictors.
for(const [f,row] of [[0,rgb],[1,[10,20,30,30,30,30]],[2,[0,0,0,0,0,0]],[3,[5,10,15,15,15,15]],[4,[0,0,0,0,0,0]]]){const p=decodePng(png(2,2,3,[0,...rgb,f,...row],true));eq([...p.pixels],[...rgb,...rgb]);eq(p.channels,3);}
const p=png(2,1,3,[0,...rgb]),q=png(2,1,4,[0,20,20,30,255,40,50,20,254]);
const a=decodePng(p),b=decodePng(q),d=comparePixels(a,b);eq(d.mae,8.333333);eq(d.maxChannelDelta,40);eq(d.p95PixelMaxDelta,40);eq(d.changedFraction,1);eq(d.over8Fraction,1);eq(d.over32Fraction,.5);eq(d.alphaChangedFraction,.5);eq(d.tileMAE[0],3.333333);eq(d.tileMAE[4],13.333333);eq(comparePixels(a,a).rmse,0);
rejects(()=>decodePng(p.subarray(0,-1)));const corrupt=Buffer.from(p);corrupt[29]^=1;rejects(()=>decodePng(corrupt));rejects(()=>decodePng(png(1,1,3,[5,1,2,3])));rejects(()=>decodePng(png(1,1,3,[0,1,2])));rejects(()=>decodePng(png(1,1,3,[0,1,2,3,4])));rejects(()=>comparePixels(a,decodePng(png(1,1,3,[0,1,2,3]))));
const dir=mkdtempSync(join(tmpdir(),'m37-pixel-'));try{const hashes={};for(const [role,bytes] of [['before',p],['after',q],['restored',p]]){writeFileSync(join(dir,role+'.png'),bytes);hashes[role]=createHash('sha256').update(bytes).digest('hex');}const r=reviewCapturePixels(dir,hashes);eq(r.flags,{effectPixelIdentical:false,restorePixelIdentical:true});eq(r.visualAccepted,false);eq(r.deviceAccepted,false);rejects(()=>reviewCapturePixels(dir,{...hashes,after:hashes.before}));}finally{rmSync(dir,{recursive:true,force:true});}
console.log(JSON.stringify({suite:'M37 decoded pixel review',checks,synthetic:true,visualAccepted:false,deviceAccepted:false}));
