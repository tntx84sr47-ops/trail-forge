export interface SecondaryTargets {hairPitch:number;hairRoll:number;clothPitch:number;clothRoll:number;bagPitch:number;bagRoll:number}
export function springStep(x:number,v:number,target:number,frequency:number,dt:number):[number,number];
export function secondaryTargets(speed:number,accel:number,turn:number,wind:number,phase:number):SecondaryTargets;
