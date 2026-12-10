// V10.9-ART optional offline terrain deformation for a living root.
// Y displacement follows the local terrain residual while preserving X/Z and UVs.
// This makes each fitted geometry unique; do NOT assume reusable GPU instancing.
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {rootEndVertexIds} from "./m35-living-root-fit.mjs";
import {buildRefinedTangents} from "./m35-refined-tangent.mjs";
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
function terrain(sample,x,z){const t=sample(x,z);if(!t||!Number.isFinite(t.height)||typeof t.blocked!=="boolean"||!Number.isFinite(t.waterDepth)||t.waterDepth<0||!Number.isFinite(t.clearance))throw Error("invalid terrain sample");return t;}
export function drapeLivingRoot(p,sample,options={}){
 const {maxSlope=32,maxCorrection=.09,maxEdgeStretch=1.55,minEndBurial=.006,minExposure=.005}=options;
 if(!p||typeof p.id!=="string"||!p.id||![p.x,p.z,p.scale,p.yaw].every(Number.isFinite)||p.scale<.25||p.scale>4||!Number.isSafeInteger(p.meshSeed)||![0,1].includes(p.lod)||typeof sample!=="function"||![maxSlope,maxCorrection,maxEdgeStretch,minEndBurial,minExposure].every(Number.isFinite)||maxSlope<0||maxSlope>=85||maxCorrection<0||maxEdgeStretch<1||minEndBurial<0||minExposure<0)throw Error("invalid drape request");
 let sampleCalls=0;const at=(x,z)=>{sampleCalls++;return terrain(sample,x,z);},fail=(reason,extra={})=>({id:p.id,accepted:false,reason,sampleCalls,...extra});
 const center=at(p.x,p.z);if(center.blocked||center.waterDepth>0||center.clearance<0)return fail("mask");
 const e=.05,dx=(at(p.x+e,p.z).height-at(p.x-e,p.z).height)/(2*e),dz=(at(p.x,p.z+e).height-at(p.x,p.z-e).height)/(2*e),slope=Math.atan(Math.hypot(dx,dz))*180/Math.PI;
 if(slope>maxSlope)return fail("slope",{slope});
 const up=unit([-dx,1,-dz]),yaw=[Math.cos(p.yaw),0,Math.sin(p.yaw)],right=unit(yaw.map((x,j)=>x-dot(yaw,up)*up[j])),forward=cross(right,up),basis=[right,up,forward];
 const mesh=livingGroundMesh("root_fan",p.meshSeed,p.lod),ends=new Set(rootEndVertexIds(mesh)),old=[],positions=[],cache=new Map();
 let radius=0,maxDisplacement=0,minEndDepth=Infinity,peak=-Infinity;
 for(let i=0;i<mesh.positions.length;i+=3){
  const q=mesh.positions.slice(i,i+3).map(v=>v*p.scale),v=[0,1,2].map(j=>q.reduce((s,x,k)=>s+x*basis[k][j],0));
  radius=Math.max(radius,Math.hypot(v[0],v[2]));old.push(...v);
 }
 if(center.clearance<radius)return fail("mask",{radius});
 for(let i=0;i<old.length;i+=3){
  const x=old[i],y=old[i+1],z=old[i+2],key=x+":"+z;
  let t=cache.get(key);if(!t){t=at(p.x+x,p.z+z);cache.set(key,t);}
  if(t.blocked||t.waterDepth>0||t.clearance<0)return fail("mask",{radius});
  const d=t.height-center.height-dx*x-dz*z;maxDisplacement=Math.max(maxDisplacement,Math.abs(d));
  if(Math.abs(d)>maxCorrection)return fail("correction",{maxDisplacement});
  positions.push(x,y+d,z);
  const gap=center.height+y+d-t.height;peak=Math.max(peak,gap);
  if(ends.has(i/3))minEndDepth=Math.min(minEndDepth,-gap);
 }
 if(minEndDepth<minEndBurial)return fail("exposed_end",{minEndDepth});
 if(peak<minExposure)return fail("buried",{peak});
 const n=new Float64Array(positions.length);let worstStretch=1;
 const vec=(ar,i)=>ar.slice(i*3,i*3+3),sub=(a,b)=>a.map((v,j)=>v-b[j]);
 for(let i=0;i<mesh.indices.length;i+=3){
  const ids=mesh.indices.slice(i,i+3),v=ids.map(j=>vec(positions,j)),o=ids.map(j=>vec(old,j));
  const face=cross(sub(v[1],v[0]),sub(v[2],v[0])),orig=cross(sub(o[1],o[0]),sub(o[2],o[0]));
  if(Math.hypot(...face)<1e-12||dot(face,orig)<=0)return fail("inverted");
  for(let j=0;j<3;j++){
   const k=(j+1)%3,a=Math.hypot(...sub(o[j],o[k])),b=Math.hypot(...sub(v[j],v[k]));
   if(a<1e-12||b<1e-12)return fail("degenerate");
   worstStretch=Math.max(worstStretch,b/a,a/b);
  }
  if(worstStretch>maxEdgeStretch)return fail("stretch",{worstStretch});
  for(const id of ids)for(let k=0;k<3;k++)n[id*3+k]+=face[k];
 }
 for(const [a,b] of mesh.seams)for(let k=0;k<3;k++)n[a*3+k]=n[b*3+k]=n[a*3+k]+n[b*3+k];
 const normals=[];for(let i=0;i<n.length;i+=3){const q=Array.from(n.slice(i,i+3));if(Math.hypot(...q)<1e-12)return fail("normal");normals.push(...unit(q));}
 const result={...mesh,positions,normals},tangents=buildRefinedTangents(result).tangents;
 return {id:p.id,accepted:true,position:[p.x,center.height,p.z],scale:1,geometryRevision:"living-root-v107-art-draped",mesh:{...result,tangents},sampleCalls,radius,slope,maxDisplacement,worstStretch,minEndDepth,maxExposure:peak,triangles:mesh.indices.length/3};
}
