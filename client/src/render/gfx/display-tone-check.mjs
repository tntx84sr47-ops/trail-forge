import assert from 'node:assert/strict';
import {luma,referenceCurve,shoulderCurve,mapDisplay,encodeSDR,displayMetrics} from './display-tone-reference.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
check(Math.abs(shoulderCurve(.18)-referenceCurve(.18))<1e-12,'gray anchor');
let prev=-1;
for(let i=0;i<=8192;i++){
 const x=i/512,r=mapDisplay([x,x,x]),y=r[0];
 check(y>prev&&y<1,'strict monotonic linear shoulder');
 check(r.every(c=>Math.abs(c-y)<1e-12),'neutral gray');
 prev=y;
}
for(let i=0;i<12000;i++){
 const c=[(i*17%991)/47,(i*83%997)/53,(i*29%983)/61],ev=((i%131)-65)/100;
 const p=mapDisplay(c,ev),Y=luma(c)*2**ev,t=shoulderCurve(Y);
 check(p.every(x=>Number.isFinite(x)&&x>=0&&x<=1),'finite bounded gamut');
 check(Math.abs(luma(p)-t)<1e-10,'mapped luminance preserved');
 const v=c.map(x=>x*2**ev/(Y+.18*(1/referenceCurve(.18)-1)));
 for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)check((p[a]-p[b])*(v[a]-v[b])>=-1e-12,'channel ordering');
 check(encodeSDR(p).every(x=>Number.isInteger(x)&&x>=0&&x<=255),'SDR code bounds');
}
for(const v of [[NaN,0,0],[-1,0,0],[Infinity,0,0],[65505,0,0],[0,0]]){let ok=false;try{mapDisplay(v)}catch{ok=true;}check(ok,'bad sample rejected');}
check(mapDisplay([0,0,0]).every(x=>x===0),'black exact');
check(mapDisplay([65504,65504,65504],.65).every(x=>x<1&&x>.99),'HDR extreme');
// Sweep saturated highlight through the headroom transition, including former threshold.
let last=null;
for(let i=0;i<=2000;i++){
 const x=7+i*.015,p=mapDisplay([x*4,x*.8,x*.2]);
 if(last)check(p.every((v,k)=>Math.abs(v-last[k])<.001),'smooth high-luma gamut transition');
 last=p;
}
const neutral=Array.from({length:256},(_,i)=>[i/32,i/32,i/32]);
const a=neutral.map(c=>encodeSDR(mapDisplay(c,0,'reference'))),b=neutral.map(c=>encodeSDR(mapDisplay(c)));
const count=(p,lo)=>new Set(p.slice(lo).map(x=>x[0])).size;
const report={suite:'M37 tone',checks,status:'PASS',reference:displayMetrics(a),candidate:displayMetrics(b),highlightCodes:{reference:count(a,128),candidate:count(b,128)},shadowCodes:{reference:count(a.slice(0,16),0),candidate:count(b.slice(0,16),0)}};
console.log(JSON.stringify(report));
