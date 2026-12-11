import * as api from './hero-narrative-profiles.mjs';
import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingPose } from './hero-narrative-continuity.mjs';
import { sampleSocialPose } from './hero-narrative-social.mjs';
function audit(api,base,basePose,socialPose){
 const I=[0,0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i]))),angle=(a,b)=>4*Math.asin(Math.min(1,dist(a,b)/2))*180/Math.PI;
 let checks=0;const ck=(v,msg)=>{checks++;if(!v)throw Error(msg);};const metrics={};let exact=0,ageTransitions=0,capSamples=0;
 for(const age of [14,25,42,70]){
  let samples=0,peak=0,headMax=0,cappedMax=0,largestDelta=0,duration=0;
  for(const [name,clip] of Object.entries(api.ALL_REVIEW_BEATS)){
   const d=api.profileDuration(name,age);duration+=d;const n=Math.ceil(d*240),dt=d/n;
   let prev=null;
   for(let i=0;i<=n;i++){
    const t=i*dt,p=api.sampleProfilePose(name,t,age),cap=api.sampleProfilePose(name,t,age,{webHeadLimit:true}),ref=(Object.hasOwn(base,name)?basePose:socialPose)(name,t/d*clip.duration);
    for(const [bone,q] of Object.entries(p)){
     samples++;ck(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-12,"unit");
     if(i===0||i===n)ck(dist(q,I)<1e-12,"neutral");
     if(age===25){ck(dist(q,ref[bone])<1e-12,"adult exact");exact++;}
     largestDelta=Math.max(largestDelta,angle(q,ref[bone]));
     if(prev){const v=angle(q,prev[bone])/dt;peak=Math.max(peak,v);ck(v<160,"rate");}
     if(bone==="neck"){
      headMax=Math.max(headMax,angle(q,I));cappedMax=Math.max(cappedMax,angle(cap[bone],I));ck(angle(cap[bone],I)<=.30*180/Math.PI+1e-8,"head cap");
      if(angle(q,I)<.22*180/Math.PI)ck(dist(q,cap[bone])<1e-12,"small head untouched");
      capSamples++;
     }else ck(dist(q,cap[bone])<1e-12,"other bones unchanged");
    }
    prev=p;
   }
  }
  metrics[age]={samples,peakRate:peak,headMax,cappedMax,largestDelta,duration};
 }
 // Dense visual age sweep: monotone clocks and bounded continuous output at fixed normalized time.
 for(let age=14;age<=70;age+=.25){
  const a=api.performanceProfile(age);
  for(const b of a.bias)ck(Math.abs(b)<1,"strict time derivative");
  for(const [name,c] of Object.entries(api.ALL_REVIEW_BEATS)){
   for(const u of [0,.15,.35,.5,.65,.85,1]){
    const p=api.sampleProfilePose(name,u*c.duration*a.tempo,age);
    const next=api.sampleProfilePose(name,u*api.profileDuration(name,age+.25),age+.25);
    for(const k of Object.keys(p)){ageTransitions++;ck(angle(p[k],next[k])<1,"adjacent age continuity");}
   }
  }
 }
 let maxCapDerivativeJump=0;
 for(const point of [.22,.38]){const q=a=>[Math.sin(a/2),0,0,Math.cos(a/2)],h=1e-5,read=a=>2*Math.atan2(Math.hypot(...api.limitReviewHead(q(a)).slice(0,3)),api.limitReviewHead(q(a))[3]);
 const l=(read(point)-read(point-h))/h,r=(read(point+h)-read(point))/h;
 maxCapDerivativeJump=Math.max(maxCapDerivativeJump,Math.abs(l-r));ck(Math.abs(l-r)<1e-6,"cap derivative continuity");}
 let rejected=0;for(const a of [undefined,NaN,Infinity])try{api.performanceProfile(a)}catch(e){if(e instanceof RangeError)rejected++;}
 ck(rejected===3,"invalid age rejected");
 return {checks,exact,ageTransitions,capSamples,maxCapDerivativeJump,metrics};
}
console.log(JSON.stringify(audit(api,HERO_NARRATIVE_CLIPS,sampleMovingPose,sampleSocialPose),null,2));
