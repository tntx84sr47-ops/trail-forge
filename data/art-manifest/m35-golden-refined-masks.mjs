// V11b diagnostic masks based on authored widths and exported bilinear height cells.
// Not a gameplay water/road provider; unknown roads remain a blocking integration gate.
import {createGoldenDetailProvider} from "./m35-golden-detail-provider.mjs";
const segment=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
function boxDistance(x,z,b){const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw),u=Math.abs(dx*c-dz*s)-b.w/2,v=Math.abs(dx*s+dz*c)-b.d/2;return Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0);}
export function createGoldenRefinedMasks(g,bytes,map,{bankMargin=.5,waterMargin=.02,footprintMargin=.5}={}){
 if(![bankMargin,waterMargin,footprintMargin].every(v=>Number.isFinite(v)&&v>=0)||!Array.isArray(map?.rivers))throw Error("invalid mask inputs");
 const base=createGoldenDetailProvider(g,bytes,{riverBuffer:0}),widths=new Map(map.rivers.map(r=>[r.id,r.width]));
 const n=g.n-1,c=g.cell,{minX,minZ,maxX,maxZ}=g.window,halfDiagonal=c*Math.SQRT2/2,wet=new Uint8Array(n*n),segments=[];
 for(const r of g.rivers){
  const w=widths.get(r.id);if(!Number.isFinite(w)||w<=0)throw Error("missing source width "+r.id);
  for(let k=1;k<r.pts.length;k++){
   const a=r.pts[k-1],b=r.pts[k],reach=w/2+13,cap=Math.max(a[2],b[2])+waterMargin;
   segments.push({a,b,radius:w/2+bankMargin});
   const loX=Math.max(0,Math.floor((Math.min(a[0],b[0])-reach-minX)/c)),hiX=Math.min(n-1,Math.floor((Math.max(a[0],b[0])+reach-minX)/c)),loZ=Math.max(0,Math.floor((Math.min(a[1],b[1])-reach-minZ)/c)),hiZ=Math.min(n-1,Math.floor((Math.max(a[1],b[1])+reach-minZ)/c));
   for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
    if(wet[j*n+i])continue;const x=minX+i*c,z=minZ+j*c;
    if(segment(x+c/2,z+c/2,a,b)>reach+halfDiagonal)continue;
    if(Math.min(base.height(x,z),base.height(x+c,z),base.height(x,z+c),base.height(x+c,z+c))<=cap)wet[j*n+i]=1;
   }
  }
 }
 const disks=[...g.trees.map(p=>[...p,.32]),...g.rocks.map(p=>[...p,.75]),...g.village.buildings.filter(p=>p.r>0).map(p=>[p.x,p.z,p.r+footprintMargin]),[g.lake.x,g.lake.z,g.lake.r+2]];
 // Field visual is 4.2m square in village-meshes.ts. Stable dimensions from export.
 const boxes=[{x:g.stable.x,z:g.stable.z,yaw:g.stable.yaw,w:g.stable.w,d:g.stable.d},...g.village.buildings.filter(p=>p.type==="field").map(p=>({x:p.x,z:p.z,yaw:p.rot,w:4.2,d:4.2}))];
 function sample(x,z){
  const height=base.height(x,z);let clearance=Math.min(2,x-minX,maxX-x,z-minZ,maxZ-z);
  for(const [a,b,r] of disks)clearance=Math.min(clearance,Math.hypot(x-a,z-b)-r);
  for(const b of boxes)clearance=Math.min(clearance,boxDistance(x,z,b)-footprintMargin);
  for(const r of segments)clearance=Math.min(clearance,segment(x,z,r.a,r.b)-r.radius);
  // 2m capped conservative distance: all potentially wet cells within 2m are checked.
  const i0=Math.max(0,Math.floor((x-2-minX)/c)),i1=Math.min(n-1,Math.floor((x+2-minX)/c)),j0=Math.max(0,Math.floor((z-2-minZ)/c)),j1=Math.min(n-1,Math.floor((z+2-minZ)/c));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(wet[j*n+i]){
   const a=minX+i*c,b=minZ+j*c;clearance=Math.min(clearance,Math.hypot(Math.max(a-x,0,x-a-c),Math.max(b-z,0,z-b-c)));
  }
  return {height,blocked:clearance<=0,waterDepth:0,clearance};
 }
 return {sample,height:base.height,wetCells:wet.reduce((a,b)=>a+b,0),diagnosticOnly:true};
}
