import {hoofTrack,type HoofSample,type HorseGait} from './actor-motion-study.ts';
const G=['walk','trot','gallop'] as const;
const finite=(x:number)=>Number.isFinite(x)?x:0;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,finite(x)));
const smooth=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const STRIDE={walk:.9,trot:1.3,gallop:1.9};
/** Continuous distance phase, smoothed gait blending. The output is a pose
 * preview, not a world-space contact solver on slopes/turns. During gait
 * cross-fades contact is advisory; world IK must own final stance anchors. */
export class EquineGaitBlend{
 private phase=0;
 private speed=0;
 private weights=[1,0,0];
 private out:HoofSample[]=Array.from({length:4},()=>({forward:0,lift:0,stance:true}));
 update(dt:number,speed:number):readonly HoofSample[]{
  dt=clamp(dt,0,.1);const target=clamp(speed,0,8);
  this.speed+=(target-this.speed)*(1-Math.exp(-dt*8));
  const gallop=smooth((this.speed-4.2)/1.4),trot=smooth((this.speed-1.6)/1.2)*(1-gallop);
  const w=[1-trot-gallop,trot,gallop],stride=w.reduce((a,v,i)=>a+v*STRIDE[G[i]!],0);
  const gain=1-Math.exp(-dt*7);for(let i=0;i<3;i++)this.weights[i]!+=(w[i]!-this.weights[i]!)*gain;
  const motion=smooth((this.speed-.08)/.65);
  this.phase+=this.speed*dt/stride;
  for(let i=0;i<4;i++){
   let forward=0,lift=0,contact=0;
   for(let j=0;j<3;j++){
    const g:HorseGait=G[j]!,q=hoofTrack(this.phase,i,g,STRIDE[g]),a=this.weights[j]!;
    forward+=a*q.forward;lift+=a*q.lift;contact+=a*Number(q.stance);
   }
   const q=this.out[i]!;q.forward=forward*motion;q.lift=lift*motion;q.stance=motion<.02||contact>.99;
  }
  return this.out;
 }
 reset(){this.phase=this.speed=0;this.weights=[1,0,0];for(const q of this.out){q.forward=q.lift=0;q.stance=true;}}
}
