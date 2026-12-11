import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingPose } from './hero-narrative-continuity.mjs';
import { HERO_SOCIAL_CLIPS,sampleSocialPose } from './hero-narrative-social.mjs';
import * as effort from './hero-narrative-effort.mjs';
import { appendNarrativeAnimations } from './hero-narrative-export.mjs';
import { readFileSync,writeFileSync } from 'node:fs';
function buildEffortPack(input,base,social,effort,append,baseSample,socialSample){
 const clips={...base,...social,...effort.HERO_EFFORT_CLIPS};
 for(const name of effort.COMPARISON_NAMES)clips[name+"_reduced"]=clips[name];
 const sample=(name,t)=>name.endsWith("_reduced")?effort.sampleReducedPose(name.slice(0,-8),t):Object.hasOwn(base,name)?baseSample(name,t):Object.hasOwn(social,name)?socialSample(name,t):effort.sampleEffortPose(name,t);
 const {doc:d,bytes}=append(input,clips,sample,60),v=new DataView(bytes.buffer);
 let checks=0,samples=0,max=0;const ck=(v,m)=>{checks++;if(!v)throw Error(m);};
 for(const k of ["nodes","meshes","skins","animations","buffers"])ck(JSON.stringify(k==="animations"||k==="buffers"?d[k].slice(0,input[k].length):d[k])===JSON.stringify(input[k]),"unchanged "+k);
 const dist=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])))/2))*180/Math.PI;
 const info=[];
 for(const a of d.animations.slice(input.animations.length)){
  const name=a.name.slice(10);let peak=0;
  a.extras.comparisonOnly=name.endsWith("_reduced");
  for(const c of a.channels){
   const s=a.samplers[c.sampler],ta=d.accessors[s.input],qa=d.accessors[s.output],tv=d.bufferViews[ta.bufferView],qv=d.bufferViews[qa.bufferView],bone=d.nodes[c.target.node].name;
   ck(c.target.path==="rotation"&&Object.hasOwn(clips[name].tracks,bone)&&ta.count===qa.count,"channel");
   const q=i=>Array.from({length:4},(_,j)=>v.getFloat32(qv.byteOffset+(i*4+j)*4,true));
   for(let i=1;i<ta.count;i++){
    const t0=v.getFloat32(tv.byteOffset+(i-1)*4,true),t1=v.getFloat32(tv.byteOffset+i*4,true),p=q(i-1),q1=q(i);
    ck(t1>t0&&p.reduce((s,x,j)=>s+x*q1[j],0)>=0,"time/hemisphere");
    for(const w of [.25,.5,.75]){
     const approx=p.map((x,j)=>x+(q1[j]-x)*w),n=Math.hypot(...approx),err=dist(approx.map(x=>x/n),sample(name,t0+(t1-t0)*w)[bone]);samples++;peak=Math.max(peak,err);ck(err<.1,"subframe error");
    }
   }
  }
  max=Math.max(max,peak);info.push({name,channels:a.channels.length,maxErrorDegrees:peak});
 }
 ck(info.length===11,"11 distinct motions");ck(new Set(info.map(x=>x.name)).size===11,"unique names");
 return {doc:d,metrics:{checks,samples,maxErrorDegrees:max,bytes:bytes.length,info}};
}
const [input,output]=process.argv.slice(2);
if(!input||!output||input===output)throw Error('usage: node hero-narrative-effort-export.mjs INPUT.gltf NEW-OUTPUT.gltf');
const {doc,metrics}=buildEffortPack(JSON.parse(readFileSync(input,'utf8')),HERO_NARRATIVE_CLIPS,HERO_SOCIAL_CLIPS,effort,appendNarrativeAnimations,sampleMovingPose,sampleSocialPose);
writeFileSync(output,JSON.stringify(doc),{flag:'wx'});console.log(JSON.stringify(metrics,null,2));
