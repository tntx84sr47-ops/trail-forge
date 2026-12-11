// Optional artistic motion profiles, not biological facts or progression rules.
// Age is supplied by review caller. No age inference, geometry changes, root or contact authority.
import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingTrack } from './hero-narrative-continuity.mjs';
import { HERO_SOCIAL_CLIPS } from './hero-narrative-social.mjs';
const profiles=[
 // visual reference age, duration scale, head/shoulder/elbow/wrist amplitudes, anticipation per group
 {age:14,tempo:.92,amplitude:[1.04,1.07,1.04,1.06],bias:[.14,-.11,-.08,-.16]},
 {age:25,tempo:1,amplitude:[1,1,1,1],bias:[0,0,0,0]},
 {age:42,tempo:1.06,amplitude:[.94,.91,.95,.93],bias:[.06,-.04,-.06,-.09]},
 {age:70,tempo:1.24,amplitude:[.82,.78,.85,.80],bias:[.10,-.10,-.12,-.16]}
];
for(const p of profiles){Object.freeze(p.amplitude);Object.freeze(p.bias);Object.freeze(p);}
export const PERFORMANCE_PROFILES=Object.freeze(profiles);
export const ALL_REVIEW_BEATS=Object.freeze({...HERO_NARRATIVE_CLIPS,...HERO_SOCIAL_CLIPS});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
export function performanceProfile(age){
 if(!Number.isFinite(age))throw RangeError("explicit finite visual age required");
 const a=clamp(age,14,70);
 for(let i=1;i<profiles.length;i++){
  const p=profiles[i-1],q=profiles[i];
  if(a<=q.age){const t=smooth((a-p.age)/(q.age-p.age));
   return {age:a,tempo:lerp(p.tempo,q.tempo,t),amplitude:p.amplitude.map((x,j)=>lerp(x,q.amplitude[j],t)),bias:p.bias.map((x,j)=>lerp(x,q.bias[j],t))};
  }
 }
 throw Error("unreachable age");
}
export function profileDuration(name,age){
 if(!Object.hasOwn(ALL_REVIEW_BEATS,name))throw RangeError("unknown beat");
 return ALL_REVIEW_BEATS[name].duration*performanceProfile(age).tempo;
}
function group(b){return b==="neck"?0:b.startsWith("shoulder.")?1:b.startsWith("elbow.")?2:b.startsWith("wrist.")?3:-1;}
function eulerQuat(v){
 const [x,y,z]=v.map(a=>a*Math.PI/360),sx=Math.sin(x),cx=Math.cos(x),sy=Math.sin(y),cy=Math.cos(y),sz=Math.sin(z),cz=Math.cos(z);
 return [cy*sx*cz+sy*cx*sz,sy*cx*cz-cy*sx*sz,cy*cx*sz-sy*sx*cz,cy*cx*cz+sy*sx*sz];
}
// Optional comparison for existing web neck-warp cap (0.30 rad), not a skin fix.
// Smooth C2 cap: unchanged <= .22 rad, reaches .30 at .38 rad.
export function limitReviewHead(q){
 const n=Math.hypot(q[0],q[1],q[2]),angle=2*Math.atan2(n,q[3]);
 if(angle<=.22)return q.slice();
 const u=clamp((angle-.22)/.16,0,1),out=.22+.16*(u-u*u*u+.5*u*u*u*u),s=Math.sin(out/2)/n;
 return [q[0]*s,q[1]*s,q[2]*s,Math.cos(out/2)];
}
export function sampleProfilePose(name,time,age,options={}){
 if(!Object.hasOwn(ALL_REVIEW_BEATS,name))throw RangeError("unknown beat");
 if(!Number.isFinite(time))throw RangeError("finite review clock required");
 const c=ALL_REVIEW_BEATS[name],p=performanceProfile(age),w=clamp(Number.isFinite(options.weight)?options.weight:1,0,1);
 const u=clamp(time/(c.duration*p.tempo),0,1),out={};
 for(const [bone,keys] of Object.entries(c.tracks)){
  const j=group(bone);if(j<0)throw Error("unexpected bone "+bone);
  const t=(u+p.bias[j]*u*(1-u))*c.duration;
  let q=eulerQuat(sampleMovingTrack(keys,t).map(x=>x*p.amplitude[j]*w));
  if(bone==="neck"&&options.webHeadLimit===true)q=limitReviewHead(q);
  out[bone]=q;
 }
 return out;
}
export function interruptedProfilePose(name,time,age,cancelAt,fadeSeconds,options={}){
 if(!Number.isFinite(time)||!Number.isFinite(cancelAt)||cancelAt<0||!Number.isFinite(fadeSeconds)||fadeSeconds<.25||fadeSeconds>2)throw RangeError("invalid interruption");
 const u=clamp((time-cancelAt)/fadeSeconds,0,1),w=1-u*u*u*(10+u*(-15+6*u));
 return sampleProfilePose(name,time,age,{...options,weight:w*clamp(Number.isFinite(options.weight)?options.weight:1,0,1)});
}
