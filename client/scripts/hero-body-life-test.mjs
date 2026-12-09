import assert from 'node:assert/strict';
import {neckWarp,breathingWarp,breathStep} from '../src/render/gfx/hero-body-life.mjs';
// Reproduce the existing neck loft before angular UV splitting.
const rings=[[.565,-.004,.060,.060],[.635,-.004,.061,.061],[.71,0,.055,.052],[.735,.008,.064,.064]];
const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t),rs=[];
for(let i=0;i<3;i++)for(let j=0;j<3;j++)rs.push(rings[i].map((_,k)=>cat(rings[Math.max(0,i-1)][k],rings[i][k],rings[i+1][k],rings[Math.min(3,i+2)][k],j/3)));
rs.push(rings[3]);
const p=rs.flatMap(([y,z,a,b])=>Array.from({length:24},(_,i)=>[a*Math.cos(i*Math.PI/12),y,z+b*Math.sin(i*Math.PI/12)]));
p.push([0,.565,-.004],[0,.735,.008]);
const pivot=[0,.84,0],rot=(x,y,z)=>{const c=Math.cos,s=Math.sin;return [c(y)*c(z),c(x)*s(z)+s(x)*s(y)*c(z),s(x)*s(z)-c(x)*s(y)*c(z),-c(y)*s(z),c(x)*c(z)-s(x)*s(y)*s(z),s(x)*c(z)+c(x)*s(y)*s(z),s(y),-s(x)*c(y),c(x)*c(y)];};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
let states=0,minDet=Infinity,maxMove=0,maxNormalError=0;
for(const x of [-.17,0,.17])for(const y of [-.17,0,.17])for(const z of [-.17,0,.17]){
 const r=rot(x,y,z);
 for(const v of p){
  const n=[0,0,1],a=neckWarp(v,n,pivot,r),disp=Math.hypot(...a.p.map((x,i)=>x-v[i]));
  minDet=Math.min(minDet,a.det);maxMove=Math.max(maxMove,disp);
  if(v[1]<=.585)assert.equal(disp,0);
  if(v[1]>=.735){const q=v.map((x,i)=>x-pivot[i]),target=q.map((_,i)=>pivot[i]+r[i]*q[0]+r[i+3]*q[1]+r[i+6]*q[2]);assert.ok(Math.hypot(...target.map((x,i)=>x-a.p[i]))<1e-12);}
  for(const k of [0,1]){const u=v.slice();u[k]+=1e-7;const b=neckWarp(u,n,pivot,r),tangent=b.p.map((x,i)=>(x-a.p[i])/1e-7);maxNormalError=Math.max(maxNormalError,Math.abs(dot(a.n,tangent)));}
  states++;
 }
}
let breathStates=0,minHz=Infinity,maxHz=0;
for(const dt of [1/120,1/60,1/30,.1]){
 const state={phase:0,load:0,gate:1};
 for(let i=0;i<Math.ceil(90/dt);i++){
  const t=i*dt,anim=t<10?'idle':t<35?'run':t<70?'idle':'craft',v=breathStep(state,dt,anim==='run'?3.4:0,anim);
  assert.ok(Number.isFinite(v.weight)&&v.weight>=0&&v.weight<=1);minHz=Math.min(minHz,v.hz);maxHz=Math.max(maxHz,v.hz);breathStates++;
 }
 assert.ok(state.load<1e-5&&state.gate<1e-5);
}
let warpStates=0,maxChest=0;
for(let yi=0;yi<=75;yi++)for(let xi=-30;xi<=30;xi++){
 const v=[xi/100,yi/100,.145],w=breathingWarp(...v),d=Math.hypot(...w.map((x,i)=>x-v[i]));
 if(yi<=13||yi>=53||Math.abs(xi)>=25)assert.equal(d,0);
 maxChest=Math.max(maxChest,d);warpStates++;
}
assert.equal(states,6534);assert.equal(breathStates,19800);assert.equal(warpStates,4636);
assert.ok(minDet>.8&&maxNormalError<1e-6&&maxChest<.006&&minHz>=.22&&maxHz<=.52);
console.log({states,minDet,maxMove,maxNormalError,breathStates,warpStates,maxChest,minHz,maxHz});
