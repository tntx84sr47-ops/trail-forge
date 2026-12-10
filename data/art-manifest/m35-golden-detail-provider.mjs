// V11a diagnostic adapter for WORLD Golden Scene /1 exports (not authoritative gameplay masks).
// River widths and trails are absent from this export. Corridor is deliberately a study exclusion.
const finite=v=>typeof v==="number"&&Number.isFinite(v);
function segmentDistance(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
export function createGoldenDetailProvider(g,bytes,{riverBuffer=12,treeBuffer=.32,rockBuffer=.75,buildingMargin=.5,lakeMargin=2}={}){
 if(!g||g.format!=="trail-frontier-golden-scene/1"||!Number.isSafeInteger(g.n)||g.n<2||!finite(g.cell)||g.cell<=0||!finite(g.hMin)||!finite(g.hStep)||g.hStep<=0||!(bytes instanceof Uint8Array)||bytes.length!==2*g.n*g.n||![riverBuffer,treeBuffer,rockBuffer,buildingMargin,lakeMargin].every(v=>finite(v)&&v>=0))throw Error("invalid Golden source");
 const {minX,minZ,maxX,maxZ}=g.window;
 if(![minX,minZ,maxX,maxZ].every(finite)||Math.abs(maxX-minX-(g.n-1)*g.cell)>1e-8||Math.abs(maxZ-minZ-(g.n-1)*g.cell)>1e-8)throw Error("invalid Golden grid");
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const h=(i,j)=>g.hMin+dv.getUint16((j*g.n+i)*2,true)*g.hStep;
 function height(x,z){
  if(!finite(x)||!finite(z)||x<minX||x>maxX||z<minZ||z>maxZ)throw Error("outside Golden grid");
  const u=(x-minX)/g.cell,v=(z-minZ)/g.cell,i=Math.min(g.n-2,Math.floor(u)),j=Math.min(g.n-2,Math.floor(v)),a=u-i,b=v-j;
  return (1-b)*((1-a)*h(i,j)+a*h(i+1,j))+b*((1-a)*h(i,j+1)+a*h(i+1,j+1));
 }
 const disks=[...g.trees.map(p=>[...p,treeBuffer]),...g.rocks.map(p=>[...p,rockBuffer]),...g.village.buildings.filter(p=>p.r>0).map(p=>[p.x,p.z,p.r+buildingMargin]),[g.stable.x,g.stable.z,Math.hypot(g.stable.w,g.stable.d)/2+buildingMargin],[g.lake.x,g.lake.z,g.lake.r+lakeMargin]];
 const rivers=g.rivers.flatMap(r=>r.pts.slice(1).map((p,i)=>[r.pts[i],p]));
 function sample(x,z){
  const y=height(x,z);let clearance=Math.min(x-minX,maxX-x,z-minZ,maxZ-z);
  for(const [a,b,r] of disks)clearance=Math.min(clearance,Math.hypot(x-a,z-b)-r);
  for(const [a,b] of rivers)clearance=Math.min(clearance,segmentDistance(x,z,a,b)-riverBuffer);
  // Lake disk is excluded even where terrain is dry; no invented river water depth.
  return {height:y,blocked:clearance<=0,waterDepth:0,clearance};
 }
 return {height,sample,diagnosticOnly:true};
}
