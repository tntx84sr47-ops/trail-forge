import type {Surface} from './env';
import type {SoundName} from './bank';
export type Gait='walk'|'run'|'crouch'|'swim'|'horse'|'idle';
export interface PoseSample{phase:number;speed:number;anim:string}
export function gaitFor(anim:string,mounted:boolean,swimming:boolean,crouching:boolean,speed:number):Gait{
  if(speed<.45)return 'idle';if(mounted)return 'horse';if(swimming||anim==='swim')return 'swim';if(crouching||anim==='crouch')return 'crouch';if(anim==='run'||anim==='sprint')return 'run';return anim==='walk'||anim==='carry'?'walk':'idle';
}
export function gaitGain(gait:Gait,feet:string|undefined):number{
  const base=gait==='crouch'?.42:gait==='run'?.92:gait==='horse'?.82:.65;
  return base*(feet==='trail_boots'?1:feet==='hide_boots'?.88:.70);
}
export function stepSound(surface:Surface,gait:Gait):SoundName{return gait==='swim'?'swim':gait==='horse'?`hoof-${surface}`:`step-${surface}`;}
/** Half-stride crossings of the actual actor phase. Horse phase is a distance proxy
 * until the horse animator exposes a public phase. No timer for normal rigs. */
export class StrideClock{
  private previous=-1;private gait:Gait='idle';private horsePhase=0;
  reset():void{this.previous=-1;this.gait='idle';this.horsePhase=0;}
  tick(p:PoseSample|undefined,gait:Gait,dt:number,speed:number):boolean{
    if(gait==='idle'){this.reset();return false;}
    // G159: Dash/gallop (>7 m/s) denser hoof cadence so the mount reads as living audio
  if(gait==='horse')this.horsePhase+=Math.max(0,dt)*Math.max(0,speed)*(speed>7?6.2:4.5);
    const phase=gait==='horse'?this.horsePhase:p?.phase;
    if(phase===undefined||!Number.isFinite(phase)){this.reset();return false;}
    const beat=Math.floor(phase/Math.PI);
    if(this.gait!==gait||this.previous<0){this.gait=gait;this.previous=beat;return false;}
    const crossed=beat>this.previous;this.previous=beat;return crossed;
  }
}
