import assert from 'node:assert/strict';
import {shoulderLift,clavicleWarp} from '../src/render/gfx/hero-clavicle-study.mjs';
let poses=0,points=0,maxMove=0,minDet=Infinity,maxDet=-Infinity;
for(const side of [-1,1])for(let a=-180;a<=180;a++)for(const axis of [[1,0,0],[0,1,0],[0,0,1]]){
 const h=a*Math.PI/360,q=[...axis.map(v=>v*Math.sin(h)),Math.cos(h)],w=shoulderLift(q,side);
 assert.ok(w>=0&&w<=1&&Number.isFinite(w));assert.equal(w,shoulderLift(q.map(v=>-v),side));
 if(axis[1])assert.equal(w,0);poses++;
}
assert.ok(shoulderLift([0,0,Math.sin(Math.PI/6),Math.cos(Math.PI/6)],1)>.9);
const f=(x,y,z,l,r)=>{const a=clavicleWarp(x,y,z,-1),b=clavicleWarp(x,y,z,1);return [x,y,z].map((v,k)=>v+l*(a[k]-v)+r*(b[k]-v));};
for(let x=-.4;x<=.40001;x+=.02)for(let y=.3;y<=.66001;y+=.015)for(let z=-.16;z<=.16001;z+=.04)for(const [l,r] of [[1,0],[0,1],[1,1],[.35,.65]]){
 const p=f(x,y,z,l,r),d=Math.hypot(p[0]-x,p[1]-y,p[2]-z);maxMove=Math.max(maxMove,d);
 if(y<=.36||y>=.605||Math.abs(x)<=.075)assert.ok(d<1e-12);
 const e=1e-5,cols=[[e,0,0],[0,e,0],[0,0,e]].map(v=>f(x+v[0],y+v[1],z+v[2],l,r).map((v,k)=>(v-p[k])/e));
 const [a,b,c]=cols,det=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
 assert.ok(det>.65&&det<1.4);minDet=Math.min(minDet,det);maxDet=Math.max(maxDet,det);points++;
}
assert.ok(maxMove<.015);console.log({poses,points,maxMove,minDet,maxDet});
