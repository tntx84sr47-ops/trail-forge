import { ALL_REVIEW_BEATS, performanceProfile, profileDuration, interruptedProfilePose } from './hero-narrative-profiles.mjs';
import { pathToFileURL } from 'node:url';
// Review-only defaults; immediate input control remains the runtime owner's responsibility.
const FADE=Object.freeze({dawn:.85,resolve:1.25,relief:.65,listen:.85,greeting:1.35,hesitation:.9});
export function profileFadeSeconds(name,age){
 if(!Object.hasOwn(FADE,name))throw RangeError("unknown beat");
 return FADE[name]*performanceProfile(age).tempo;
}
export function sampleCancelledProfile(name,time,age,cancelAt,options={}){
 return interruptedProfilePose(name,time,age,cancelAt,profileFadeSeconds(name,age),options);
}
export function auditProfileFades(){
 const dist=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])))/2))*180/Math.PI;
 const out={};let checks=0;
 for(const age of [14,20,25,34,42,56,70]){
  out[age]={};
  for(const name of Object.keys(ALL_REVIEW_BEATS)){
   const d=profileDuration(name,age),fade=profileFadeSeconds(name,age),n=Math.ceil(fade*120);let peak=0;
   for(let i=0;i<=24;i++){
    const cancel=d*i/24;let prev=sampleCancelledProfile(name,cancel,age,cancel);
    for(let j=1;j<=n;j++){
     const pose=sampleCancelledProfile(name,cancel+j*fade/n,age,cancel);
     for(const [k,q] of Object.entries(pose)){const rate=dist(q,prev[k])/(fade/n);peak=Math.max(peak,rate);checks++;if(!Number.isFinite(rate)||rate>160)throw Error(age+" "+name+" "+rate);}
     prev=pose;
    }
   }
   out[age][name]=peak;
  }
 }
 return {checks,out};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(auditProfileFades(),null,2));
