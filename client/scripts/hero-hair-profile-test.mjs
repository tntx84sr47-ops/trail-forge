import assert from 'node:assert/strict';
import {heroHairProfile} from '../src/render/gfx/hero-hair-profile.mjs';
let count=0,maxError=0;
const dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0);
for(const age of [14,25,42])for(let i=0;i<25;i++)for(let j=0;j<24;j++)for(const v of [0,.25,.5,.75,1]){
 const phi=i/24*Math.PI/2,theta=j/24*2*Math.PI,n=[Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta)],p=[n[0]*.105,.065+n[1]*.12,.06+n[2]*.13];
 const r=heroHairProfile(p,n,v,age);assert.ok(r);
 assert.ok([...r.normal,...r.tangent,...r.side,r.length,r.width,r.gray].every(Number.isFinite));
 maxError=Math.max(maxError,Math.abs(dot(r.normal,r.tangent)),Math.abs(dot(r.normal,r.side)),Math.abs(dot(r.tangent,r.side)),...['normal','tangent','side'].map(k=>Math.abs(Math.hypot(...r[k])-1)));
 assert.ok(r.length>0&&r.length<.05&&r.width>0&&r.width<.002&&r.gray>=0&&r.gray<=.16);
 count++;
}
assert.equal(count,9000);assert.ok(maxError<1e-10);assert.equal(heroHairProfile([0,0,0],[0,0,0]),null);
console.log({count,maxError});
