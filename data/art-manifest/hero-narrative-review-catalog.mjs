// Read-only catalog for the owner integration adapter. No runtime state, event or contact authority.
import { HERO_NARRATIVE_CLIPS,sampleNarrativePose } from './hero-narrative-performance.mjs';
import { sampleMovingPose } from './hero-narrative-continuity.mjs';
import { HERO_SOCIAL_CLIPS,sampleSocialPose } from './hero-narrative-social.mjs';
import { HERO_EFFORT_CLIPS,sampleEffortPose,sampleReducedPose } from './hero-narrative-effort.mjs';
import { profileDuration,sampleProfilePose } from './hero-narrative-profiles.mjs';
import { mapNarrativePose,reviewEligible,WEB_HERO_NARRATIVE_MAP } from './hero-narrative-web-map.mjs';
import { compareHeadComposition } from './hero-narrative-head-composition.mjs';
const names=Object.freeze([...Object.keys(HERO_NARRATIVE_CLIPS),...Object.keys(HERO_SOCIAL_CLIPS),...Object.keys(HERO_EFFORT_CLIPS)]);
const times=Object.freeze({dawn:[.22,.42,.65],resolve:[.28,.47,.62],relief:[.25,.45,.7],listen:[.24,.43,.7],greeting:[.29,.42,.53],hesitation:[.24,.33,.65],recover:[.21,.5,.78],wind:[.19,.36,.67],prepare:[.23,.46,.69]});
const own=(o,k)=>Object.hasOwn(o,k);
function select(beat,variant,age){
 if(!names.includes(beat))throw RangeError("unknown beat");
 const c=HERO_NARRATIVE_CLIPS[beat]??HERO_SOCIAL_CLIPS[beat]??HERO_EFFORT_CLIPS[beat];
 if(variant==="A"&&own(HERO_NARRATIVE_CLIPS,beat))return {duration:c.duration,sample:t=>sampleNarrativePose(beat,t)};
 if(variant==="B")return {duration:c.duration,sample:t=>own(HERO_NARRATIVE_CLIPS,beat)?sampleMovingPose(beat,t):own(HERO_SOCIAL_CLIPS,beat)?sampleSocialPose(beat,t):sampleEffortPose(beat,t)};
 if(variant==="reduced"&&["resolve","greeting"].includes(beat))return {duration:c.duration,sample:t=>sampleReducedPose(beat,t)};
 if(variant==="age"&&!own(HERO_EFFORT_CLIPS,beat)){
  if(![14,25,42,70].includes(age))throw RangeError("explicit reference age required");
  return {duration:profileDuration(beat,age),sample:t=>sampleProfilePose(beat,t,age)};
 }
 throw RangeError("unsupported beat/variant");
}
export function reviewCatalog(){
 return names.map(beat=>{
  const c=HERO_NARRATIVE_CLIPS[beat]??HERO_SOCIAL_CLIPS[beat]??HERO_EFFORT_CLIPS[beat],variants=["B"];
  if(own(HERO_NARRATIVE_CLIPS,beat))variants.unshift("A");
  if(["resolve","greeting"].includes(beat))variants.push("reduced");
  if(!own(HERO_EFFORT_CLIPS,beat))variants.push("age");
  return {beat,duration:c.duration,variants,inspectionProgress:[...times[beat]],sourceJoints:Object.keys(c.tracks),webOmissions:Object.keys(c.tracks).filter(k=>k.startsWith("wrist."))};
 });
}
export function reviewSnapshot({beat,variant,age,progress,headMode,state,baseline,basis}){
 if(!reviewEligible(state))return {status:"blocked-state"};
 if(!Number.isFinite(progress)||progress<0||progress>1)throw RangeError("progress must be finite in [0,1]");
 if(!["full","limited"].includes(headMode))throw RangeError("explicit head comparison mode required");
 if(variant!=="age"&&age!==undefined)throw RangeError("age is only an authored variant selector; body age belongs to caller");
 const sel=select(beat,variant,age),time=sel.duration*progress,source=sel.sample(time),mapped=mapNarrativePose(source,baseline,basis);
 const head=compareHeadComposition(baseline.head,source.neck,basis.head);
 if(headMode==="limited"&&head.status==="baseline-outside")return {status:"blocked-head-baseline",beat,variant,age,time,duration:sel.duration,head};
 // Return a complete five-anchor snapshot so omitted tracks never retain earlier review offsets.
 const rotations={};
 for(const k of Object.values(WEB_HERO_NARRATIVE_MAP)){
  const q=baseline[k];if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.hypot(...q)<1e-10)throw TypeError("invalid baseline "+k);
  rotations[k]=mapped.rotations[k]??q.map(x=>x/Math.hypot(...q));
 }
 if(headMode==="limited")rotations.head=head.rotation;
 return {status:"ready",beat,variant,age,time,duration:sel.duration,progress,headMode,rotations,omitted:mapped.omitted,head,comparisonOnly:variant==="reduced"||headMode==="limited"||variant==="age"};
}
