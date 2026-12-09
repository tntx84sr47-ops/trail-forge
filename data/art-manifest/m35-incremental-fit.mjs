// V10.10 incremental exact single-candidate fitting reference.
// Yield only on terrain-provider misses; cache exact coordinates within one candidate.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
const clusters={stone:"stone_group",root:"root_fan",twig:"driftwood",leaf:"leaf_litter",needle:"pine_litter"};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(v=>v/Math.hypot(...a));
export function createFitTemplates(limit=64){
 if(!Number.isSafeInteger(limit)||limit<1||limit>1024)throw Error("invalid template limit");
 const map=new Map();let hits=0,builds=0;
 function get(kind,seed,tier,refined){
  const k=JSON.stringify([kind,seed,tier,refined]);if(map.has(k)){const v=map.get(k);map.delete(k);map.set(k,v);hits++;return v;}
  const name=tier===2?kind:clusters[kind],meshLod=tier?1:0,useRefined=tier===0&&refined&&["root_fan","leaf_litter"].includes(name);
  const mesh=tier===2?groundDetailMesh(name,seed,1):useRefined?refinedGroundMesh(name,seed,0):groundCluster(name,seed,meshLod);
  const result={kind:name,meshLod,refined:useRefined,mesh};if(map.size>=limit)map.delete(map.keys().next().value);map.set(k,result);builds++;return result;
 }
 return {get,stats:()=>({hits,builds,resident:map.size}),clear:()=>map.clear()};
}
export function* incrementalFitCandidate(p,templates,options={}){
 const {maxSlope=32,maxGap=.055,burial=.006,refined=true,tiers=[0,1,2]}=options;
 if(!p||typeof p.id!=="string"||!Object.hasOwn(clusters,p.kind)||![p.x,p.z,p.scale,p.yaw].every(Number.isFinite)||p.scale<=0||p.scale>4||!Number.isSafeInteger(p.meshSeed)||!templates||typeof templates.get!=="function"||![maxSlope,maxGap,burial].every(Number.isFinite)||maxSlope<0||maxSlope>=85||maxGap<0||burial<0||typeof refined!=="boolean"||!Array.isArray(tiers)||!tiers.length||new Set(tiers).size!==tiers.length||!tiers.every(t=>[0,1,2].includes(t)))throw Error("invalid candidate");
 const memo=new Map(),variants=[null,null,null];
 function* read(x,z){
  const key=x+":"+z;if(memo.has(key))return memo.get(key);
  const s=yield {x,z};if(!s||!Number.isFinite(s.height)||typeof s.blocked!=="boolean"||!Number.isFinite(s.waterDepth)||s.waterDepth<0||!Number.isFinite(s.clearance))throw Error("invalid terrain sample");
  const value={height:s.height,blocked:s.blocked,waterDepth:s.waterDepth,clearance:s.clearance};memo.set(key,value);return value;
 }
 const c=yield* read(p.x,p.z),e=.06;
 if(c.blocked||c.waterDepth>0||c.clearance<0)return null;
 const dx=((yield* read(p.x+e,p.z)).height-(yield* read(p.x-e,p.z)).height)/(2*e),dz=((yield* read(p.x,p.z+e)).height-(yield* read(p.x,p.z-e)).height)/(2*e);
 const slope=Math.atan(Math.hypot(dx,dz))*180/Math.PI;if(slope>maxSlope)return null;
 const up=unit([-dx,1,-dz]),yaw=[Math.cos(p.yaw),0,Math.sin(p.yaw)],right=unit(yaw.map((v,j)=>v-dot(yaw,up)*up[j])),forward=cross(right,up);
 for(const tier of tiers){
  const {kind,meshLod,refined:useRefined,mesh}=templates.get(p.kind,p.meshSeed,tier,refined),tris=mesh.indices.length/3;
  let radius=0;const local=[];
  for(let i=0;i<mesh.positions.length;i+=3){
   const [x,y,z]=mesh.positions.slice(i,i+3).map(v=>v*p.scale),v=[0,1,2].map(j=>x*right[j]+y*up[j]+z*forward[j]);radius=Math.max(radius,Math.hypot(v[0],v[2]));local.push(v);
  }
  if(c.clearance<radius)continue;
  let lift=-Infinity,err=0,blocked=false;
  for(const v of local){
   const t=yield* read(p.x+v[0],p.z+v[2]);
   if(t.blocked||t.waterDepth>0||t.clearance<0){blocked=true;break;}
   const gap=t.height-c.height-v[1];lift=Math.max(lift,gap);err=Math.max(err,Math.abs(t.height-c.height-dx*v[0]-dz*v[2]));
  }
  if(blocked||err>maxGap)continue;
  variants[tier]={id:p.id,kind,tier,meshLod,refined:useRefined,meshSeed:p.meshSeed,position:[p.x,c.height+lift-burial,p.z],basis:[right,up,forward],scale:p.scale,triangles:tris,radius,slope,terrainError:err,minVertexClearance:-burial};
 }
 return variants.some(Boolean)?{id:p.id,x:p.x,z:p.z,variants}:null;
}
