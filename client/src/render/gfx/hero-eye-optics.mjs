/** Geometry utilities for the existing authored, truncated eyeball.
 * Compact each eye without changing source triangle shape or UVs. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function compactEye(positions,normals,uv,indices,sign){
 const ids=[],remap=new Map(),out={positions:[],normals:[],uv:[],indices:[],center:[],pivot:[]};
 for(let i=0;i<indices.length;i+=3){
  const t=indices.slice(i,i+3);if(!t.every(j=>positions[j*3]*sign>0))continue;
  for(const j of t){
   if(!remap.has(j)){remap.set(j,ids.length);ids.push(j);}
   out.indices.push(remap.get(j));
  }
 }
 if(!ids.length)return null;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const j of ids)for(let k=0;k<3;k++){const x=positions[j*3+k];lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);}
 out.center=lo.map((x,k)=>(x+hi[k])/2);
 // The mesh is truncated behind the equator; bbox depth is not a globe centre.
 const radii=ids.map(j=>Math.hypot(positions[j*3]-out.center[0],positions[j*3+1]-out.center[1]));
 const max=Math.max(...radii),ring=ids.filter((j,k)=>radii[k]>=max*.97);
 const z=ring.reduce((s,j)=>s+positions[j*3+2],0)/ring.length;
 out.pivot=[out.center[0],out.center[1],clamp(z,lo[2],hi[2])];
 for(const j of ids){
  out.positions.push(...positions.slice(j*3,j*3+3).map((x,k)=>x-out.center[k]));
  out.normals.push(...normals.slice(j*3,j*3+3));out.uv.push(...uv.slice(j*2,j*2+2));
 }
 return out;
}
/** A single common target in head space. Avoid independent wandering eyes.
 * Return angles in radians for YXZ Euler order, forward +Z. */
export function binocularAngles(centers,yaw,pitch,distance=3){
 if(centers.length!==2||centers.some(p=>p.length!==3||!p.every(Number.isFinite))||![yaw,pitch,distance].every(Number.isFinite)||distance<.8)return null;
 const mid=centers[0].map((x,k)=>(x+centers[1][k])/2);
 yaw=clamp(yaw,-.14,.14);pitch=clamp(pitch,-.065,.065);
 const target=[mid[0]+Math.sin(yaw)*Math.cos(pitch)*distance,mid[1]-Math.sin(pitch)*distance,mid[2]+Math.cos(yaw)*Math.cos(pitch)*distance];
 return centers.map(p=>{const d=target.map((x,k)=>x-p[k]);return [clamp(Math.atan2(-d[1],Math.hypot(d[0],d[2])),-.10,.10),clamp(Math.atan2(d[0],d[2]),-.20,.20)];});
}
