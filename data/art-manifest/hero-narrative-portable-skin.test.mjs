import * as skin from './hero-narrative-portable-skin.mjs';
import * as base from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import { readFileSync } from 'node:fs';
function auditMesh(doc,skin,base,c,s,e){
 const {primitives,skinPose}=skin.preparePortableSkin(doc),neutral=skinPose({}),jn=doc.skins[0].joints.map(i=>doc.nodes[i].name);
 let bindError=0,degenerate=0,vertices=0,faces=0;
 const refs=primitives.map((p,pi)=>{
  vertices+=p.positions.length/3;faces+=p.indices.length/3;
  for(let j=0;j<p.positions.length;j+=3)bindError=Math.max(bindError,Math.hypot(...[0,1,2].map(k=>p.positions[j+k]-neutral[pi][j+k])));
  return Array.from({length:p.indices.length/3},(_,j)=>{const i=j*3,area=skin.triangleArea(neutral[pi],p.indices[i],p.indices[i+1],p.indices[i+2]);if(area<1e-10)degenerate++;return {area,joint:skin.classifyTriangle(p,i,jn)};});
 });
 if(bindError>1e-6)throw Error("bind mismatch "+bindError);
 const specs=[
 ["resolve_A",base.HERO_NARRATIVE_CLIPS.resolve.duration,t=>base.sampleNarrativePose("resolve",t)],
 ["resolve_B",base.HERO_NARRATIVE_CLIPS.resolve.duration,t=>c.sampleMovingPose("resolve",t)],
 ["resolve_reduced",base.HERO_NARRATIVE_CLIPS.resolve.duration,t=>e.sampleReducedPose("resolve",t)],
 ["greeting_B",s.HERO_SOCIAL_CLIPS.greeting.duration,t=>s.sampleSocialPose("greeting",t)],
 ["greeting_reduced",s.HERO_SOCIAL_CLIPS.greeting.duration,t=>e.sampleReducedPose("greeting",t)],
 ...Object.entries(e.HERO_EFFORT_CLIPS).map(([name,clip])=>[name,clip.duration,t=>e.sampleEffortPose(name,t)])
 ];
 let checks=0;const result={};
 for(const [name,duration,sample] of specs){
  const n=Math.ceil(duration*15),stats={},hot=[];
  for(let i=0;i<=n;i++){
   const t=i*duration/n,poses=skinPose(sample(t));
   for(let pi=0;pi<primitives.length;pi++){
    const p=primitives[pi],out=poses[pi],st=stats[p.material]??={min:Infinity,max:0,compressed:0,expanded:0,ratios:0,distinctLow:new Set(),distinctHigh:new Set()};
    for(let j=0;j<p.indices.length;j+=3){
     const ref=refs[pi][j/3];if(ref.area<1e-10)continue;
     const ratio=skin.triangleArea(out,p.indices[j],p.indices[j+1],p.indices[j+2])/ref.area;checks++;
     if(!Number.isFinite(ratio))throw Error("nonfinite triangle");
     st.ratios++;st.min=Math.min(st.min,ratio);st.max=Math.max(st.max,ratio);
     if(ratio<.15){st.compressed++;st.distinctLow.add(j/3);}
     if(ratio>3){st.expanded++;st.distinctHigh.add(j/3);}
     if(ratio<.15||ratio>3){const z={t,material:p.material,face:j/3,joint:ref.joint,ratio};if(hot.length<12){hot.push(z);hot.sort((a,b)=>Math.abs(Math.log(Math.max(b.ratio,1e-12)))-Math.abs(Math.log(Math.max(a.ratio,1e-12))));}else if(Math.abs(Math.log(Math.max(ratio,1e-12)))>Math.abs(Math.log(Math.max(hot.at(-1).ratio,1e-12)))){hot[11]=z;hot.sort((a,b)=>Math.abs(Math.log(Math.max(b.ratio,1e-12)))-Math.abs(Math.log(Math.max(a.ratio,1e-12))));}}
    }
   }
  }
  result[name]={frames:n+1,stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{...v,distinctLow:v.distinctLow.size,distinctHigh:v.distinctHigh.size}])),hot:hot.slice(0,4)};
 }
 return {vertices,faces,bindError,degenerate,checks,result};
}
const d=JSON.parse(readFileSync(process.argv[2],'utf8'));console.log(JSON.stringify(auditMesh(d,skin,base,c,s,e),null,2));
