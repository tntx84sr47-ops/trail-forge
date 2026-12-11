import * as api from './hero-narrative-portable-skin.mjs';
import { readFileSync } from 'node:fs';
function legStudy(doc,api){
 const {primitives,skinPose,embeddedClip}=api.preparePortableSkin(doc),pi=primitives.findIndex(x=>x.material==="Cloth"),p=primitives[pi],names=doc.skins[0].joints.map(i=>doc.nodes[i].name),J=p.joint.slice(),W=p.weights.slice(),neutral=skinPose({})[pi];
 const groups={arm:[],leg:[]};
 for(let i=0;i<p.positions.length/3;i++){
  const a=[0,1,2,3].filter(k=>W[4*i+k]>0),core=a.find(k=>names[J[4*i+k]]==="core"),limb=a.find(k=>/^(elbow|knee)\.[LR]$/.test(names[J[4*i+k]]));
  if(a.length!==2||core===undefined||limb===undefined)continue;
  const n=names[J[4*i+limb]],group=n.startsWith("knee")?"leg":"arm",dest=(group==="leg"?"hip.":"shoulder.")+n.at(-1);
  groups[group].push({i,core,slot:[0,1,2,3].find(k=>!a.includes(k)),dest:names.indexOf(dest)});
 }
 const legSet=new Set(groups.leg.map(t=>t.i)),armSet=new Set(groups.arm.map(t=>t.i));
 const faces=Array.from({length:p.indices.length/3},(_,i)=>{const ids=Array.from(p.indices.slice(i*3,i*3+3));return {ids,area:api.triangleArea(neutral,...ids),region:ids.some(v=>legSet.has(v))?"leg":ids.some(v=>armSet.has(v))?"arm":"other"};});
 const clips=doc.animations.map(a=>[a.name,embeddedClip(a.name)]),candidates=[["baseline",0,0],["leg25",0,.25],["leg50",0,.5],["leg75",0,.75],["leg100",0,1],["combined100",1,1]];
 let checks=0;const results=[];
 for(const [name,arm,leg] of candidates){
  p.joint.set(J);p.weights.set(W);
  for(const [key,f] of [["arm",arm],["leg",leg]])for(const t of groups[key]){
   const c=4*t.i+t.core,z=4*t.i+t.slot,w=W[c]*f;p.weights[c]-=w;p.joint[z]=t.dest;p.weights[z]=w;
  }
  let bind=0;const pos0=skinPose({})[pi];for(let k=0;k<pos0.length;k+=3)bind=Math.max(bind,Math.hypot(pos0[k]-neutral[k],pos0[k+1]-neutral[k+1],pos0[k+2]-neutral[k+2]));
  if(bind>1e-6)throw Error("bind changed");
  const byClip={};
  for(const [clip,c] of clips){
   const n=Math.ceil(c.duration*60),st={low:0,high:0,min:Infinity,max:0,regions:Object.fromEntries(["leg","arm","other"].map(k=>[k,{low:0,high:0,min:Infinity,max:0}]))};
   for(let i=0;i<=n;i++){
    const {rotations,translations}=c.sample(i*c.duration/n),pos=skinPose(rotations,translations)[pi];
    for(const face of faces){
     const a=api.triangleArea(pos,...face.ids)/face.area;checks++;if(!Number.isFinite(a))throw Error("nonfinite");
     for(const x of [st,st.regions[face.region]]){x.min=Math.min(x.min,a);x.max=Math.max(x.max,a);if(a<.15)x.low++;if(a>3)x.high++;}
    }
   }
   byClip[clip]=st;
  }
  results.push({name,arm,leg,bind,byClip});
 }
 p.joint.set(J);p.weights.set(W);
 return {counts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),faces:Object.fromEntries(["leg","arm","other"].map(k=>[k,faces.filter(f=>f.region===k).length])),checks,results};
}
console.log(JSON.stringify(legStudy(JSON.parse(readFileSync(process.argv[2],'utf8')),api),null,2));
