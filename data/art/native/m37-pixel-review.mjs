/** Decode Godot RGB/RGBA8 PNGs and quantify matched-frame changes. No visual acceptance. */
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
const crc=b=>{let c=0xffffffff;for(const x of b)c=(c>>>8)^crcTable[(c^x)&255];return(c^0xffffffff)>>>0;};
function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
export function decodePng(bytes){
 const b=Buffer.from(bytes);if(b.length>80*1024*1024||!b.subarray(0,8).equals(sig))throw Error('PNG signature or size');
 let w=0,h=0,channels=0,ended=false,closedIDAT=false;const idat=[];
 for(let at=8;at+12<=b.length;){
  const n=b.readUInt32BE(at),end=at+12+n,type=b.toString('ascii',at+4,at+8);if(end>b.length||crc(b.subarray(at+4,end-4))!==b.readUInt32BE(end-4))throw Error('PNG chunk length or CRC');
  if(at===8){if(type!=='IHDR'||n!==13)throw Error('PNG IHDR');w=b.readUInt32BE(at+8);h=b.readUInt32BE(at+12);channels={2:3,6:4}[b[at+17]]??0;if(!w||!h||w*h>16777216||b[at+16]!==8||!channels||b[at+18]||b[at+19]||b[at+20])throw Error('Unsupported PNG format');}
  else if(type==='IHDR')throw Error('Duplicate IHDR');
  else if(type==='IDAT'){if(closedIDAT)throw Error('Noncontiguous IDAT');idat.push(b.subarray(at+8,end-4));}
  else {if(idat.length)closedIDAT=true;if(type==='IEND'){if(n||end!==b.length)throw Error('Invalid IEND');ended=true;break;}if(type==='tRNS'||type==='acTL'||type==='fcTL'||type==='fdAT'||(type[0]===type[0].toUpperCase()&&type!=='PLTE'))throw Error('Unsupported PNG chunk '+type);}
  at=end;
 }
 if(!ended||!idat.length)throw Error('Missing IDAT/IEND');
 const stride=w*channels,expected=(stride+1)*h,raw=inflateSync(Buffer.concat(idat),{maxOutputLength:expected});if(raw.length!==expected)throw Error('PNG scanline length');
 const pixels=new Uint8Array(stride*h);
 for(let y=0;y<h;y++){const filter=raw[y*(stride+1)];if(filter>4)throw Error('PNG scanline filter');for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?pixels[i-channels]:0,u=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0;const predictor=[0,a,u,(a+u)>>1,paeth(a,u,c)][filter];pixels[i]=(raw[y*(stride+1)+1+x]+predictor)&255;}}
 return {width:w,height:h,channels,pixels};
}
const round=x=>Math.round(x*1e6)/1e6;
export function comparePixels(a,b){
 if(a.width!==b.width||a.height!==b.height)throw Error('Pixel dimensions differ');
 const n=a.width*a.height;let abs=0,sq=0,max=0,changed=0,over8=0,over32=0,alphaChanged=0;const hist=new Uint32Array(256),tiles=Array.from({length:64},()=>({sum:0,n:0}));
 for(let i=0;i<n;i++){let peak=0,sum=0;for(let c=0;c<3;c++){const d=Math.abs(a.pixels[i*a.channels+c]-b.pixels[i*b.channels+c]);sum+=d;sq+=d*d;peak=Math.max(peak,d);}abs+=sum;max=Math.max(max,peak);hist[peak]++;changed+=+(peak>0);over8+=+(peak>8);over32+=+(peak>32);alphaChanged+=+((a.channels===4?a.pixels[i*4+3]:255)!==(b.channels===4?b.pixels[i*4+3]:255));const x=i%a.width,y=Math.floor(i/a.width),t=tiles[Math.floor(y*8/a.height)*8+Math.floor(x*8/a.width)];t.sum+=sum;t.n++;}
 let count=0,p95=0;for(;p95<255;p95++){count+=hist[p95];if(count>=Math.ceil(n*.95))break;}
 const tileMAE=tiles.map(t=>t.n?round(t.sum/(3*t.n)):null);
 return {mae:round(abs/(3*n)),rmse:round(Math.sqrt(sq/(3*n))),maxChannelDelta:max,p95PixelMaxDelta:p95,changedPixels:changed,changedFraction:round(changed/n),over8Fraction:round(over8/n),over32Fraction:round(over32/n),alphaChangedPixels:alphaChanged,alphaChangedFraction:round(alphaChanged/n),tileMAE};
}
export function reviewCapturePixels(folder,hashes){
 const frames={};for(const role of ['before','after','restored']){const bytes=readFileSync(join(folder,role+'.png'));if(createHash('sha256').update(bytes).digest('hex')!==hashes?.[role])throw Error('Capture hash changed: '+role);frames[role]=decodePng(bytes);}
 const effect=comparePixels(frames.before,frames.after),restore=comparePixels(frames.before,frames.restored);
 return {schema:1,width:frames.before.width,height:frames.before.height,units:'8-bit encoded RGB channel values, not linear light or perceptual distance',effect,restore,flags:{effectPixelIdentical:effect.maxChannelDelta===0&&effect.alphaChangedPixels===0,restorePixelIdentical:restore.maxChannelDelta===0&&restore.alphaChangedPixels===0},visualAccepted:false,deviceAccepted:false};
}
