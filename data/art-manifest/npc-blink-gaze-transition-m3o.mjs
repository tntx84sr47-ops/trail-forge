// M3o: a bounded gaze transition with blink synchronization; offline study.
const clamp=x=>Math.max(0,Math.min(1,x));
export function gazeTransition(t,{from=[0,0],to=[20,-12],start=.025,duration=.10}={}){
 if(![t,start,duration,...from,...to].every(Number.isFinite)||from.length!==2||to.length!==2||duration<=0||start<0||[...from,...to].some((v,i)=>Math.abs(v)>(i%2?15:25)))throw Error('invalid gaze transition');
 const q=clamp((t-start)/duration),f=clamp(q*q*q*(10+q*(-15+6*q)));return from.map((x,i)=>x+(to[i]-x)*f);
}
export function replayBlinkGaze(t,blinkPair,settings={}){
 const {offset=.008,linear=false,...gaze}=settings;
 return {weights:blinkPair(t,{offset,linear}),gaze:gazeTransition(t,gaze)};
}
