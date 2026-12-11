import assert from 'node:assert/strict';
import {postureWarp,postureStep,makePostureState} from '../src/render/gfx/hero-posture-study.mjs';
import {clavicleWarp} from '../src/render/gfx/hero-clavicle-study.mjs';
import {breathingWarp} from '../src/render/gfx/hero-body-life.mjs';
let states=0,excluded=0,maxStep=0,points=0,minDet=Infinity,maxDet=-Infinity,maxMove=0;
for(const age of [14,25,42])for(const anim of ['idle','walk','run','sprint','craft','swing_axe','crouch','mounted'])for(const speed of [0,.5,1.8,3.4])for(const accel of [-4,0,4])for(const contact of [false,true])for(const dt of [1/30,1/60,1/120]){
 const state=makePostureState();state.amount=.3;
 for(let i=0;i<40;i++){const before=state.amount,s=postureStep(state,dt,anim,speed,accel,age,contact);
  assert.ok(Math.abs(s.amount)<=1&&s.weights.every(v=>v>=0&&v<=1)&&s.weights[0]*s.weights[1]===0);
  if(contact||!['idle','walk','run','sprint'].includes(anim)){assert.equal(s.amount,0);assert.equal(s.eligible,false);excluded++;}
  else {assert.equal(s.eligible,true);maxStep=Math.max(maxStep,Math.abs(s.amount-before));}
  states++;
 }
}
const f=(x,y,z,s,compound)=>{const p=[x,y,z],a=postureWarp(x,y,z,s),b=breathingWarp(x,y,z),l=clavicleWarp(x,y,z,-1),r=clavicleWarp(x,y,z,1);return p.map((v,k)=>v+(a[k]-v)+(compound?(b[k]-v)+(l[k]-v)+(r[k]-v):0));};
for(let ix=-20;ix<=20;ix++)for(let iy=0;iy<=32;iy++)for(let iz=-8;iz<=8;iz++)for(const sign of [-1,1])for(const compound of [false,true]){
 const x=ix*.02,y=iy*.02,z=iz*.02,p=f(x,y,z,sign,compound),d=Math.hypot(...p.map((v,k)=>v-[x,y,z][k]));maxMove=Math.max(maxMove,d);
 if(!compound&&(y<=.14||y>=.56||Math.abs(x)>=.235))assert.ok(d<1e-12);
 const e=1e-5,[a,b,c]=[[e,0,0],[0,e,0],[0,0,e]].map(v=>f(x+v[0],y+v[1],z+v[2],sign,compound).map((v,k)=>(v-p[k])/e));
 const det=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
 assert.ok(det>.6&&det<1.5);minDet=Math.min(minDet,det);maxDet=Math.max(maxDet,det);points++;
}
console.log({states,excluded,maxStep,points,minDet,maxDet,maxMove});
