// V10.4 offline terrain-fit adapter. WORLD supplies authoritative sampling.
// All world positions and clearances in meters. No collision or runtime hooks.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
const clusters={stone:"stone_group",root:"root_fan",twig:"driftwood",leaf:"leaf_litter",needle:"pine_litter"};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(v=>v/Math.hypot(...a));
function sampleAt(sample,x,z){
 const s=sample(x,z);
 if(!s||!Number.isFinite(s.height)||typeof s.blocked!=="boolean"||!Number.isFinite(s.waterDepth)||s.waterDepth<0||!Number.isFinite(s.clearance))throw Error("invalid terrain sample");
 return s;
}
function priority(id){let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
export function terrainFitDetails(candidates,sample,options={}){
 const {camera=[0,0],maxTriangles=12000,maxInstances=500,near=3,mid=9,far=16,maxSlope=32,maxGap=.055,burial=.006,refined=true,tierShares=[.45,.35,.20]}=options;
 if(!Array.isArray(candidates)||candidates.length>30000||typeof sample!=="function"||!Array.isArray(camera)||camera.length!==2||!camera.every(Number.isFinite)||!Number.isSafeInteger(maxTriangles)||maxTriangles<0||!Number.isSafeInteger(maxInstances)||maxInstances<0||![near,mid,far,maxSlope,maxGap,burial].every(Number.isFinite)||near<0||mid<=near||far<=mid||maxSlope<0||maxSlope>=85||maxGap<0||burial<0||typeof refined!=="boolean"||!Array.isArray(tierShares)||tierShares.length!==3||!tierShares.every(v=>Number.isFinite(v)&&v>=0)||Math.abs(tierShares.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error("invalid terrain fit options");
 const seen=new Set(),eligible=[],rejected={range:0,mask:0,slope:0,relief:0,budget:0};
 for(const p of candidates){
  if(!p||typeof p.id!=="string"||seen.has(p.id)||!Object.hasOwn(clusters,p.kind)||![p.x,p.z,p.scale,p.yaw].every(Number.isFinite)||p.scale<=0||p.scale>4||!Number.isSafeInteger(p.meshSeed))throw Error("invalid detail candidate");
  seen.add(p.id);
  const d=Math.hypot(p.x-camera[0],p.z-camera[1]);if(d>far){rejected.range++;continue;}
  eligible.push({...p,d,rank:priority(p.id)});
 }
 eligible.sort((a,b)=>a.d-b.d||a.rank-b.rank||(a.id<b.id?-1:a.id>b.id?1:0));
 const out=[],tierTriangles=[0,0,0],tierCaps=tierShares.map(v=>Math.floor(v*maxTriangles));let triangles=0;
 for(const p of eligible){
  if(out.length>=maxInstances){rejected.budget++;continue;}
  const tier=p.d<=near?0:p.d<=mid?1:2;
  const variants=tier===0?[{kind:clusters[p.kind],meshLod:0,refined:refined&&["root_fan","leaf_litter"].includes(clusters[p.kind])},{kind:clusters[p.kind],meshLod:1,refined:false},{kind:p.kind,meshLod:1,refined:false}]:tier===1?[{kind:clusters[p.kind],meshLod:1,refined:false},{kind:p.kind,meshLod:1,refined:false}]:[{kind:p.kind,meshLod:1,refined:false}];
  let selected;
  for(const v of variants){const mesh=Object.hasOwn(clusters,v.kind)?groundDetailMesh(v.kind,p.meshSeed,v.meshLod):v.refined?refinedGroundMesh(v.kind,p.meshSeed,v.meshLod):groundCluster(v.kind,p.meshSeed,v.meshLod);const tris=mesh.indices.length/3;if(triangles+tris<=maxTriangles&&tierTriangles[tier]+tris<=tierCaps[tier]){selected={...v,mesh,tris};break;}}
  if(!selected){rejected.budget++;continue;}
  const {kind,meshLod,mesh,tris}=selected;
  const c=sampleAt(sample,p.x,p.z),e=.06;
  if(c.blocked||c.waterDepth>0||c.clearance<0){rejected.mask++;continue;}
  const dx=(sampleAt(sample,p.x+e,p.z).height-sampleAt(sample,p.x-e,p.z).height)/(2*e),dz=(sampleAt(sample,p.x,p.z+e).height-sampleAt(sample,p.x,p.z-e).height)/(2*e);
  const slope=Math.atan(Math.hypot(dx,dz))*180/Math.PI;if(slope>maxSlope){rejected.slope++;continue;}
  const up=unit([-dx,1,-dz]),yaw=[Math.cos(p.yaw),0,Math.sin(p.yaw)],right=unit(yaw.map((v,j)=>v-dot(yaw,up)*up[j])),forward=cross(right,up);
  // Conservative disk bound for exclusions; provider clearance is distance to nearest forbidden region.
  let radius=0;const local=[];
  for(let i=0;i<mesh.positions.length;i+=3){
   const [x,y,z]=mesh.positions.slice(i,i+3).map(v=>v*p.scale),v=[0,1,2].map(j=>x*right[j]+y*up[j]+z*forward[j]);
   radius=Math.max(radius,Math.hypot(v[0],v[2]));local.push(v);
  }
  if(c.clearance<radius){rejected.mask++;continue;}
  let lift=-Infinity,err=0,blocked=false;
  // Compare vertices to terrain; contact is a vertex-support approximation only.
  for(const v of local){
   const t=sampleAt(sample,p.x+v[0],p.z+v[2]);
   if(t.blocked||t.waterDepth>0||t.clearance<0){blocked=true;break;}
   const gap=t.height-c.height-v[1];lift=Math.max(lift,gap);err=Math.max(err,Math.abs(t.height-c.height-dx*v[0]-dz*v[2]));
  }
  if(blocked){rejected.mask++;continue;}
  // Check terrain departure from tangent plane separately from intended model height.
  if(err>maxGap){rejected.relief++;continue;}
  const y=c.height+lift-burial;
  out.push({id:p.id,kind,tier,meshLod,refined:selected.refined,meshSeed:p.meshSeed,position:[p.x,y,p.z],basis:[right,up,forward],scale:p.scale,triangles:tris,radius,slope,terrainError:err,minVertexClearance:-burial});
  triangles+=tris;tierTriangles[tier]+=tris;
 }
 return {instances:out,triangles,rejected,tierTriangles,tierCaps};
}
