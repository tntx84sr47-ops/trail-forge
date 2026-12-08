/** Render-only locomotion signal. Never writes authoritative position, collision,
 * stamina, input or network state. Feed actual rendered world positions per actor.
 * Positive travel grade means uphill; leanForward is a semantic angle, not a rig axis.
 */
export interface GaitSample { x:number;y:number;z:number;dt:number; grounded:boolean; reset?:boolean }
export interface GaitOutput { speed:number; grade:number; phase:number; moving:number; leanForward:number; strideScale:number; swingLift:number; leftContact:boolean; rightContact:boolean }
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const TAU=Math.PI*2;
export class SlopeGaitVisual {
 private previous:{x:number;y:number;z:number}|undefined;
 private speed=0;
 private grade=0;
 private phase=0;
 private moving=0;
 /** Nominal distance of one full left/right cycle, in world metres. */
 private readonly cycleDistance:number;constructor(cycleDistance:number=.95) {this.cycleDistance=cycleDistance;}
 reset(){this.previous=undefined;this.speed=0;this.grade=0;this.phase=0;this.moving=0;}
 update(s:GaitSample):GaitOutput{
   if(![s.x,s.y,s.z,s.dt].every(Number.isFinite)||s.dt<=0) return this.output();
   const prev=this.previous;
   this.previous={x:s.x,y:s.y,z:s.z};
   if(!prev||s.reset||!s.grounded||s.dt>.2){
     this.speed=0;this.grade=0;this.moving=0;this.phase=0;return this.output();
   }
   const dx=s.x-prev.x,dz=s.z-prev.z,dy=s.y-prev.y;
   const distance=Math.hypot(dx,dz);
   if(distance>Math.max(1,s.dt*14)||Math.abs(dy)>.8){
     this.speed=0;this.grade=0;this.moving=0;this.phase=0;return this.output();
   }
   const dt=s.dt, blend=1-Math.exp(-dt*12);
   const measured=distance/dt;
   const targetMoving=measured>.09?1:0;
   this.speed=mix(this.speed,targetMoving?measured:0,blend);
   this.moving=mix(this.moving,targetMoving,1-Math.exp(-dt*16));
   // Only estimate grade from meaningful movement. Tiny jitter cannot flip slope.
   const grade=distance>.012?clamp(dy/distance,-.75,.75):this.grade;
   this.grade=mix(this.grade,targetMoving?grade:0,1-Math.exp(-dt*8));
   // Distance-driven cycle: no phase advance while position is stationary.
   const strideScale=clamp(1-Math.max(0,-this.grade)*.30-Math.max(0,this.grade)*.12,.74,1);
   if(targetMoving) this.phase=(this.phase+TAU*distance/(Math.max(.2,this.cycleDistance)*strideScale))%TAU;
   return this.output();
 }
 private output():GaitOutput{
   const g=this.grade,m=this.moving;
   return {speed:this.speed,grade:g,phase:this.phase,moving:m,
     leanForward:clamp(g*.22,-.13,.16)*m,
     strideScale:clamp(1-Math.max(0,-g)*.30-Math.max(0,g)*.12,.74,1),
     swingLift:Math.max(0,g)*.09*m,
     leftContact:m<.05||this.phase<Math.PI,
     rightContact:m<.05||this.phase>=Math.PI};
 }
}
/** Bounded visual ground correction for a posed sole. Caller samples visible terrain
 * and applies result to ankle/hip IK only; no position/collision changes. */
export function soleCorrection(soleY:number,groundY:number,contact:boolean,limit=.12):number{
 if(!contact||!Number.isFinite(soleY)||!Number.isFinite(groundY))return 0;
 const safeLimit=Number.isFinite(limit)?clamp(limit,0,.2):.12;
 return clamp(groundY-soleY,-safeLimit,safeLimit);
}

/** Preferred integration with the existing Grounding: derive travel slope from the
 * SAME visual ground surface used by the current IK, not root height (which can
 * include interpolation, crouch and platform fixes). Never run two IK solvers. */
export function travelSlope(heightAt:(x:number,z:number)=>number,x:number,z:number,dx:number,dz:number,span=.35):number{
 const d=Math.hypot(dx,dz);
 if(!Number.isFinite(d)||d<.0001||!Number.isFinite(span)||span<=0)return 0;
 const ux=dx/d,uz=dz/d;
 const a=heightAt(x-ux*span,z-uz*span),b=heightAt(x+ux*span,z+uz*span);
 return Number.isFinite(a)&&Number.isFinite(b)?clamp((b-a)/(2*span),-.75,.75):0;
}
export function slopePoseModifiers(grade:number,moving:number){
 const g=Number.isFinite(grade)?clamp(grade,-.75,.75):0;
 const m=Number.isFinite(moving)?clamp(moving,0,1):0;
 return {strideScale:1-m*(Math.max(0,-g)*.30+Math.max(0,g)*.12),
 leanForward:clamp(g*.22,-.13,.16)*m, uphillLift:Math.max(0,g)*.09*m};
}
