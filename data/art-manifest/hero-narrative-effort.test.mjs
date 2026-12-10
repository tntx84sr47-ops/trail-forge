import * as api from './hero-narrative-effort.mjs';
import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingPose } from './hero-narrative-continuity.mjs';
import { HERO_SOCIAL_CLIPS,sampleSocialPose } from './hero-narrative-social.mjs';
import { readFileSync } from 'node:fs';
function auditEffort(api,base,social,baseSample,socialSample,rig){
 const I=[0,0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i]))),angle=(a,b)=>4*Math.asin(Math.min(1,dist(a,b)/2))*180/Math.PI;
 let checks=0;const ck=(v,m)=>{checks++;if(!v)throw Error(m);};
 function mul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];}
 const rot=(q,v)=>mul(mul(q,[...v,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3),add=(a,b)=>a.map((x,i)=>x+b[i]);
 function fk(pose){
  const w={};function walk(i,p,q){const n=rig.nodes[i],P=add(p,rot(q,n.translation??[0,0,0])),Q=mul(q,pose[n.name]??n.rotation??I);w[n.name]={P,Q};for(const k of n.children??[])walk(k,P,Q);}
  walk(rig.skins[0].skeleton,[0,0,0],I);return w;
 }
 const neutral=fk({}),names=new Set(rig.skins[0].joints.map(i=>rig.nodes[i].name)),metrics={},comparisons={};
 const travel=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 for(const [name,clip] of Object.entries(api.HERO_EFFORT_CLIPS)){
  let peak=0,fadePeak=0,head=0,wrist=0,minX=Infinity,keys=0,samples=0;
  for(const [b,k] of Object.entries(clip.tracks)){ck(names.has(b),"joint");keys+=k.length;ck(k[0][0]===0&&k.at(-1)[0]===clip.duration,"key range");ck(k.every((a,i)=>a.length===4&&a.every(Number.isFinite)&&(!i||a[0]>k[i-1][0])),"keys");}
  const n=Math.ceil(clip.duration*240),dt=clip.duration/n;let prev=null;
  for(let i=0;i<=n;i++){
   const p=api.sampleEffortPose(name,i*dt),world=fk(p);
   for(const [k,q] of Object.entries(p)){samples++;ck(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-12,"unit");if(i===0||i===n)ck(dist(q,I)<1e-12,"neutral");if(prev){const v=angle(q,prev[k])/dt;ck(v<160,"speed");peak=Math.max(peak,v);}if(k==="neck")head=Math.max(head,angle(q,I));}
   for(const k of ["core","hip.L","hip.R","knee.L","knee.R","ankle.L","ankle.R"])ck(travel(world[k].P,neutral[k].P)<1e-12,"fixed legs");
   for(const [s,sign] of [["L",1],["R",-1]]){const a=world["wrist."+s].P;minX=Math.min(minX,a[0]*sign);wrist=Math.max(wrist,travel(a,neutral["wrist."+s].P));ck(a[0]*sign>0,"wrist side");}
   prev=p;
  }
  const fade=api.effortFadeSeconds(name),m=Math.ceil(fade*240);
  for(let i=0;i<=48;i++){
   const at=clip.duration*i/48;let prev=api.sampleCancelledEffort(name,at,at);
   for(let j=1;j<=m;j++){const q=api.sampleCancelledEffort(name,at+j*fade/m,at);for(const [k,v] of Object.entries(q)){const rate=angle(v,prev[k])/(fade/m);ck(Number.isFinite(rate)&&rate<160,"fade speed");fadePeak=Math.max(fadePeak,rate);}prev=q;}
   for(const q of Object.values(prev))ck(dist(q,I)<1e-12,"fade neutral");
  }
  metrics[name]={keys,samples,peak,fadePeak,head,wrist,minX};
 }
 for(const name of api.COMPARISON_NAMES){
  const clip=base[name]??social[name],sample=Object.hasOwn(base,name)?baseSample:socialSample;
  let oldWrist=0,newWrist=0,oldElbow=0,newElbow=0,oldShoulder=0,newShoulder=0,minX=Infinity,peakOld=0,peakNew=0;const n=Math.ceil(clip.duration*240),dt=clip.duration/n;
  let prevO=null,prevP=null;
  for(let i=0;i<=n;i++){
   const t=i*dt,o=sample(name,t),zero=api.sampleReducedPose(name,t,0),p=api.sampleReducedPose(name,t),w0=fk(o),w1=fk(p);
   for(const [k,q] of Object.entries(p)){ck(dist(zero[k],o[k])<1e-12,"zero strength identical");ck(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-12,"unit");if(k==="neck")ck(dist(q,o[k])<1e-12,"neck unchanged");
    if(k.startsWith("elbow")){oldElbow=Math.max(oldElbow,angle(o[k],I));newElbow=Math.max(newElbow,angle(q,I));}
    if(k.startsWith("shoulder")){oldShoulder=Math.max(oldShoulder,angle(o[k],I));newShoulder=Math.max(newShoulder,angle(q,I));}
    if(prevO){peakOld=Math.max(peakOld,angle(o[k],prevO[k])/dt);peakNew=Math.max(peakNew,angle(q,prevP[k])/dt);}
   }
   for(const [s,sign] of [["L",1],["R",-1]]){const k="wrist."+s;oldWrist=Math.max(oldWrist,travel(w0[k].P,neutral[k].P));newWrist=Math.max(newWrist,travel(w1[k].P,neutral[k].P));minX=Math.min(minX,w1[k].P[0]*sign);}
   prevO=o;prevP=p;
  }
  ck(newElbow<oldElbow&&newShoulder<oldShoulder&&newWrist<oldWrist,"reduced excursion");
  comparisons[name]={oldWrist,newWrist,oldElbow,newElbow,oldShoulder,newShoulder,minX,peakOld,peakNew};
 }
 return {checks,metrics,comparisons};
}
const rig=JSON.parse(readFileSync(process.argv[2],'utf8'));
console.log(JSON.stringify(auditEffort(api,HERO_NARRATIVE_CLIPS,HERO_SOCIAL_CLIPS,sampleMovingPose,sampleSocialPose,rig),null,2));
