import type {PoseVec} from '../../actors/pose.ts';
/** Additive torso/shoulder/head performance after Grounding.targets and BEFORE
 * CharacterMotion.update. Feet, hip/knee/ankle targets and world root remain
 * under existing Grounding. Do not apply during carry/aim/work/action overlays. */
export interface GaitPerformanceInput{dt:number;speed:number;phase:number;grade:number;turnRate:number;acceleration:number;anim:string;actionActive:boolean}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
export class HumanGaitPerformance{
 private grade=0;private lean=0;private weight=0;private turn=0;
 update(p:PoseVec,s:GaitPerformanceInput):void{
   const dt=clamp(s.dt,0,.1),speed=clamp(s.speed,0,8),phase=Number.isFinite(s.phase)?s.phase:0;
   const active=!s.actionActive&&['walk','run','sprint'].includes(s.anim)&&speed>.25;
   const k=1-Math.exp(-dt*10);
   this.weight+=(Number(active)-this.weight)*k;
   this.grade+=(clamp(s.grade,-.6,.6)-this.grade)*k;
   this.turn+=(clamp(s.turnRate,-3,3)-this.turn)*k;
   this.lean+=(clamp(s.acceleration,-6,6)*.010-this.lean)*k;
   if(!active)return; // never leak old pose into an authoritative work pose
   const a=this.weight,run=clamp((speed-1.5)/4,0,1),opposite=Math.sin(phase+.25);
   // Counter-rotation of the upper trunk, and head stabilization independent
   // of the body. Deliberately modest degrees, not exaggerated rocking.
   const roll=(.025+.025*run)*Math.cos(phase)*a;
   const yaw=(.035+.045*run)*opposite*a;
   const pitch=(Math.atan(this.grade)*.24+this.lean*.55)*a;
   p.torsoRX+=pitch;p.torsoRY+=yaw;p.torsoRZ+=roll-this.turn*.012*a;
   p.headRX-=pitch*.65;p.headRY-=yaw*.60;
   p.sLz+=.025*a*Math.cos(phase+.35);p.sRz-=.025*a*Math.cos(phase+.35);
   p.eLx-=.09*a*Math.max(0,opposite);p.eRx-=.09*a*Math.max(0,-opposite);
 }
 reset(){this.grade=this.lean=this.weight=this.turn=0;}
}
