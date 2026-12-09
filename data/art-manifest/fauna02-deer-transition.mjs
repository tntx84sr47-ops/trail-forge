import {deerRunConfig,deerTerrainPose} from "./fauna02-deer-terrain.mjs";
// Contact-event planner: stance anchors stay in world space even while gait phase and speed change.
export function deerTransition(mesh,from,to,cycle,{span=3,originZ=0,height=()=>0,lead=1}={}){
 if(!Number.isFinite(cycle)||!Number.isFinite(span)||span<2||span>8)throw Error("transition span 2..8 cycles");
 const a=deerRunConfig(from),b=deerRunConfig(to),clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);},mix=(x,y,t)=>x+(y-x)*t;
 const blend=u=>smooth(u/span),integral=u=>{if(u<=0)return 0;if(u>=span)return u-span/2;const x=u/span;return span*(x*x*x-.5*x*x*x*x);},distance=u=>a.stride*u+(b.stride-a.stride)*integral(u),time=u=>a.period*u+(b.period-a.period)*integral(u);
 const offset=(i,u)=>{const j=lead===1?i:i^1,d=((b.offset[j]-a.offset[j]+1.5)%1)-.5;return a.offset[j]+d*blend(u);},duty=u=>mix(a.duty,b.duty,blend(u)),q=(i,u)=>u+offset(i,u);
 function root(fn,n){let lo=n-2,hi=n+2;for(let j=0;j<48;j++){const m=(lo+hi)/2;if(fn(m)<n)lo=m;else hi=m;}return(lo+hi)/2;}
 const c={};for(const k of ["period","stride","duty","lift","drop","bob"])c[k]=mix(a[k],b[k],blend(cycle));c.offset=mesh.legs.map((_,i)=>((offset(i,cycle)%1)+1)%1);c.run=mix(from==="gallop"?1:0,to==="gallop"?1:0,blend(cycle));
 const contacts=mesh.legs.map((l,i)=>{const n=Math.floor(q(i,cycle)),start=root(u=>q(i,u),n),end=root(u=>q(i,u)-duty(u),n),nextStart=root(u=>q(i,u),n+1),nextEnd=root(u=>q(i,u)-duty(u),n+1),anchor=(x,y)=>originZ+l.ankle[2]+(distance(x)+distance(y))/2,first=anchor(start,end),next=anchor(nextStart,nextEnd),stance=cycle<end,s=clamp((cycle-end)/(nextStart-end)),worldZ=stance?first:mix(first,next,smooth(s)),lift=stance?0:c.lift*Math.sin(Math.PI*s)**2;return {stance,worldZ,lift,step:n,anchor:first,nextAnchor:next};});
 const worldZ=originZ+distance(cycle),p=deerTerrainPose(mesh,"transition",cycle,{worldZ,height,lead:1,config:c,contactPlan:contacts});
 return {...p,from,to,cycle,blend:blend(cycle),time:time(cycle),contacts,phaseRate:1/c.period};
}
