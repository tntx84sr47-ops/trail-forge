/** Cosmetic sampling only. No changes to simulation, pose, world position or input.
 * Reject discontinuities before driving existing cloth and accessory springs.
 * A 0.5m allowance avoids treating ordinary substep jitter as a teleport.
 * High-speed mounted travel above the existing 9m/s cosmetic cap can rebase. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sampleHeroMotion(prev,x,z,yaw,dt){
 if(![x,z,yaw,dt].every(Number.isFinite)||dt<=0)
  return {valid:false,rebase:true,speed:0,accel:0,turn:0};
 const rebase=()=>({valid:true,rebase:true,speed:0,accel:0,turn:0});
 if(dt>.25||![prev.px,prev.pz,prev.yaw,prev.speed].every(Number.isFinite))return rebase();
 const distance=Math.hypot(x-prev.px,z-prev.pz);
 if(distance>9*dt+.5)return rebase();
 const speed=clamp(distance/dt,0,9);
 const dyaw=yaw-prev.yaw,turn=Math.atan2(Math.sin(dyaw),Math.cos(dyaw))/Math.min(.1,dt);
 return {valid:true,rebase:false,speed,accel:clamp((speed-prev.speed)/dt,-8,8),turn:clamp(turn,-4,4)};
}
