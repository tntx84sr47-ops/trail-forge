/** Stable critically-damped cosmetic spring; units radians, seconds. No gameplay effects. */
export function springStep(x,v,target,frequency,dt){
 const safe=(n,d)=>Number.isFinite(n)?n:d;
 x=safe(x,0);v=safe(v,0);target=safe(target,0);
 dt=Math.max(0,Math.min(.25,safe(dt,0)));const w=2*Math.PI*Math.max(.1,Math.min(12,safe(frequency,2)));
 const e=Math.exp(-w*dt),d=x-target,c=v+w*d;
 return [target+(d+c*dt)*e,(v-w*c*dt)*e];
}
export function secondaryTargets(speed,accel,turn,wind,phase){
 const u=(x,a,b)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
 const s=u(speed,0,12)/12,a=u(accel,-8,8)/8,t=u(turn,-1,1),w=u(wind,-1,1);
 const p=Number.isFinite(phase)?phase:0;
 return {hairPitch:u(-s*.26-a*.11+Math.sin(p)*.035*s,-.38,.14),hairRoll:u(t*.20+w*.15,-.30,.30),
  clothPitch:u(-s*.16-a*.09+Math.sin(p+.9)*.055*s,-.30,.17),clothRoll:u(t*.14+w*.20,-.30,.30),
  bagPitch:u(-a*.18+Math.sin(p*2)*.035*s,-.23,.23),bagRoll:u(t*.20,-.22,.22)};
}
