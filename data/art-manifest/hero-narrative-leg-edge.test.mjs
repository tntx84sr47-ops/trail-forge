import * as api from './hero-narrative-portable-skin.mjs';
import { readFileSync } from 'node:fs';
function edgeStudy(doc,api){
 const {primitives,skinPose,embeddedClip}=api.preparePortableSkin(doc),pi=primitives.findIndex(x=>x.material==="Cloth"),p=primitives[pi],names=doc.skins[0].joints.map(i=>doc.nodes[i].name),J=p.joint.slice(),W=p.weights.slice(),neutral=skinPose({})[pi],targets=[];
 for(let i=0;i<p.positions.length/3;i++){const a=[0,1,2,3].filter(k=>W[4*i+k]>0),core=a.find(k=>names[J[4*i+k]]==="core"),knee=a.find(k=>/^knee\.[LR]$/.test(names[J[4*i+k]]));if(a.length===2&&core!==undefined&&knee!==undefined)targets.push({i,core,slot:[0,1,2,3].find(k=>!a.includes(k)),dest:names.indexOf("hip."+names[J[4*i+knee]].at(-1))});}
 const set=new Set(targets.map(x=>x.i)),faces=[],edges=new Map(),len=(a,i,j)=>Math.hypot(a[3*i]-a[3*j],a[3*i+1]-a[3*j+1],a[3*i+2]-a[3*j+2]);
 for(let j=0;j<p.indices.length;j+=3){const ids=Array.from(p.indices.slice(j,j+3));if(!ids.some(x=>set.has(x)))continue;faces.push({ids,area:api.triangleArea(neutral,...ids),face:j/3});for(let k=0;k<3;k++){const [a,b]=[ids[k],ids[(k+1)%3]].sort((a,b)=>a-b);edges.set(a+":"+b,{a,b,len:len(neutral,a,b)});}}
 const es=[...edges.values()];if(es.some(e=>e.len<1e-8))throw Error("degenerate edge");
 let areaChecks=0,edgeChecks=0;const results=[];
 for(const fraction of [0,.5]){
  p.joint.set(J);p.weights.set(W);for(const t of targets){const c=4*t.i+t.core,z=4*t.i+t.slot,w=W[c]*fraction;p.weights[c]-=w;p.joint[z]=t.dest;p.weights[z]=w;}
  const clips={};
  for(const name of ["Idle","Walk","Run","Grip"]){const clip=embeddedClip(name),n=Math.ceil(clip.duration*240),st={frames:n+1,areaMin:Infinity,areaMax:0,areaLow:0,areaHigh:0,edgeMin:Infinity,edgeMax:0,edgeLow:0,edgeHigh:0,areaWorst:null,edgeWorst:null};
   for(let i=0;i<=n;i++){const t=i*clip.duration/n,{rotations,translations}=clip.sample(t),pos=skinPose(rotations,translations)[pi];
    for(const f of faces){const a=api.triangleArea(pos,...f.ids)/f.area;areaChecks++;if(!Number.isFinite(a))throw Error("nonfinite area");if(a<st.areaMin){st.areaMin=a;st.areaWorst={t,face:f.face};}st.areaMax=Math.max(st.areaMax,a);if(a<.15)st.areaLow++;if(a>3)st.areaHigh++;}
    for(const e of es){const v=len(pos,e.a,e.b)/e.len;edgeChecks++;if(!Number.isFinite(v))throw Error("nonfinite edge");if(v<st.edgeMin){st.edgeMin=v;st.edgeWorst={t,a:e.a,b:e.b};}st.edgeMax=Math.max(st.edgeMax,v);if(v<.4)st.edgeLow++;if(v>2)st.edgeHigh++;}
   }clips[name]=st;
  }
  results.push({fraction,clips});
 }
 p.joint.set(J);p.weights.set(W);return {faces:faces.length,edges:es.length,areaChecks,edgeChecks,results};
}
console.log(JSON.stringify(edgeStudy(JSON.parse(readFileSync(process.argv[2],'utf8')),api),null,2));
