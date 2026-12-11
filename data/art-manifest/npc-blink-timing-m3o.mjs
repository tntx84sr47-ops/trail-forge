// M3o procedural blink timing study. Pure deterministic, no scheduler or runtime hook.
const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth5=x=>{x=clamp(x);return clamp(x*x*x*(10+x*(-15+6*x)));};
export function blinkWeight(t,{close=.085,hold=.025,open=.145,delay=0,linear=false}={}){
 if(![t,close,hold,open,delay].every(Number.isFinite)||close<=0||hold<0||open<=0||delay<0)throw Error('invalid blink timing');
 const x=t-delay,f=linear?clamp:smooth5;
 if(x<=0||x>=close+hold+open)return 0;
 if(x<close)return f(x/close);
 if(x<=close+hold)return 1;
 return 1-f((x-close-hold)/open);
}
export function blinkPair(t,{offset=.008,linear=false}={}){
 return [blinkWeight(t,{linear}),blinkWeight(t,{linear,delay:offset}),0];
}
export function timingMetrics(fn,{hz=1000,duration=.32}={}){
 if(!Number.isInteger(hz)||hz<100||hz>10000||!Number.isFinite(duration)||duration<=0||duration>2)throw Error('invalid timing sample');
 const dt=1/hz,w=Array.from({length:Math.ceil(duration*hz)+1},(_,i)=>fn(i*dt));
 const d=w.slice(1).map((v,i)=>(v-w[i])/dt),a=d.slice(1).map((v,i)=>(v-d[i])/dt),j=a.slice(1).map((v,i)=>(v-a[i])/dt),max=v=>Math.max(...v.map(Math.abs));
 return {samples:w.length,peakVelocity:max(d),peakAcceleration:max(a),peakJerk:max(j),startVelocity:d[0],endVelocity:d.at(-1),closedSamples:w.filter(x=>x===1).length,range:[Math.min(...w),Math.max(...w)]};
}
