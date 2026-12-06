import {clamp,poseHz,smooth} from './locomotion';
export type QuadGait='idle'|'walk'|'trot'|'gallop';
export function quadGait(speed:number):QuadGait{return speed<.18?'idle':speed<2?'walk':speed<4.8?'trot':'gallop';}
// FL, FR, HL, HR; walk LH→LF→RH→RF, diagonal trot, right-lead gallop.
const WALK=[.25,.75,0,.5],TROT=[0,.5,.5,0],GALLOP=[.68,.82,0,.15];
export function legOffset(gait:QuadGait,index:number):number{return (gait==='walk'?WALK:gait==='trot'?TROT:GALLOP)[index]??0;}
/**
 * G187: soft mix across walk→trot→gallop so Dash on/off does not snap leg phase.
 * Weights sum to ≤1; idle is residual when speed is near 0.
 */
export function gaitWeights(speed:number):{walk:number;trot:number;gallop:number}{
  const gallop=smooth((speed-4.2)/1.4);
  const trot=smooth((speed-1.6)/1.2)*(1-gallop);
  const walk=smooth((speed-.12)/.9)*(1-trot-gallop);
  return {walk,trot,gallop};
}
/** Blended phase offset (0..1) for leg index under current speed. */
export function blendedLegOffset(speed:number,index:number):number{
  const w=gaitWeights(speed);
  return (WALK[index]??0)*w.walk+(TROT[index]??0)*w.trot+(GALLOP[index]??0)*w.gallop;
}
export interface AnimalSample {bob:number;pitch:number;roll:number;wing:number;tail:number;head:number;leg0:number;leg1:number;leg2:number;leg3:number}
export function freshAnimalSample():AnimalSample{return {bob:0,pitch:0,roll:0,wing:0,tail:0,head:0,leg0:0,leg1:0,leg2:0,leg3:0};}
export const BIRDS=new Set(['bird','ibis','heron','pelican','flamingo','peacock','spoonbill','crane','osprey']);
export const WATER=new Set(['fish','manatee','snook','tarpon']);
export const REPTILES=new Set(['alligator','crocodile','anolis_green','anolis_brown','iguana','gecko','skink','gopher_tortoise']);
export function animalRate(kind:string,speed:number,fear:number):number{
  if(BIRDS.has(kind))return 1.3+smooth(speed/4)*1.5;
  if(WATER.has(kind))return kind==='manatee'?.45:.8+speed*.45;
  if(kind==='frog'||kind==='rabbit')return .65+speed*.7;
  return .7+speed*.55+clamp(fear,0,1)*.2;
}
export function sampleAnimal(out:AnimalSample,kind:string,phase:number,speed:number,fear=0,vertical=0):AnimalSample{
  out.bob=out.pitch=out.roll=out.wing=out.tail=out.head=out.leg0=out.leg1=out.leg2=out.leg3=0;
  const a=phase*Math.PI*2,move=smooth(speed/.5),alert=clamp(fear,0,1);const s=Math.sin(a);
  out.head=.08*Math.sin(a*.32)+alert*.16;
  if(BIRDS.has(kind)){
    const glide=speed>3.5&&vertical>=-.15;out.wing=(glide?.14:.74)*Math.sin(a);out.bob=glide?.025*Math.sin(a):.07*Math.sin(a);out.pitch=clamp(vertical*.07,-.22,.22);out.roll=.05*s;return out;
  }
  if(WATER.has(kind)){out.tail=s*(kind==='manatee'?.24:.55);out.pitch=.06*s;out.roll=.025*Math.cos(a);out.bob=.035*s;return out;}
  if(kind==='frog'||kind==='rabbit'){const h=Math.max(0,Math.sin(a));out.bob=h*h*(kind==='frog'?.17:.22)*move;out.pitch=.13*Math.cos(a)*move;out.leg0=out.leg1=.4*s*move;out.leg2=out.leg3=-.6*s*move;return out;}
  const reptile=REPTILES.has(kind);
  const gw=gaitWeights(speed);
  const amp=(reptile?.27:.37*gw.walk+.53*gw.trot+.85*gw.gallop)*move;
  if(move>0.02){
    out.leg0=Math.sin(a-blendedLegOffset(speed,0)*2*Math.PI)*amp;out.leg1=Math.sin(a-blendedLegOffset(speed,1)*2*Math.PI)*amp;
    out.leg2=Math.sin(a-blendedLegOffset(speed,2)*2*Math.PI)*amp;out.leg3=Math.sin(a-blendedLegOffset(speed,3)*2*Math.PI)*amp;
  }
  const bobBase=reptile?.014:.045*gw.walk+.07*gw.trot+.12*gw.gallop;
  out.bob=bobBase*Math.abs(Math.sin(a))*move;out.roll=(reptile?.06:.035)*s*move;out.tail=(reptile?.38:.14)*s*move;
  out.pitch=(.025*gw.walk+.05*gw.trot+.10*gw.gallop)*s*move;out.head+=alert*.08*Math.sin(a*2);return out;
}
export class PoseGate{
  private elapsed=0;private credit=0;
  tick(dt:number,distance:number):number{
    const hz=poseHz(distance);if(hz===0){this.elapsed=this.credit=0;return 0;}
    dt=Math.max(0,dt);this.elapsed+=dt;this.credit+=dt;
    if(hz===Infinity||this.credit+1e-9>=1/hz){const t=this.elapsed;this.elapsed=0;this.credit=hz===Infinity?0:Math.max(0,this.credit-1/hz);return Math.min(.15,t);}return 0;
  }
}
