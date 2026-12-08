export type PerformanceMode='idle'|'talk'|'listen'|'walk'|'work';
export type PerformanceEmotion='neutral'|'warm'|'concern'|'surprise';
export interface ActorSample {blink:number;breath:number;headYaw:number;headPitch:number;brow:number;mouth:number;smile:number;torsoRoll:number;gesture:number;stance:number}
export function actorHash(id:string,salt?:number):number;
export function actorTemper(id:string,role?:string):{breathHz:number;blinkPeriod:number;gestureGain:number;strideGain:number;shoulder:number;phase:number;hand:number};
export function actorSample(id:string,role:string,t:number,mode?:PerformanceMode,emotion?:PerformanceEmotion,lookYaw?:number,lookPitch?:number):ActorSample;
