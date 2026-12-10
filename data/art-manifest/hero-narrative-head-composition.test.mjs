import * as api from './hero-narrative-head-composition.mjs';
import * as profile from './hero-narrative-profiles.mjs';
import * as effort from './hero-narrative-effort.mjs';
function audit(api,profile,effort){
 const I=[0,0,0,1],q=(axis,a)=>axis.map(x=>x*Math.sin(a/2)).concat(Math.cos(a/2)),Y=[0,1,0],X=[1,0,0],Z=[0,0,1],neg=p=>p.map(x=>-x);
 const dist=(a,b)=>Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])));
 let checks=0;const ck=(v,m)=>{checks++;if(!v)throw Error(m);};let cases=0,oldOver=0,rawOver=0,maxOld=0,maxNew=0,maxRaw=0,limited=0,maxRate=0;
 const metrics={};
 for(const age of [14,25,42,70]){
  for(const name of Object.keys(profile.ALL_REVIEW_BEATS)){
   const d=profile.profileDuration(name,age),n=Math.ceil(d*120),dt=d/n;const st={oldOver:0,maxOld:0,maxNew:0,limited:0};
   for(const yaw of [-.12,-.06,0,.06,.12]){
    const baseline=q(Y,yaw);let prev=null;
    for(let i=0;i<=n;i++){
     const t=i*dt,delta=profile.sampleProfilePose(name,t,age).neck,old=profile.sampleProfilePose(name,t,age,{webHeadLimit:true}).neck;
     const a=api.compareHeadComposition(baseline,delta,I),oldAngle=api.compareHeadComposition(baseline,old,I).rawAngle;
     cases++;ck(a.status!=="baseline-outside"&&a.appliedAngle<=.30+1e-9,"cap");ck(a.weight>=0&&a.weight<=1,"weight");ck(Math.abs(Math.hypot(...a.rotation)-1)<1e-12,"unit");
     if(i===0||i===n)ck(dist(a.rotation,baseline)<1e-12,"baseline endpoints");
     if(oldAngle>.30+1e-9){oldOver++;st.oldOver++;}if(a.rawAngle>.30+1e-9)rawOver++;
     if(a.status==="limited"){limited++;st.limited++;}
     maxOld=Math.max(maxOld,oldAngle);maxNew=Math.max(maxNew,a.appliedAngle);maxRaw=Math.max(maxRaw,a.rawAngle);st.maxOld=Math.max(st.maxOld,oldAngle);st.maxNew=Math.max(st.maxNew,a.appliedAngle);
     if(prev)maxRate=Math.max(maxRate,4*Math.asin(Math.min(1,dist(prev,a.rotation)/2))/dt);prev=a.rotation;
    }
   }
   metrics[age+":"+name]=st;
  }
 }
 let effortCases=0;
 for(const [name,c] of Object.entries(effort.HERO_EFFORT_CLIPS))for(const yaw of [-.12,0,.12]){
  const n=Math.ceil(c.duration*120);for(let i=0;i<=n;i++){const a=api.compareHeadComposition(q(Y,yaw),effort.sampleEffortPose(name,i*c.duration/n).neck,I);effortCases++;ck(a.appliedAngle<=.30+1e-9,"effort cap");}
 }
 let generalCases=0,blocked=0;
 const axes=[X,Y,Z,[Math.SQRT1_2,Math.SQRT1_2,0],[0,Math.SQRT1_2,Math.SQRT1_2]];
 for(const axis of axes)for(const ax of axes)for(const a of [0,.1,.22,.299,.3,.31,.7])for(const d of [0,.05,.2,.5,1.2,Math.PI])for(const basis of [I,q(X,.4),q(Z,-.9)]){
  const b=q(axis,a),delta=q(ax,d),p=api.compareHeadComposition(b,delta,basis),n=api.compareHeadComposition(neg(b),neg(delta),basis);generalCases++;
  ck(dist(p.rotation,n.rotation)<1e-9,"sign invariance");
  if(a>.3+1e-12){blocked++;ck(p.status==="baseline-outside"&&dist(p.rotation,b)<1e-12,"blocked baseline preserved");}
  else {ck(p.appliedAngle<=.3+1e-9,"general cap");ck(p.weight>=0&&p.weight<=1,"general weight");if(d===0)ck(dist(p.rotation,b)<1e-12,"zero delta");}
 }
 return {checks,cases,effortCases,generalCases,blocked,oldOver,rawOver,limited,maxOld,maxRaw,maxNew,maxRate,metrics};
}
console.log(JSON.stringify(audit(api,profile,effort),null,2));
