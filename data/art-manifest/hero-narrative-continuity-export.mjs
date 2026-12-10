import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingPose } from './hero-narrative-continuity.mjs';
import { appendNarrativeAnimations } from './hero-narrative-export.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
function auditBake(input,clips,sample,append){
 const qdist=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])))/2))*180/Math.PI;
 const normalized=q=>{const n=Math.hypot(...q);return q.map(x=>x/n);};
 const metrics={};let checks=0;const ck=(x,msg)=>{checks++;if(!x)throw Error(msg);};
 for(const hz of [30,60,120]){
  const {doc:d,bytes}=append(input,clips,sample,hz),v=new DataView(bytes.buffer);
  for(const key of ["nodes","meshes","skins"])ck(JSON.stringify(d[key])===JSON.stringify(input[key]),key);
  ck(JSON.stringify(d.animations.slice(0,input.animations.length))===JSON.stringify(input.animations),"old animations");
  let max=0,n=0;const perClip={};
  for(const a of d.animations.slice(input.animations.length)){
   const name=a.name.slice("Narrative_".length);let localMax=0;
   for(const c of a.channels){
    const s=a.samplers[c.sampler],ta=d.accessors[s.input],qa=d.accessors[s.output],tv=d.bufferViews[ta.bufferView],qv=d.bufferViews[qa.bufferView],bone=d.nodes[c.target.node].name;
    const readQ=i=>Array.from({length:4},(_,j)=>v.getFloat32(qv.byteOffset+(i*4+j)*4,true));
    for(let i=1;i<ta.count;i++){
     const t0=v.getFloat32(tv.byteOffset+(i-1)*4,true),t1=v.getFloat32(tv.byteOffset+i*4,true),p=readQ(i-1),q=readQ(i);
     ck(t1>t0,"strict times");ck(p.reduce((s,x,j)=>s+x*q[j],0)>=0,"hemisphere");
     for(const w of [.25,.5,.75]){const t=t0+(t1-t0)*w,approx=normalized(p.map((x,j)=>x+(q[j]-x)*w)),error=qdist(approx,sample(name,t)[bone]);localMax=Math.max(localMax,error);n++;ck(error<1,"interpolation error");}
    }
   }
   max=Math.max(max,localMax);perClip[name]=localMax;
  }
  metrics[hz]={bytes:bytes.length,maxErrorDegrees:max,perClip,interpolationSamples:n};
 }
 return {checks,metrics};
}
const [input,output]=process.argv.slice(2);
if(!input||!output||input===output)throw Error('usage: node hero-narrative-continuity-export.mjs INPUT.gltf NEW-OUTPUT.gltf');
const rig=JSON.parse(readFileSync(input,'utf8'));
console.log(JSON.stringify(auditBake(rig,HERO_NARRATIVE_CLIPS,sampleMovingPose,appendNarrativeAnimations),null,2));
const {doc}=appendNarrativeAnimations(rig,HERO_NARRATIVE_CLIPS,sampleMovingPose,60);
writeFileSync(output,JSON.stringify(doc),{flag:'wx'});
