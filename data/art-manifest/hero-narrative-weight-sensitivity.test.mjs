import * as skin from './hero-narrative-portable-skin.mjs';
import * as base from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import { readFileSync } from 'node:fs';
function study(doc,skin,base,c,s,e){
 const {primitives,skinPose}=skin.preparePortableSkin(doc),pi=primitives.findIndex(x=>x.material==="Cloth"),mesh=primitives[pi],names=doc.skins[0].joints.map(i=>doc.nodes[i].name),origJ=mesh.joint.slice(),origW=mesh.weights.slice(),neutral=skinPose({})[pi];
 const targets=[];
 for(let i=0;i<mesh.positions.length/3;i++){const active=Array.from({length:4},(_,k)=>k).filter(k=>origW[i*4+k]>0),core=active.find(k=>names[origJ[i*4+k]]==="core"),elbow=active.find(k=>/^elbow\.[LR]$/.test(names[origJ[i*4+k]]));if(active.length!==2||core===undefined||elbow===undefined)continue;const side=names[origJ[i*4+elbow]].at(-1),free=[0,1,2,3].find(k=>!active.includes(k));targets.push({i,core,elbow,free,shoulder:names.indexOf("shoulder."+side)});}
 if(targets.length!==140)throw Error("unexpected pinned vertex count");
 const targetSet=new Set(targets.map(x=>x.i)),faces=Array.from({length:mesh.indices.length/3},(_,i)=>{const ids=Array.from(mesh.indices.slice(3*i,3*i+3));return {ids,area:skin.triangleArea(neutral,...ids),touch:ids.some(x=>targetSet.has(x))};});
 const specs=[...Object.entries(base.HERO_NARRATIVE_CLIPS).map(([n,v])=>[n,v.duration,t=>c.sampleMovingPose(n,t)]),...Object.entries(s.HERO_SOCIAL_CLIPS).map(([n,v])=>[n,v.duration,t=>s.sampleSocialPose(n,t)]),...Object.entries(e.HERO_EFFORT_CLIPS).map(([n,v])=>[n,v.duration,t=>e.sampleEffortPose(n,t)])];
 const results=[];let comparisons=0;
 for(const f of [0,.25,.5,.75,1]){
  mesh.joint.set(origJ);mesh.weights.set(origW);
  for(const t of targets){const c=t.i*4+t.core,z=t.i*4+t.free,w=origW[c]*f;mesh.weights[c]-=w;mesh.joint[z]=t.shoulder;mesh.weights[z]=w;}
  const bind=skinPose({})[pi];let bindError=0;for(let k=0;k<bind.length;k+=3)bindError=Math.max(bindError,Math.hypot(bind[k]-neutral[k],bind[k+1]-neutral[k+1],bind[k+2]-neutral[k+2]));if(bindError>1e-7)throw Error("bind changed");
  const byClip={};
  for(const [name,duration,sample] of specs){const n=Math.ceil(duration*15),st={min:Infinity,max:0,low:0,high:0,otherLow:0,otherHigh:0,logSum:0,touchRatios:0};
   for(let k=0;k<=n;k++){const pos=skinPose(sample(k*duration/n))[pi];for(const face of faces){const v=skin.triangleArea(pos,...face.ids)/face.area;if(!Number.isFinite(v))throw Error("nonfinite");comparisons++;st.min=Math.min(st.min,v);st.max=Math.max(st.max,v);if(v<.15){st.low++;if(!face.touch)st.otherLow++;}if(v>3){st.high++;if(!face.touch)st.otherHigh++;}if(face.touch){st.logSum+=Math.abs(Math.log(Math.max(v,1e-12)));st.touchRatios++;}}}
   byClip[name]={...st,meanAbsLogTouched:st.logSum/st.touchRatios};
  }
  results.push({fraction:f,bindError,byClip});
 }
 mesh.joint.set(origJ);mesh.weights.set(origW);
 return {targets:targets.length,touchedFaces:faces.filter(x=>x.touch).length,clothFaces:faces.length,comparisons,results};
}
const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));console.log(JSON.stringify(study(doc,skin,base,c,s,e),null,2));
