export type HeroMotionSample={valid:boolean;rebase:boolean;speed:number;accel:number;turn:number};
export function sampleHeroMotion(prev:{px:number;pz:number;yaw:number;speed:number},x:number,z:number,yaw:number,dt:number):HeroMotionSample;
