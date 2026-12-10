import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingPose } from './hero-narrative-continuity.mjs';
import { HERO_SOCIAL_CLIPS, sampleSocialPose } from './hero-narrative-social.mjs';
import { appendNarrativeAnimations } from './hero-narrative-export.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
function buildReviewPack(input,clips,sample,append){
 const result=append(input,clips,sample,60);
 let checks=0,max=0,samples=0;const ck=(v,msg)=>{checks++;if(!v)throw Error(msg);};
 const {doc:d,bytes}=result,v=new DataView(bytes.buffer),newClips=d.animations.slice(input.animations.length);
 for(const k of ["nodes","skins","meshes"])ck(JSON.stringify(d[k])===JSON.stringify(input[k]),k+" unchanged");
 ck(JSON.stringify(d.animations.slice(0,input.animations.length))===JSON.stringify(input.animations),"original clips unchanged");
 ck(newClips.length===6,"six gestures");
 const qdist=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])))/2))*180/Math.PI;
 const normalize=q=>q.map(x=>x/Math.hypot(...q));
 const metrics=[];
 for(const a of newClips){
  const name=a.name.slice(10);let peak=0;
  for(const c of a.channels){
   const s=a.samplers[c.sampler],ta=d.accessors[s.input],qa=d.accessors[s.output],tv=d.bufferViews[ta.bufferView],qv=d.bufferViews[qa.bufferView],bone=d.nodes[c.target.node].name;
   ck(c.target.path==="rotation"&&Object.hasOwn(clips[name].tracks,bone),"channel");
   const q=i=>Array.from({length:4},(_,j)=>v.getFloat32(qv.byteOffset+(i*4+j)*4,true));
   for(let i=1;i<ta.count;i++){
    const t0=v.getFloat32(tv.byteOffset+(i-1)*4,true),t1=v.getFloat32(tv.byteOffset+i*4,true),a=q(i-1),b=q(i);
    ck(t1>t0&&a.reduce((s,x,j)=>s+x*b[j],0)>=0,"time/hemisphere");
    for(const w of [.25,.5,.75]){const approx=normalize(a.map((x,j)=>x+(b[j]-x)*w)),err=qdist(approx,sample(name,t0+(t1-t0)*w)[bone]);samples++;peak=Math.max(peak,err);ck(err<.1,"error bound");}
   }
  }
  max=Math.max(max,peak);metrics.push({name,channels:a.channels.length,maxErrorDegrees:peak});
 }
 return {doc:d,metrics:{checks,samples,maxErrorDegrees:max,bytes:bytes.length,clips:metrics}};
}
const [input,output]=process.argv.slice(2);
if(!input||!output||input===output)throw Error('usage: node hero-narrative-review-pack.mjs INPUT.gltf NEW-OUTPUT.gltf');
const rig=JSON.parse(readFileSync(input,'utf8')),clips={...HERO_NARRATIVE_CLIPS,...HERO_SOCIAL_CLIPS};
const sample=(name,t)=>Object.hasOwn(HERO_NARRATIVE_CLIPS,name)?sampleMovingPose(name,t):sampleSocialPose(name,t);
const {doc,metrics}=buildReviewPack(rig,clips,sample,appendNarrativeAnimations);
writeFileSync(output,JSON.stringify(doc),{flag:'wx'});console.log(JSON.stringify(metrics,null,2));
