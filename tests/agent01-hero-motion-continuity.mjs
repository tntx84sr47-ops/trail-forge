import assert from 'node:assert/strict';
import {sampleHeroMotion} from '../client/src/actors/hero-motion-continuity.mjs';
import {secondaryTargets,springStep} from '../client/src/render/gfx/secondary-motion-data.mjs';
let checks=0;const ck=(x)=>{assert.ok(x);checks++};
for(const hz of [15,30,60,120])for(const velocity of [0,.4,1.6,3.4,6,9]){
 const dt=1/hz;let prev={px:0,pz:0,yaw:Math.PI-.01,speed:velocity};
 for(let i=0;i<hz;i++){
  const x=prev.px+velocity*dt,yaw=i===0?-Math.PI+.01:prev.yaw;
  const a=sampleHeroMotion(prev,x,0,yaw,dt);
  ck(a.valid&&!a.rebase);ck(Math.abs(a.speed-velocity)<1e-9);ck(Math.abs(a.accel)<1e-8);
  ck(Math.abs(a.turn)<=4);if(i===0)ck(Math.abs(a.turn-.02/dt)<1e-9);
  prev={px:x,pz:0,yaw,speed:a.speed};
 }
 for(const jump of [3,20,1000]){
  const a=sampleHeroMotion(prev,prev.px+jump,prev.pz,prev.yaw,dt);
  assert.deepEqual(a,{valid:true,rebase:true,speed:0,accel:0,turn:0});checks++;
  const targets=secondaryTargets(a.speed,a.accel,a.turn,0,0);
  ck(Object.values(targets).every(x=>x===0));
  const next=sampleHeroMotion({px:prev.px+jump,pz:prev.pz,yaw:prev.yaw,speed:0},prev.px+jump,prev.pz,prev.yaw,dt);
  ck(next.valid&&!next.rebase&&next.speed===0&&next.accel===0);
  const spring=springStep(0,0,targets.bagPitch,3.2,dt);
  ck(spring.every(x=>x===0));
 }
 const lag=sampleHeroMotion(prev,prev.px,prev.pz,prev.yaw,.4);ck(lag.rebase&&lag.speed===0);
 const bad=sampleHeroMotion(prev,NaN,0,0,dt);ck(!bad.valid&&bad.rebase);
 const recover=sampleHeroMotion({...prev,px:NaN},0,0,0,dt);ck(recover.valid&&recover.rebase);
}
for(const dt of [0,-1,NaN,Infinity])ck(!sampleHeroMotion({px:0,pz:0,yaw:0,speed:0},0,0,0,dt).valid);
console.log(checks+' motion continuity checks passed');
