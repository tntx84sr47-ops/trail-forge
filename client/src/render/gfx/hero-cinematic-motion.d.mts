export type HeroMotionCourse='locomotion'|'turn'|'work'|'idle';
export interface HeroMotionState{ready:boolean;speed:number;heading:number;accel:number;turn:number}
export interface HeroMotionSample{pitch:number;roll:number;twist:number;swing:number;acceleration:number;turn:number}
export function heroMotionCourse(t:number,kind?:HeroMotionCourse):{speed:number;heading:number;anim:string;grip:number};
export function heroMotionStep(state:HeroMotionState,dt:number,speed:number,heading:number,phase:number,active:boolean):HeroMotionSample;
