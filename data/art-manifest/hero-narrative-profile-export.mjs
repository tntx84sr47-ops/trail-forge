import * as api from './hero-narrative-profiles.mjs';
import { appendNarrativeAnimations } from './hero-narrative-export.mjs';
import { readFileSync,writeFileSync } from 'node:fs';
function profilePack(input,api,append,age,webHeadLimit=false){
 const clips=Object.fromEntries(Object.entries(api.ALL_REVIEW_BEATS).map(([k,v])=>[k,{...v,duration:api.profileDuration(k,age)}]));
 const sample=(name,t)=>api.sampleProfilePose(name,t,age,{webHeadLimit});
 const {doc:d,bytes}=append(input,clips,sample,60);let checks=0,max=0,samples=0;
 const ck=(v,msg)=>{checks++;if(!v)throw Error(msg);};
 for(const k of ["nodes","meshes","skins","animations","buffers"])ck(JSON.stringify(k==="animations"||k==="buffers"?d[k].slice(0,input[k].length):d[k])===JSON.stringify(input[k]),"unchanged "+k);
 const v=new DataView(bytes.buffer),dist=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])))/2))*180/Math.PI;
 const names=[];
 for(const a of d.animations.slice(input.animations.length)){
  const name=a.name.slice(10);names.push(name);a.extras.visualProfileAge=api.performanceProfile(age).age;a.extras.webHeadLimit=webHeadLimit;
  for(const c of a.channels){
   const s=a.samplers[c.sampler],ta=d.accessors[s.input],qa=d.accessors[s.output],tv=d.bufferViews[ta.bufferView],qv=d.bufferViews[qa.bufferView],bone=d.nodes[c.target.node].name;
   const q=i=>Array.from({length:4},(_,j)=>v.getFloat32(qv.byteOffset+(i*4+j)*4,true));
   ck(ta.count===qa.count&&Object.hasOwn(clips[name].tracks,bone),"channel");
   for(let i=1;i<ta.count;i++){
    const t0=v.getFloat32(tv.byteOffset+(i-1)*4,true),t1=v.getFloat32(tv.byteOffset+i*4,true),p=q(i-1),q1=q(i);
    ck(t1>t0&&p.reduce((s,x,j)=>s+x*q1[j],0)>=0,"time/hemisphere");
    for(const w of [.25,.5,.75]){
     const approx=p.map((x,j)=>x+(q1[j]-x)*w),n=Math.hypot(...approx),err=dist(approx.map(x=>x/n),sample(name,t0+(t1-t0)*w)[bone]);samples++;max=Math.max(max,err);ck(err<.1,"subframe");
    }
   }
  }
 }
 return {doc:d,metrics:{age:api.performanceProfile(age).age,webHeadLimit,checks,samples,maxErrorDegrees:max,bytes:bytes.length,clips:names}};
}
const [input,output,age,mode]=process.argv.slice(2);
if(!input||!output||input===output||age===undefined||!Number.isFinite(Number(age))||(mode!==undefined&&mode!=='web-limit'))throw Error('usage: node hero-narrative-profile-export.mjs INPUT.gltf NEW-OUTPUT.gltf AGE [web-limit]');
const {doc,metrics}=profilePack(JSON.parse(readFileSync(input,'utf8')),api,appendNarrativeAnimations,Number(age),mode==='web-limit');
writeFileSync(output,JSON.stringify(doc),{flag:'wx'});console.log(JSON.stringify(metrics,null,2));
