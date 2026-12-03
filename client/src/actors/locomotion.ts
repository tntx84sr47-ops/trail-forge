/** Pure locomotion and sagittal two-link IK. No DOM, three.js or game state. */
export type Gait = 'idle'|'walk'|'run'|'sprint';
export const PI = Math.PI;
export const clamp = (x:number,a:number,b:number) => Math.max(a,Math.min(b,x));
export const smooth = (x:number) => {x=clamp(x,0,1);return x*x*(3-2*x);};
export function gaitForSpeed(speed:number):Gait {
  return speed<.22?'idle':speed<2.5?'walk':speed<5?'run':'sprint';
}
/** Contact-to-contact distance, in metres. Phase advances by PI per contact. */
export function stepLength(speed:number, legLength=.8, crouch=false):number {
  const scale=clamp(legLength/.8,.45,1.4);
  return scale*(crouch?.32:.38+.30*smooth((speed-.3)/2.2)+.36*smooth((speed-2.5)/4));
}
export function advancePhase(phase:number,distance:number,length:number):number {
  return phase+Math.max(0,distance)*PI/Math.max(.05,length);
}
export function contactsBetween(a:number,b:number):number {
  return Math.max(0,Math.floor(b/PI)-Math.floor(a/PI));
}
export interface IKResult {hip:number;knee:number;foot:number;reach:number;clamped:boolean}
/** Local +Z forward, -Y downward; positive knee bends back. Ankle pitch is level. */
export function solveLegInto(out:IKResult, forward:number, down:number, upper:number, lower:number, anklePitch=0):IKResult {
  upper=Math.max(.001,upper);lower=Math.max(.001,lower);
  const raw=Math.hypot(forward,down), d=clamp(raw,Math.abs(upper-lower)+.00001,upper+lower-.00001);
  const knee=Math.acos(clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
  const hip=Math.atan2(-forward,down)-Math.atan2(lower*Math.sin(knee),upper+lower*Math.cos(knee));
  out.hip=hip;out.knee=knee;out.foot=anklePitch-hip-knee;out.reach=d;out.clamped=Math.abs(raw-d)>1e-6;return out;
}
export function solveLeg(forward:number,down:number,upper:number,lower:number):IKResult {
  return solveLegInto({hip:0,knee:0,foot:0,reach:0,clamped:false},forward,down,upper,lower);
}
export interface FootSample {forward:number;lift:number;stance:boolean}
/** Left contact at phase=0, right at PI; continuous swing, no timer. */
export function footAt(out:FootSample,phase:number,length:number,speed:number,crouch=false):FootSample {
  const u=((phase/(2*PI))%1+1)%1;
  // Equal half cycles ensure contacts at the exact audio phase boundaries.
  out.stance=u<.5;
  const q=out.stance?u*2:(u-.5)*2;
  out.forward=length*(out.stance?.5-q:-.5+smooth(q));
  out.lift=out.stance?0:Math.sin(PI*q)**2*(crouch?.055:.09+.14*smooth(speed/6));
  return out;
}
export function poseHz(distance:number):number{return distance>60?0:distance>30?15:Infinity;}
export function angleDelta(a:number,b:number):number{return Math.atan2(Math.sin(a-b),Math.cos(a-b));}

/** Visual top height of the verified 2m foundation and G3 five-tread stairs. */
export function buildGroundHeight(kind:string,localZ:number):number {
  return kind==='foundation'?.25:kind==='stairs'?.24*clamp(Math.floor((localZ+1)*2.5)+1,1,5):0;
}
