import assert from 'node:assert/strict';
import {BOOT_LIMITS,bootProfile,soleProfile,leatherDetails,soleDetail} from '../src/render/gfx/hero-boot-study.mjs';
const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
let n=0,bounds=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]],maxMove=0;
for(const [part,rows,step,seg] of [['upper',bootProfile(),4,48],['sole',soleProfile(),3,56]]){
 const rings=[];
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<step;j++)rings.push(rows[i].map((_,k)=>cat(rows[Math.max(0,i-1)][k],rows[i][k],rows[i+1][k],rows[Math.min(rows.length-1,i+2)][k],j/step)));
 rings.push(rows.at(-1));
 for(const [y,z,rx,rz] of rings)for(let j=0;j<seg;j++){
  const a=j/seg*Math.PI*2,x=rx*Math.cos(a),zz=z+rz*Math.sin(a),s=part==='upper'?leatherDetails(x,y,zz,a):soleDetail(y,a);
  const v=[x+Math.cos(a)*s.d,part==='upper'?y:Math.max(BOOT_LIMITS.floor,y),Math.max(BOOT_LIMITS.heel,Math.min(BOOT_LIMITS.toe,zz+Math.sin(a)*s.d))];
  assert.ok(v.every(Number.isFinite)&&s.tone>=.76&&s.tone<=1.05);
  assert.ok(v[1]>=BOOT_LIMITS.floor&&v[2]>=BOOT_LIMITS.heel&&v[2]<=BOOT_LIMITS.toe);
  v.forEach((x,k)=>{bounds[k][0]=Math.min(bounds[k][0],x);bounds[k][1]=Math.max(bounds[k][1],x);});
  maxMove=Math.max(maxMove,Math.abs(s.d));n++;
 }
}
assert.equal(n,2144);assert.equal(bounds[1][0],BOOT_LIMITS.floor);assert.ok(maxMove<.008);
console.log({n,bounds,maxMove});
