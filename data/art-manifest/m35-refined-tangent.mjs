// Area-weighted UV tangent reference. Not a certified MikkTSpace implementation.
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const vec=(a,i,k=3)=>a.slice(i*k,i*k+k);
export function buildRefinedTangents(mesh){
 const count=mesh.positions.length/3,ts=new Float64Array(count*3),bs=new Float64Array(count*3),signs=new Int8Array(count);
 let degenerate=0,mirrored=0,mixed=0;
 for(let i=0;i<mesh.indices.length;i+=3){
  const ids=mesh.indices.slice(i,i+3),p=ids.map(j=>vec(mesh.positions,j)),uv=ids.map(j=>vec(mesh.uv,j,2));
  const e1=sub(p[1],p[0]),e2=sub(p[2],p[0]),d1=sub(uv[1],uv[0]),d2=sub(uv[2],uv[0]),det=d1[0]*d2[1]-d1[1]*d2[0],area=Math.hypot(...cross(e1,e2));
  if(Math.abs(det)<1e-12||area<1e-12){degenerate++;continue;}
  const s=det<0?-1:1;if(s<0)mirrored++;
  const t=e1.map((v,j)=>(v*d2[1]-e2[j]*d1[1])*area/det),b=e1.map((v,j)=>(e2[j]*d1[0]-v*d2[0])*area/det);
  for(const id of ids){
   if(signs[id]&&signs[id]!==s)mixed++;
   signs[id]=s;
   for(let j=0;j<3;j++){ts[id*3+j]+=t[j];bs[id*3+j]+=b[j];}
  }
 }
 if(degenerate||mixed)throw Error("UV tangent degeneracy or mixed handedness");
 for(const [a,b] of mesh.seams){
  if(signs[a]!==signs[b])throw Error("opposed root seam handedness");
  for(let k=0;k<3;k++){ts[a*3+k]=ts[b*3+k]=ts[a*3+k]+ts[b*3+k];bs[a*3+k]=bs[b*3+k]=bs[a*3+k]+bs[b*3+k];}
 }
 const tangents=[];
 for(let i=0;i<count;i++){
  const n=vec(mesh.normals,i),t=vec(ts,i),b=vec(bs,i),d=dot(n,t),q=t.map((x,j)=>x-d*n[j]),l=Math.hypot(...q);
  if(!Number.isFinite(l)||l<1e-12)throw Error("undefined tangent");
  const u=q.map(x=>x/l),w=dot(cross(n,u),b)<0?-1:1;
  tangents.push(...u,w);
 }
 return {tangents,degenerate,mirrored,mixed};
}
export function refinedTangentMesh(kind,seed=42,lod=0){
 const m=prepareRefinedGround(kind,seed,lod);return {...m,...buildRefinedTangents(m)};
}
