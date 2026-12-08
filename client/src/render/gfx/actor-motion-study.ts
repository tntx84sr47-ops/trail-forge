/** ART-09c: pure visual secondary-motion signals; no physics or action events.
 * Existing Poser/Grounding still own body locomotion and foot IK.
 * Speech envelope is supplied by dialogue/audio owner, never guessed from 'talk'. */
export const unit=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const smooth=(x:number)=>{x=unit(x);return x*x*(3-2*x);};
const frac=(x:number)=>x-Math.floor(x);
export interface FaceSignals{blink:number;gazeX:number;gazeY:number;jaw:number;smile:number;brow:number}
export interface FaceInput{time:number;seed:number;gazeX:number;gazeY:number;speech:number;expression:'neutral'|'warm'|'concerned'}
export function faceSignals(s:FaceInput):FaceSignals{
 const t=Math.max(0,Number.isFinite(s.time)?s.time:0),seed=frac(Number.isFinite(s.seed)?s.seed:0);
 const cycle=4.1+seed*1.7,phase=frac((t+seed*cycle)/cycle)*cycle;
 // Brief closure, slightly slower reopening, no periodic grin.
 const blink=phase<.065?smooth(phase/.065):phase<.19?1-smooth((phase-.065)/.125):0;
 return {blink,gazeX:clamp(s.gazeX,-1,1),gazeY:clamp(s.gazeY,-1,1),jaw:unit(s.speech)*.008,smile:s.expression==='warm'?.0025:0,brow:s.expression==='concerned'?.003:0};
}
export interface ClothSignals {bend:number;twist:number;swing:number}
export class ClothMotion{
 private x=0;private v=0;
 update(dt:number,speed:number,acceleration:number,turn:number,phase:number):ClothSignals{
  dt=clamp(dt,0,.1);speed=clamp(speed,0,10);const a=clamp(acceleration,-8,8),r=clamp(turn,-4,4);
  const goal=clamp(.013*a+.011*speed*Math.sin(Number.isFinite(phase)?phase:0),-.09,.09);
  // Exact critically damped spring for piecewise constant target, stable at 15Hz.
  const w=14,e=Math.exp(-w*dt),d=this.x-goal,k=this.v+w*d;
  this.x=goal+(d+k*dt)*e;this.v=(this.v-w*k*dt)*e;
  return {bend:clamp(this.x,-.09,.09),twist:clamp(r*.012,-.048,.048),swing:clamp(this.v*.024,-.024,.024)};
 }
 reset(){this.x=this.v=0;}
}
export type HorseGait='walk'|'trot'|'gallop';
const OFFSET:Record<HorseGait,readonly number[]>={walk:[.25,.75,0,.5],trot:[0,.5,.5,0],gallop:[.68,.82,0,.15]};
const DUTY:Record<HorseGait,number>={walk:.65,trot:.52,gallop:.38};
export interface HoofSample{forward:number;lift:number;stance:boolean}
/** phase in cycles; stride is actual distance per cycle, not contact-to-contact.
 * World-relative stance x = phase*stride+forward is constant within stance.
 * Gait selection/transitions remain the fauna owner's responsibility. */
export function hoofTrack(phase:number,index:number,gait:HorseGait,stride:number):HoofSample{
 const u=frac((Number.isFinite(phase)?phase:0)-(OFFSET[gait][index]??0));
 const duty=DUTY[gait],length=clamp(stride,.10,3.2),travel=length*duty;
 if(u<duty)return{forward:travel/2-u*length,lift:0,stance:true};
 const q=(u-duty)/(1-duty),height=gait==='walk'?.10:gait==='trot'?.19:.28;
 // Cubic Hermite matches stance velocity at both boundaries. It gives a
 // small natural back/forth overshoot instead of a velocity discontinuity.
 const d=-length*(1-duty),q2=q*q,q3=q2*q;
 const forward=(2*q3-3*q2+1)*(-travel/2)+(q3-2*q2+q)*d+(-2*q3+3*q2)*(travel/2)+(q3-q2)*d;
 return {forward,lift:height*Math.sin(Math.PI*q)**2,stance:false};
}
export interface EquineIK{upper:number;lower:number;clamped:boolean;reach:number}
export function equineLegIK(forward:number,down:number,upper:number,lower:number,bend:1|-1):EquineIK{
 upper=clamp(upper,.05,2);lower=clamp(lower,.05,2);forward=clamp(forward,-4,4);down=clamp(down,.01,4);
 const raw=Math.hypot(forward,down),reach=clamp(raw,Math.abs(upper-lower)+.0001,upper+lower-.0001);
 const joint=bend*Math.acos(clamp((reach*reach-upper*upper-lower*lower)/(2*upper*lower),-1,1));
 return {upper:Math.atan2(forward,down)-Math.atan2(lower*Math.sin(joint),upper+lower*Math.cos(joint)),lower:joint,clamped:Math.abs(raw-reach)>1e-6,reach};
}
