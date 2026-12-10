import * as api from './hero-narrative-review-catalog.mjs';
import * as m from './hero-narrative-web-map.mjs';
import * as h from './hero-narrative-head-composition.mjs';
import * as b from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import * as pr from './hero-narrative-profiles.mjs';
function audit(api,m,h,b,c,s,e,pr){
 let checks=0,frames=0,blocked=0,variants=0;const ck=(v,msg)=>{checks++;if(!v)throw Error(msg);};
 const q=(axis,a)=>axis.map(x=>x*Math.sin(a/2)).concat(Math.cos(a/2)),X=[1,0,0],Y=[0,1,0],Z=[0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
 const state={review:true,standing:true,contact:false,heldTool:false,mounted:false,combat:false,locomotion:false,otherOverlay:false},baseline={head:q(Y,.12),shoulderPositiveX:q(Z,-.08),shoulderNegativeX:q(Z,.08),elbowPositiveX:q(X,-.15),elbowNegativeX:q(X,-.15)},basis=m.identityReviewBasis();
 const ref=JSON.stringify({state,baseline,basis});
 const catalog=api.reviewCatalog();ck(catalog.length===9,"nine beats");
 for(const item of catalog)for(const variant of item.variants)for(const age of variant==="age"?[14,25,42,70]:[undefined]){
  variants++;
  for(const headMode of ["full","limited"])for(let i=0;i<=120;i++){
   const progress=i/120,args={beat:item.beat,variant,age,progress,headMode,state,baseline,basis},a=api.reviewSnapshot(args);frames++;
   ck(a.status==="ready"&&Object.keys(a.rotations).length===5,"five anchors");
   ck(a.omitted.join()===item.webOmissions.join(),"omissions");
   const name=item.beat,src=variant==="A"?b.sampleNarrativePose(name,a.time):variant==="reduced"?e.sampleReducedPose(name,a.time):variant==="age"?pr.sampleProfilePose(name,a.time,age):Object.hasOwn(b.HERO_NARRATIVE_CLIPS,name)?c.sampleMovingPose(name,a.time):Object.hasOwn(s.HERO_SOCIAL_CLIPS,name)?s.sampleSocialPose(name,a.time):e.sampleEffortPose(name,a.time);
   const expected=m.mapNarrativePose(src,baseline,basis);
   for(const [k,v] of Object.entries(a.rotations)){
    ck(v.every(Number.isFinite)&&Math.abs(Math.hypot(...v)-1)<1e-12,"unit");
    if(k!=="head"||headMode==="full")ck(dist(v,expected.rotations[k]??baseline[k])<1e-12,"source equivalence");
    else ck(h.localAngle(v)<=.3+1e-9,"head cap");
    if(i===0||i===120)ck(dist(v,baseline[k])<1e-12,"endpoints");
   }
   ck(JSON.stringify({state,baseline,basis})===ref,"no mutation");
  }
 }
 const args={beat:"listen",variant:"B",progress:.42,headMode:"limited",state,baseline,basis};
 for(const k of Object.keys(state)){for(const v of [!state[k],undefined]){ck(api.reviewSnapshot({...args,state:{...state,[k]:v}}).status==="blocked-state","gate");blocked++;}}
 ck(api.reviewSnapshot({...args,baseline:{...baseline,head:q(Y,.4)}}).status==="blocked-head-baseline","head blocked");
 for(const a of [{beat:"bad"},{variant:"age",age:15},{variant:"reduced"},{progress:NaN},{progress:1.01},{headMode:"bad"},{age:25}]){
  let fail=false;try{api.reviewSnapshot({...args,...a})}catch{fail=true;}ck(fail,"invalid selection");
 }
 return {checks,frames,blocked,variants};
}
console.log(JSON.stringify(audit(api,m,h,b,c,s,e,pr),null,2));
