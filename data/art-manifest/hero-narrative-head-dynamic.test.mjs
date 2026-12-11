import * as profile from './hero-narrative-profiles.mjs';
import * as api from './hero-narrative-head-composition.mjs';
import * as map from './hero-narrative-web-map.mjs';
import { readFileSync } from 'node:fs';
export function auditDynamicHead(profile,api,map,pinned){
 const q=(axis,a)=>axis.map(x=>x*Math.sin(a/2)).concat(Math.cos(a/2)),Y=[0,1,0],X=[1,0,0],Z=[0,0,1],I=[0,0,0,1];
 let maxRaw=0,maxNew=0,oldOver=0,newOver=0,checks=0,peak=0,frames=0,fixtureChecks=0;
 const fixtures=[],diff=(a,b)=>Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])));
 function idle(yaw){return {head:q(Y,yaw),shoulderPositiveX:q(Z,-.08),shoulderNegativeX:q(Z,.08),elbowPositiveX:q(X,-.15),elbowNegativeX:q(X,-.15)};}
 for(const age of [14,25,42,70])for(const name of Object.keys(profile.ALL_REVIEW_BEATS)){
  const duration=profile.profileDuration(name,age),n=Math.ceil(duration*120),dt=duration/n;
  for(const phase of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
   let prev;
   for(let i=0;i<=n;i++){
    const t=i*dt,baseline=idle(.12*Math.sin(.7*t+phase)),basis=map.identityReviewBasis(),p=profile.sampleProfilePose(name,t,age),old=profile.sampleProfilePose(name,t,age,{webHeadLimit:true}),mapped=map.mapNarrativePose(p,baseline,basis),h=api.compareHeadComposition(baseline.head,p.neck,I),oldHead=map.mapNarrativePose(old,baseline,basis).rotations.head;
    const oldAngle=api.localAngle(oldHead);frames++;maxRaw=Math.max(maxRaw,h.rawAngle);maxNew=Math.max(maxNew,h.appliedAngle);if(oldAngle>.3+1e-9)oldOver++;if(h.appliedAngle>.3+1e-9)newOver++;
    if(diff(mapped.rotations.head,h.raw)>1e-12)throw Error("mapping contract mismatch");checks++;
    if(prev)peak=Math.max(peak,4*Math.asin(Math.min(1,diff(prev,h.rotation)/2))/dt);prev=h.rotation;
    if(i===0||i===n){if(diff(h.rotation,baseline.head)>1e-12)throw Error("baseline not preserved");checks++;}
   }
  }
  for(const u of [0,.25,.42,.65,1]){
   const t=u*duration,baseline=idle(.12),basis=map.identityReviewBasis(),p=profile.sampleProfilePose(name,t,age),raw=map.mapNarrativePose(p,baseline,basis),h=api.compareHeadComposition(baseline.head,p.neck,I);
   fixtures.push({age,beat:name,time:t,normalizedTime:u,baseline,source:p,omitted:raw.omitted,full:raw.rotations,limited:{...raw.rotations,head:h.rotation},head:{rawAngle:h.rawAngle,appliedAngle:h.appliedAngle,weight:h.weight,status:h.status}});
  }
 }
 if(newOver)throw Error("dynamic cap regression");
 function verify(a,b){
  fixtureChecks++;if(typeof a==="number"){if(typeof b!=="number"||!Number.isFinite(a)||Math.abs(a-b)>1e-10)throw Error("fixture number mismatch");}
  else if(a!==null&&typeof a==="object"){if(b===null||typeof b!=="object"||Object.keys(a).length!==Object.keys(b).length)throw Error("fixture structure mismatch");for(const k of Object.keys(a))verify(a[k],b[k]);}
  else if(a!==b)throw Error("fixture value mismatch");
 }
 verify(fixtures,pinned.fixtures);
 const result={frames,checks,oldOver,newOver,maxRaw,maxNew,maxRateRadPerSec:peak,fixtures:fixtures.length};
 verify(result,pinned.dynamicAudit);
 return {...result,fixtureChecks};
}
const pinned=JSON.parse(readFileSync(new URL('./hero-narrative-head-review-fixtures.json',import.meta.url),'utf8'));
console.log(JSON.stringify(auditDynamicHead(profile,api,map,pinned),null,2));
