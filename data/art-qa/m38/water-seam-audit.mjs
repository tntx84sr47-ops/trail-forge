// Offline audit of opposite-oriented, collinear projected triangle edges.
// Distinguishes a footprint join from a continuous height/flow join.
export function waterSeamAudit(result,{cell=2,eps=1e-7,heightTol=1e-6,flowTol=.05}={}){
 if(![cell,eps,heightTol,flowTol].every(Number.isFinite)||cell<=0||eps<=0||heightTol<0||flowTol<0)throw Error('invalid seam settings');
 const grid=new Map(),issues=[],stats={edges:0,candidatePairs:0,sharedIntervals:0,sharedLengthM:0,partialIntervals:0,heightMismatchIntervals:0,heightMismatchLengthM:0,maxHeightGapM:0,flowMismatchIntervals:0,maxFlowDelta:0};
 const keys=(a,b)=>{const out=[];for(let z=Math.floor((Math.min(a[1],b[1])-eps)/cell);z<=Math.floor((Math.max(a[1],b[1])+eps)/cell);z++)for(let x=Math.floor((Math.min(a[0],b[0])-eps)/cell);x<=Math.floor((Math.max(a[0],b[0])+eps)/cell);x++)out.push(x+','+z);return out;};
 const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
 for(const kind of ['lake','rivers']){
  const m=result[kind],n=m.p.length/3;if(n%3||m.flow.length!==n*2)throw Error('mesh layout');
  for(let i=0;i<n;i+=3)for(let k=0;k<3;k++){
   const v=j=>[m.p[3*j],m.p[3*j+2],m.p[3*j+1],...m.flow.slice(2*j,2*j+2)];
   const a=v(i+k),b=v(i+(k+1)%3),dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(![...a,...b].every(Number.isFinite)||len<=eps)continue;
   stats.edges++;const ux=dx/len,uz=dz/len,ks=keys(a,b),seen=new Set();
   for(const key of ks)for(const e of grid.get(key)||[])seen.add(e);
   for(const e of seen){
    stats.candidatePairs++;
    const c=e.a,d=e.b;if(ux*(d[0]-c[0])+uz*(d[1]-c[1])>=0)continue;
    const dist=q=>Math.abs(ux*(q[1]-a[1])-uz*(q[0]-a[0]));
    if(dist(c)>eps||dist(d)>eps)continue;
    const project=q=>ux*(q[0]-a[0])+uz*(q[1]-a[1]),pc=project(c),pd=project(d),lo=Math.max(0,pd),hi=Math.min(len,pc);
    if(hi-lo<=eps)continue;
    const l=hi-lo,pa=lerp(a,b,lo/len),pb=lerp(a,b,hi/len),qa=lerp(c,d,(lo-pc)/(pd-pc)),qb=lerp(c,d,(hi-pc)/(pd-pc));
    const gap=Math.max(Math.abs(pa[2]-qa[2]),Math.abs(pb[2]-qb[2])),flow=Math.max(Math.hypot(pa[3]-qa[3],pa[4]-qa[4]),Math.hypot(pb[3]-qb[3],pb[4]-qb[4]));
    const partial=lo>eps||hi<len-eps||lo>pd+eps||hi<pc-eps;
    stats.sharedIntervals++;stats.sharedLengthM+=l;if(partial)stats.partialIntervals++;
    stats.maxHeightGapM=Math.max(stats.maxHeightGapM,gap);stats.maxFlowDelta=Math.max(stats.maxFlowDelta,flow);
    if(gap>heightTol){stats.heightMismatchIntervals++;stats.heightMismatchLengthM+=l;}
    if(flow>flowTol)stats.flowMismatchIntervals++;
    if(gap>heightTol||flow>flowTol||partial)issues.push({kindA:kind,kindB:e.kind,triangleA:i/3,triangleB:e.triangle,edgeA:k,edgeB:e.edge,a:pa,b:pb,otherA:qa,otherB:qb,lengthM:l,heightGapM:gap,flowDelta:flow,partial});
   }
   const e={a,b,kind,triangle:i/3,edge:k};for(const key of ks){if(!grid.has(key))grid.set(key,[]);grid.get(key).push(e);}
  }
 }
 return {settings:{cell,eps,heightTol,flowTol},stats,issues};
}
