// V10.9-ART: rigid datum-anchored living root fit, separate from runtime planners.
// A conservative clearance provider and a static terrain snapshot are required.
// Guarantees are for sampled vertices, not arbitrary sub-triangle terrain.
import {livingGroundMesh} from "./m35-living-ground.mjs";
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(v=>v/Math.hypot(...a));
function sampleAt(sample,x,z){
 const t=sample(x,z);
 if(!t||!Number.isFinite(t.height)||typeof t.blocked!=="boolean"||!Number.isFinite(t.waterDepth)||t.waterDepth<0||!Number.isFinite(t.clearance))throw Error("invalid terrain sample");
 return t;
}
export function rootEndVertexIds(mesh){
 if(mesh.kind!=="root_fan"||![0,1].includes(mesh.lod))throw Error("invalid living root mesh");
 const sides=mesh.lod?5:8,branches=mesh.branches.length,step=sides*6;
 if(mesh.capIndices.length!==branches*step)throw Error("unexpected root cap topology");
 // Basal cap of trunk and distal cap of every branch. Child starts are interior junctions.
 const ids=new Set(mesh.capIndices.slice(0,sides*3));
 for(let b=0;b<branches;b++)for(const id of mesh.capIndices.slice(b*step+sides*3,(b+1)*step))ids.add(id);
 return [...ids];
}
export function fitLivingRoot(p,sample,options={}){
 const {maxSlope=32,maxRelief=.035,minEndBurial=.006,minExposure=.005,normalStep=.05}=options;
 if(!p||typeof p.id!=="string"||!p.id||![p.x,p.z,p.scale,p.yaw].every(Number.isFinite)||p.scale<.25||p.scale>4||!Number.isSafeInteger(p.meshSeed)||![0,1].includes(p.lod)||typeof sample!=="function"||![maxSlope,maxRelief,minEndBurial,minExposure,normalStep].every(Number.isFinite)||maxSlope<0||maxSlope>=85||maxRelief<0||minEndBurial<0||minExposure<0||normalStep<=0||normalStep>.5)throw Error("invalid living root fit");
 let calls=0;const at=(x,z)=>{calls++;return sampleAt(sample,x,z);};
 const fail=(reason,extra={})=>({accepted:false,id:p.id,reason,sampleCalls:calls,...extra});
 const h=at(p.x,p.z);if(h.blocked||h.waterDepth>0||h.clearance<0)return fail("mask");
 const e=normalStep,dx=(at(p.x+e,p.z).height-at(p.x-e,p.z).height)/(2*e),dz=(at(p.x,p.z+e).height-at(p.x,p.z-e).height)/(2*e);
 const slope=Math.atan(Math.hypot(dx,dz))*180/Math.PI;if(slope>maxSlope)return fail("slope",{slope});
 const up=unit([-dx,1,-dz]),yaw=[Math.cos(p.yaw),0,Math.sin(p.yaw)],right=unit(yaw.map((v,j)=>v-dot(yaw,up)*up[j])),forward=cross(right,up),basis=[right,up,forward];
 const mesh=livingGroundMesh("root_fan",p.meshSeed,p.lod),ends=new Set(rootEndVertexIds(mesh)),local=[];
 let radius=0;
 for(let i=0;i<mesh.positions.length;i+=3){
  const [x,y,z]=mesh.positions.slice(i,i+3).map(v=>v*p.scale),v=[0,1,2].map(j=>x*right[j]+y*up[j]+z*forward[j]);radius=Math.max(radius,Math.hypot(v[0],v[2]));local.push(v);
 }
 if(h.clearance<radius)return fail("mask",{radius,slope});
 // No lift. Reconstruct sample clearance relative to the tilted ground plane.
 let minEndDepth=Infinity,maxExposure=-Infinity,maxError=0,exposed=0,oldLift=-Infinity;
 const cache=new Map();
 for(const [i,v] of local.entries()){
  const x=p.x+v[0],z=p.z+v[2],key=x+":"+z;
  let t=cache.get(key);if(!t){t=at(x,z);cache.set(key,t);}
  if(t.blocked||t.waterDepth>0||t.clearance<0)return fail("mask",{radius,slope});
  const gap=h.height+v[1]-t.height,relief=Math.abs(t.height-h.height-dx*v[0]-dz*v[2]);
  maxError=Math.max(maxError,relief);maxExposure=Math.max(maxExposure,gap);if(gap>0)exposed++;
  oldLift=Math.max(oldLift,-gap);
  if(ends.has(i))minEndDepth=Math.min(minEndDepth,-gap);
 }
 const info={radius,slope,maxError,minEndDepth,maxExposure};
 if(maxError>maxRelief)return fail("relief",info);
 if(minEndDepth<minEndBurial)return fail("exposed_end",info);
 if(maxExposure<minExposure)return fail("buried",info);
 return {accepted:true,id:p.id,meshSeed:p.meshSeed,lod:p.lod,position:[p.x,h.height,p.z],basis,scale:p.scale,triangles:mesh.indices.length/3,geometryRevision:"living-root-v107-art",sampleCalls:calls,...info,exposedVertexFraction:exposed/local.length,legacyMinVertexLift:oldLift-.006,legacyMinEndDepth:minEndDepth-(oldLift-.006)};
}
