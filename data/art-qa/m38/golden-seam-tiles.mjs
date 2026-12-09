// M3.8 offline seam-safe tile candidate, no live terrain changes.
export function buildSeamTile(g,x0,z0,size,step){
 if(![x0,z0,size,step].every(Number.isInteger)||size<1||step<1||size%step||x0<0||z0<0||x0+size>=g.n||z0+size>=g.n)throw Error("tile bounds");
 const x1=x0+size,z1=z0+size,p=[],norm=[],uv=[],indices=[],grid=[],ids=new Map();
 const vertex=(x,z)=>{
  const key=x+","+z;if(ids.has(key))return ids.get(key);
  const wx=g.w.minX+x*g.c,wz=g.w.minZ+z*g.c,i=p.length/3;
  const y=Number.isInteger(x)&&Number.isInteger(z)?g.at(x,z):g.heightAt(wx,wz);
  const n=g.normal(Math.round(x),Math.round(z));
  p.push(wx,y,wz);norm.push(...n);uv.push(wx,-wz);grid.push([x,z]);ids.set(key,i);return i;
 };
 for(let z=z0;z<z1;z+=step)for(let x=x0;x<x1;x+=step){
  const a=vertex(x,z),b=vertex(x+step,z),c=vertex(x,z+step),d=vertex(x+step,z+step);
  if(step===1||!(x===x0||z===z0||x+step===x1||z+step===z1)){indices.push(a,c,b,b,c,d);continue;}
  // Boundary edges always retain all original lattice vertices; interior edges remain coarse.
  const ring=[a];
  if(x===x0)for(let k=1;k<step;k++)ring.push(vertex(x,z+k));
  ring.push(c);
  if(z+step===z1)for(let k=1;k<step;k++)ring.push(vertex(x+k,z+step));
  ring.push(d);
  if(x+step===x1)for(let k=1;k<step;k++)ring.push(vertex(x+step,z+step-k));
  ring.push(b);
  if(z===z0)for(let k=1;k<step;k++)ring.push(vertex(x+step-k,z));
  const m=vertex(x+step/2,z+step/2);
  for(let k=0;k<ring.length;k++)indices.push(m,ring[k],ring[(k+1)%ring.length]);
 }
 return {p,norm,uv,indices,grid,step,bounds:{x0,z0,x1,z1},triangles:indices.length/3};
}
export function auditSeamTile(g,t){
 const {x0,z0,x1,z1}=t.bounds,w=x1-x0+1,h=z1-z0+1,values=new Float64Array(w*h).fill(NaN),edges=new Map();
 for(let i=0;i<t.indices.length;i+=3){
  const ids=t.indices.slice(i,i+3),[a,b,c]=ids.map(j=>t.grid[j]),[ay,by,cy]=ids.map(j=>t.p[j*3+1]);
  const area=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
  if(area<=0)throw Error("nonpositive winding");
  for(let k=0;k<3;k++){const u=ids[k],v=ids[(k+1)%3],key=Math.min(u,v)+","+Math.max(u,v),row=edges.get(key)||{count:0,orientation:0,u,v};row.count++;row.orientation+=u<v?1:-1;edges.set(key,row);}
  for(let z=Math.ceil(Math.min(a[1],b[1],c[1]));z<=Math.floor(Math.max(a[1],b[1],c[1]));z++)for(let x=Math.ceil(Math.min(a[0],b[0],c[0]));x<=Math.floor(Math.max(a[0],b[0],c[0]));x++){
   const u=((z-a[1])*(c[0]-a[0])-(x-a[0])*(c[1]-a[1]))/area,v=((b[1]-a[1])*(x-a[0])-(b[0]-a[0])*(z-a[1]))/area;
   if(u< -1e-9||v< -1e-9||u+v>1+1e-9)continue;
   const y=ay+u*(by-ay)+v*(cy-ay),j=(z-z0)*w+x-x0;
   if(Number.isFinite(values[j])&&Math.abs(values[j]-y)>1e-7)throw Error("inconsistent shared triangle sample");
   values[j]=y;
  }
 }
 let border=0,max=0,sum=0;
 for(const e of edges.values()){
  if(e.count===2){if(e.orientation!==0)throw Error("inconsistent edge orientation");continue;}
  if(e.count!==1)throw Error("nonmanifold edge");
  const a=t.grid[e.u],b=t.grid[e.v];
  if(!((a[0]===b[0]&&(a[0]===x0||a[0]===x1))||(a[1]===b[1]&&(a[1]===z0||a[1]===z1)))||Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])!==1)throw Error("cracked interior or coarse perimeter");
  border++;
 }
 if(border!==2*(w+h-2))throw Error("perimeter count");
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
  const y=values[(z-z0)*w+x-x0];if(!Number.isFinite(y))throw Error("uncovered source sample");
  const e=Math.abs(y-g.at(x,z));if((x===x0||x===x1||z===z0||z===z1)&&e>1e-8)throw Error("perimeter height error");max=Math.max(max,e);sum+=e*e;
 }
 return {triangles:t.triangles,maxErrorM:max,rmsErrorM:Math.sqrt(sum/values.length),samples:values.length,borderEdges:border};
}
export function planGoldenTiles(g,{size=10,maxErrorM=.25,checkpointRadius=30,riverBuffer=10,shoreBuffer=10}={}){
 if((g.n-1)%size||!Number.isFinite(maxErrorM)||maxErrorM<=0)throw Error("invalid plan");
 const rectDist=(x,z,r)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.z0-z,0,z-r.z1));
 const segDist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
 const out=[];
 for(let z=0;z<g.n-1;z+=size)for(let x=0;x<g.n-1;x+=size){
  const r={x0:g.w.minX+x*g.c,z0:g.w.minZ+z*g.c,x1:g.w.minX+(x+size)*g.c,z1:g.w.minZ+(z+size)*g.c},cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,rad=size*g.c/Math.SQRT2;
  const reason=[];
  if(g.meta.checkpoints.some(q=>rectDist(q.x,q.z,r)<=checkpointRadius))reason.push("checkpoint");
  if(g.meta.rivers.some(q=>q.pts.slice(1).some((b,i)=>segDist(cx,cz,q.pts[i],b)<=rad+riverBuffer)))reason.push("river");
  const lake=g.meta.lake,d=Math.hypot(cx-lake.x,cz-lake.z);if(Math.abs(d-lake.r)<=rad+shoreBuffer)reason.push("shore");
  if(g.meta.village.buildings.some(q=>rectDist(q.x,q.z,r)<=q.r+2)||rectDist(g.meta.stable.x,g.meta.stable.z,r)<=Math.hypot(g.meta.stable.w,g.meta.stable.d)/2+2)reason.push("building");
  let choice;
  for(const s of reason.length?[1]:[10,5,2,1].filter(v=>size%v===0)){const tile=buildSeamTile(g,x,z,size,s),audit=auditSeamTile(g,tile);if(audit.maxErrorM<=maxErrorM+1e-9){choice={tile,audit};break;}}
  if(!choice)throw Error("no accepted tile");
  out.push({x,z,reason,step:choice.tile.step,...choice.audit});
 }
 return out;
}
