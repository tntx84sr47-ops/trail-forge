import * as api from './hero-narrative-portable-skin.mjs';
import { readFileSync } from 'node:fs';
function heldOut(doc,api){
 const {primitives,skinPose,embeddedClip}=api.preparePortableSkin(doc),pi=primitives.findIndex(x=>x.material==="Cloth"),p=primitives[pi],jn=doc.skins[0].joints.map(i=>doc.nodes[i].name),J=p.joint.slice(),W=p.weights.slice(),neutral=skinPose({})[pi],target=[];
 for(let i=0;i<p.positions.length/3;i++){const ks=[0,1,2,3].filter(k=>W[4*i+k]>0),core=ks.find(k=>jn[J[4*i+k]]==="core"),elbow=ks.find(k=>/^elbow\.[LR]$/.test(jn[J[4*i+k]]));if(ks.length===2&&core!==undefined&&elbow!==undefined)target.push({i,core,slot:[0,1,2,3].find(k=>!ks.includes(k)),id:jn.indexOf("shoulder."+jn[J[4*i+elbow]].at(-1))});}
 if(target.length!==140)throw Error("pinned target count");
 const faces=Array.from({length:p.indices.length/3},(_,i)=>{const ids=Array.from(p.indices.slice(i*3,i*3+3));return {ids,area:api.triangleArea(neutral,...ids)};});
 const clips=doc.animations.map(a=>[a.name,embeddedClip(a.name)]);let checks=0;const results=[];
 for(const fraction of [0,1]){
  p.joint.set(J);p.weights.set(W);
  for(const t of target){const c=t.i*4+t.core,z=t.i*4+t.slot,w=W[c]*fraction;p.weights[c]-=w;p.joint[z]=t.id;p.weights[z]=w;}
  const byClip={};
  for(const [name,c] of clips){const n=Math.ceil(c.duration*60),st={frames:n+1,min:Infinity,max:0,low:0,high:0,lowFace:new Set(),highFace:new Set(),worst:null};
   for(let i=0;i<=n;i++){const t=i*c.duration/n,{rotations,translations}=c.sample(t),pos=skinPose(rotations,translations)[pi];
    for(let j=0;j<faces.length;j++){const f=faces[j],ratio=api.triangleArea(pos,...f.ids)/f.area;checks++;if(!Number.isFinite(ratio))throw Error("nonfinite");if(ratio<st.min){st.min=ratio;st.worst={t,face:j};}st.max=Math.max(st.max,ratio);if(ratio<.15){st.low++;st.lowFace.add(j);}if(ratio>3){st.high++;st.highFace.add(j);}}
   }
   byClip[name]={...st,lowFace:st.lowFace.size,highFace:st.highFace.size};
  }
  results.push({fraction,byClip});
 }
 p.joint.set(J);p.weights.set(W);return {checks,results};
}
console.log(JSON.stringify(heldOut(JSON.parse(readFileSync(process.argv[2],'utf8')),api),null,2));
