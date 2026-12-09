// V11d.5 local branch collar deformation, overlapping components retained.
import {brokenTwig,auditBrokenTwig} from "./m35-broken-twig.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
export function collaredTwig(seed=42,lod=0){
 const m=brokenTwig(seed,lod),sides=[12,8,4][lod],rings=[12,7,4][lod],p=m.positions.slice(),N=m.normals.slice(),canonical=new Map(),sub=(a,b)=>a.map((v,j)=>v-b[j]),dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0),unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("zero normal");return a.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],pos=i=>m.positions.slice(i*3,i*3+3);
 const mean=ids=>[0,1,2].map(k=>ids.reduce((s,i)=>s+pos(i)[k],0)/ids.length);
 let maxDisplacement=0;
 for(const [partIndex,part] of m.parts.entries()){
 const count=partIndex?[7,4,3][lod]:rings;
 for(let r=0;r<count;r++){
  const start=part.startVertex+r*(sides+1),ids=Array.from({length:sides},(_,k)=>start+k),center=mean(ids),t=r/(count-1);
  for(const id of ids){const v=pos(id),radial=sub(v,center);let factor=1;
   if(partIndex===0){for(const child of m.parts.slice(1)){const along=(center[0]-child.base[0])/.019,dir=unit(sub(child.tip,child.base)),facing=Math.max(0,dot(unit(radial),dir));factor+=.27*Math.exp(-along*along)*facing**2}}
   else{factor=.68+.32*Math.min(1,t*5)+.26*Math.exp(-(((t-.20)/.16)**2));}
   const q=center.map((x,j)=>x+radial[j]*factor);canonical.set(m.logical[id],q);
  }
 }
 }
 // Every UV copy of each logical rim/seam vertex uses exactly the same deformed coordinate.
 for(let i=0;i<p.length/3;i++){const q=canonical.get(m.logical[i]);if(q){maxDisplacement=Math.max(maxDisplacement,Math.hypot(...sub(q,pos(i))));p.splice(i*3,3,...q)}}
 const at=i=>p.slice(i*3,i*3+3),acc=new Map();
 for(let i=0;i<m.barkIndices.length;i+=3){const ids=m.barkIndices.slice(i,i+3),[a,b,c]=ids.map(at),n=cross(sub(b,a),sub(c,a));for(const id of ids){const k=m.logical[id],v=acc.get(k)??[0,0,0];acc.set(k,v.map((x,j)=>x+n[j]))}}
 for(const id of new Set(m.barkIndices))N.splice(id*3,3,...unit(acc.get(m.logical[id])));
 // Leave hard endgrain axial normals distinct from bark normals.
 return {...m,positions:p,normals:N,maxDisplacement};
}
export function auditCollaredTwig(m){
 const a=auditBrokenTwig(m),t=detailTangents(m),old=brokenTwig(m.seed,m.lod),dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0);let checks=a.checks;
 const ok=(v,msg)=>{checks++;if(!v)throw Error(msg)};
 ok(JSON.stringify(m.indices)===JSON.stringify(old.indices)&&JSON.stringify(m.uv)===JSON.stringify(old.uv),"topology/UV");
 ok(t.degenerate===0&&t.fallback===0,"tangent");
 for(let i=0;i<m.positions.length/3;i++){const n=m.normals.slice(i*3,i*3+3),q=t.tangents.slice(i*4,i*4+3);ok(Math.abs(dot(n,q))<1e-8&&Math.abs(Math.hypot(...q)-1)<1e-8,"tangent frame")}
 ok(m.maxDisplacement<.004,"deformation budget");
 return {...a,checks,maxDisplacement:m.maxDisplacement};
}
