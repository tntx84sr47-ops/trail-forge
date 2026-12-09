// ART review of WORLD M1d terrain triangles, not the physics height query.
// M1d chunks = 50 cells; levels step 1, 5, 25; same diagonal as _chunk_mesh.
export const M1D_STEPS=Object.freeze([1,5,25]);
export function m1dTerrainHeight(g,x,z,step){
 if(!M1D_STEPS.includes(step)||(g.n-1)%50||!Number.isFinite(x)||!Number.isFinite(z)||x<g.w.minX-1e-7||x>g.w.maxX+1e-7||z<g.w.minZ-1e-7||z>g.w.maxZ+1e-7)throw Error('M1d height contract');
 const f=Math.max(0,Math.min(g.n-1,(x-g.w.minX)/g.c)),k=Math.max(0,Math.min(g.n-1,(z-g.w.minZ)/g.c));
 const i=Math.min(g.n-1-step,Math.floor(f/step)*step),j=Math.min(g.n-1-step,Math.floor(k/step)*step),u=(f-i)/step,v=(k-j)/step;
 const a=Math.fround(g.at(i,j)),b=Math.fround(g.at(i+step,j)),c=Math.fround(g.at(i,j+step)),d=Math.fround(g.at(i+step,j+step));
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function auditM1dWaterLOD(g,result){
 const rows={},chunks=new Map();
 for(const kind of ['lake','rivers']){
  const m=result[kind],seen=new Map(),centroids=[];
  for(let i=0;i<m.p.length;i+=9){
   const p=[0,3,6].map(j=>m.p.slice(i+j,i+j+3).map(Math.fround));
   for(const v of p)seen.set(v.join(','),v);
   centroids.push(p[0].map((v,j)=>(v+p[1][j]+p[2][j])/3));
  }
  const samples=[...seen.values(),...centroids];rows[kind]={vertices:seen.size,centroids:centroids.length,levels:{}};
  for(const step of M1D_STEPS){
   let hidden=0,near=0,minClearance=Infinity,maxTerrainRise=0,maxTerrainDrop=0;
   for(const [x,y,z] of samples){
    const full=m1dTerrainHeight(g,x,z,1),h=m1dTerrainHeight(g,x,z,step),clearance=y-h,delta=h-full;
    minClearance=Math.min(minClearance,clearance);maxTerrainRise=Math.max(maxTerrainRise,delta);maxTerrainDrop=Math.max(maxTerrainDrop,-delta);
    if(clearance<0)hidden++;if(clearance>=0&&clearance<.03)near++;
    if(step!==1&&clearance<.03){
     const cx=Math.min((g.n-1)/50-1,Math.max(0,Math.floor((x-g.w.minX)/(50*g.c)))),cz=Math.min((g.n-1)/50-1,Math.max(0,Math.floor((z-g.w.minZ)/(50*g.c)))),id=cx+','+cz;
     const c=chunks.get(id)||{cx,cz,step5:0,step25:0};c['step'+step]++;chunks.set(id,c);
    }
   }
   rows[kind].levels[step]={samples:samples.length,hidden,near,minClearanceM:minClearance,maxTerrainRiseM:maxTerrainRise,maxTerrainDropM:maxTerrainDrop};
  }
 }
 const riskChunks=[...chunks.values()].sort((a,b)=>a.cz-b.cz||a.cx-b.cx);
 return {rows,riskChunks,scope:'Vertices and triangle centroids only; evaluates each LOD independently, not actual camera LOD selection or continuous intersection.'};
}
