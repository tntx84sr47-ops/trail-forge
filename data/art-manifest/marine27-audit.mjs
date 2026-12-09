import {marine26Prepare,marine26Exact,marine26Transform,marine26TriangleHit} from './marine26-exact.mjs';
// Offline review of authored surface connections and the two simultaneously moving oars.
export function marine27MountContacts(mesh){
 const body=marine26Prepare(mesh),out=[];
 for(const s of mesh.supports){
 const socket=mesh.fittings.find(f=>f.kind==='socket'&&f.key===s.key);
 let hull=0,shoe=0;
 for(const a of body.slice(s.start,s.start+s.count))for(const t of body){
 const isHull=['hull','rim','deck'].includes(t.tag),isShoe=t.index>=socket.start&&t.index<socket.start+32;
 if((!isHull&&!isShoe)||!a.lo.every((v,k)=>v<=t.hi[k]+1e-9&&a.hi[k]>=t.lo[k]-1e-9))continue;
 if(marine26TriangleHit(a.p,t.p)){if(isHull)hull++;else shoe++;}
 }
 out.push({key:s.key,hull,shoe,ok:hull>0&&shoe>0});
 }
 return out;
}
export function marine27OarPair(oar,left,right){
 const p=oar.map(t=>{const p=t.p.map(v=>marine26Transform(v,left.direction).map((x,i)=>x+left.pivot[i]));return {...t,p,lo:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),hi:[0,1,2].map(k=>Math.max(...p.map(v=>v[k])))};});
 return marine26Exact(p,oar,right,{stopAfter:1});
}
// Surface-area fraction of source blade triangles under the water plane; not a force estimate.
export function marine27BladeWet(oar,pose,waterY=0){
 const area=(a,b,c)=>{const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);return .5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);};
 const clip=(poly,measure)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=measure(a),db=measure(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((x,k)=>x+(b[k]-x)*t));}}return out;};
 const sum=poly=>poly.slice(1,-1).reduce((n,v,i)=>n+area(poly[0],v,poly[i+2]),0);
 let wet=0,total=0;
 for(const t of oar){const blade=clip(t.p,p=>-p[1]-.78);if(blade.length<3)continue;const p=blade.map(v=>marine26Transform(v,pose.direction).map((x,k)=>x+pose.pivot[k]));total+=sum(p);wet+=sum(clip(p,v=>waterY-v[1]));}
 return {wet,total,fraction:total?wet/total:0};
}
