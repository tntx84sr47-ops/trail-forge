import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trouserCut} from '../src/render/gfx/hero-trouser-cut.mjs';
import {connectedCuffFit} from '../src/render/gfx/hero-cuff-fit.mjs';
import {blendDualQuat,dualQuatPoint,packRigidDualQuat} from '../src/render/gfx/hero-dual-quat.mjs';
const d=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-connected-outfit.json',import.meta.url))),t=JSON.parse(readFileSync(new URL('../../data/art-manifest/hero-outfit-tailoring.json',import.meta.url)));
const area=(p,a,b,c)=>{const x=p[3*b]-p[3*a],y=p[3*b+1]-p[3*a+1],z=p[3*b+2]-p[3*a+2],u=p[3*c]-p[3*a],v=p[3*c+1]-p[3*a+1],w=p[3*c+2]-p[3*a+2];return Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2;};
let n=0,stats=[{min:Infinity,max:0,low:0},{min:Infinity,max:0,low:0}];
for(const build of [0,.5,1]){
 const r=connectedCuffFit(trouserCut(d,t,build)),rest=r.positions,idx=r.indices,posed=[new Float64Array(rest.length),new Float64Array(rest.length)],areas=[];
 for(let j=0;j<idx.length;j+=3)areas.push(area(rest,idx[j],idx[j+1],idx[j+2]));
 for(const hip of [-35,-15,0,15,35])for(const knee of [0,25,50,75])for(const other of [-20,0,20])for(const ankle of [-20,0,20]){
  const ang=[0,hip,hip-knee,other,other-25,hip-knee+ankle,other-25-ankle].map(a=>a*Math.PI/180),cos=ang.map(Math.cos),sin=ang.map(Math.sin),py=[.92,.9,.5,.9,.5,.1,.1],qy=[.92,.9,.9-.4*cos[1],.9,.9-.4*cos[3],.9-.4*cos[1]-.4*cos[2],.9-.4*cos[3]-.4*cos[4]],qz=[0,0,-.4*sin[1],0,-.4*sin[3],-.4*sin[1]-.4*sin[2],-.4*sin[3]-.4*sin[4]],pack=new Float64Array(56),blend=new Float64Array(8),tmp=new Float64Array(3);
  for(let b=0;b<7;b++)packRigidDualQuat(pack,b*8,Math.sin(ang[b]/2),0,0,Math.cos(ang[b]/2),0,qy[b]-cos[b]*py[b],qz[b]-sin[b]*py[b]);
  for(let i=0;i<rest.length/3;i++){
   let x=0,y=0,z=0;
   for(let k=0;k<4;k++){const b=r.skinIndices[i*4+k],w=r.skinWeights[i*4+k],dy=rest[i*3+1]-py[b],dz=rest[i*3+2];x+=w*rest[i*3];y+=w*(qy[b]+cos[b]*dy-sin[b]*dz);z+=w*(qz[b]+sin[b]*dy+cos[b]*dz);}
   posed[0].set([x,y,z],i*3);blendDualQuat(blend,pack,r.skinIndices,r.skinWeights,i*4);dualQuatPoint(tmp,blend,...rest.slice(i*3,i*3+3));posed[1].set(tmp,i*3);
  }
  for(let j=0;j<idx.length;j+=3){for(let k=0;k<2;k++){const ratio=area(posed[k],idx[j],idx[j+1],idx[j+2])/areas[j/3],s=stats[k];assert.ok(Number.isFinite(ratio));if(ratio<.15)s.low++;s.min=Math.min(s.min,ratio);s.max=Math.max(s.max,ratio);}n++;}
 }
}
assert.equal(n,1112400);assert.ok(stats[1].low===0&&stats[1].min>.15&&stats[0].low>0);console.log({n,stats});
