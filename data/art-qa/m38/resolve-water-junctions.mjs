// Offline review only: lake owns its footprint; earlier source river triangles own shared coverage.
// Subtract prior convex footprints without moving surviving source surface samples.
export function resolveWaterJunctions(result,{cell=2,epsilon=1e-9}={}){
 if(!(cell>0&&epsilon>0))throw Error('invalid options');
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const area=p=>{let a=0;for(let i=1;i+1<p.length;i++)a+=cross(p[0],p[i],p[i+1]);return Math.abs(a)/2;};
 const cut=(p,f,inside)=>{const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],fa=f(a),fb=f(b),ka=inside?fa>=0:fa<=0,kb=inside?fb>=0:fb<=0;if(ka)out.push(a);if(ka!==kb){const t=fa/(fa-fb);out.push(a.map((v,k)=>v+(b[k]-v)*t));}}return out;};
 const subtract=(p,t)=>{let q=p,parts=[];for(let k=0;k<3&&q.length>=3;k++){const f=v=>cross(t[k],t[(k+1)%3],v),outside=cut(q,f,false);if(area(outside)>epsilon)parts.push(outside);q=cut(q,f,true);}return parts;};
 const overlap=(p,t)=>{let q=p;for(let k=0;k<3&&q.length>=3;k++)q=cut(q,v=>cross(t[k],t[(k+1)%3],v),true);return area(q)>epsilon;};
 const keys=v=>{const x=v.map(p=>p[0]),z=v.map(p=>p[1]),out=[];for(let j=Math.floor(Math.min(...z)/cell);j<=Math.floor(Math.max(...z)/cell);j++)for(let i=Math.floor(Math.min(...x)/cell);i<=Math.floor(Math.max(...x)/cell);i++)out.push(i+','+j);return out;};
 const grid=new Map(),make=()=>({p:[],norm:[],uv:[],col:[],indices:[],depth:[],flow:[],triangles:0});
 const lake=make(),rivers=make(),stats={inputAreaM2:0,outputAreaM2:0,modifiedTriangles:0,fullyRemovedTriangles:0,droppedTinyAreaM2:0};
 function emit(m,t){const signed=cross(...t),ar=Math.abs(signed)/2;if(ar<=epsilon){stats.droppedTinyAreaM2+=ar;return;}if(signed>0)[t[1],t[2]]=[t[2],t[1]];for(const v of t){m.indices.push(m.p.length/3);m.p.push(v[0],v[2],v[1]);m.norm.push(...v.slice(3,6));m.uv.push(...v.slice(6,8));m.col.push(...v.slice(8,11));m.depth.push(v[11]);m.flow.push(...v.slice(12,14));}m.triangles++;stats.outputAreaM2+=ar;}
 for(const kind of ['lake','rivers']){
  const src=result[kind],dst=kind==='lake'?lake:rivers,n=src.p.length/3;
  if(n%3||src.indices.length!==n||src.indices.some((v,i)=>v!==i)||src.norm.length!==3*n||src.uv.length!==2*n||src.col.length!==3*n||src.depth.length!==n||src.flow.length!==2*n)throw Error('unexpected mesh layout');
  for(let i=0;i<n;i+=3){
   const t=[i,i+1,i+2].map(j=>[src.p[3*j],src.p[3*j+2],src.p[3*j+1],...src.norm.slice(3*j,3*j+3),...src.uv.slice(2*j,2*j+2),...src.col.slice(3*j,3*j+3),src.depth[j],...src.flow.slice(2*j,2*j+2)]);
   if(!t.flat().every(Number.isFinite))throw Error('nonfinite mesh');
   const ar=area(t);if(ar<=epsilon)throw Error('invalid source triangle');stats.inputAreaM2+=ar;
   if(cross(...t)<0)[t[1],t[2]]=[t[2],t[1]];
   const ks=keys(t),seen=new Set();for(const k of ks)for(const q of grid.get(k)||[])seen.add(q);
   let pieces=[t],modified=false;
   for(const q of seen){const next=[];for(const p of pieces){if(overlap(p,q)){modified=true;next.push(...subtract(p,q));}else next.push(p);}pieces=next;if(!pieces.length)break;}
   if(modified)stats.modifiedTriangles++;if(!pieces.length)stats.fullyRemovedTriangles++;
   for(const p of pieces)for(let j=1;j+1<p.length;j++)emit(dst,[p[0],p[j],p[j+1]]);
   // Prior original footprints cover the same union as accepted pieces (apart from numerical dust).
   for(const k of ks){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t);}
  }
 }
 return {lake,rivers,stats:{...stats,removedProjectedAreaM2:stats.inputAreaM2-stats.outputAreaM2},sourceStats:result.stats};
}
