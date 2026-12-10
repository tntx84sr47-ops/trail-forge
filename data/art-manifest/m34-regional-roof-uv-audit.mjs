/** Pinned source-derived geometry fixtures, not a live Three scene or Godot render.
 * Matches regional-architecture-art.ts blob 75573b8a8723cccb1e2f1416b9c45566fa60fb99.
 */
import {architectureFaceBasis,projectArchitectureFace} from './m34-architecture-uv.mjs';
export const SLATE_ROOFS=Object.freeze([
 {id:'lake',rise:1.45,overhang:.55,top:3.35,hip:false},
 {id:'ridge',rise:1.02,overhang:.25,top:2.65,hip:false},
 {id:'lighthouse',rise:1.10,overhang:.64,top:3.30,hip:true}
]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
export function roofFaces(s){
 const rx=2.3+s.overhang,rz=2.6+s.overhang,t=s.top,h=t+s.rise,z=s.hip?rz*.43:rz;
 const a=[[-rx,t,-rz],[-rx,t,rz],[0,h,z],[0,h,-z]],b=[[rx,t,rz],[rx,t,-rz],[0,h,-z],[0,h,z]];
 return s.hip?[a,b,[[-rx,t,rz],[rx,t,rz],[0,h,z]],[[rx,t,-rz],[-rx,t,-rz],[0,h,-z]]]:[a,b];
}
export function auditRegionalRoofUV(){
 const reports=[];
 for(const s of SLATE_ROOFS){for(const [face,vertices] of roofFaces(s).entries()){
  const N=norm(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
  // The gable fixtures represent roof top planes before adding .07 m thickness offset.
  const basis=architectureFaceBasis('roof',N,{origin:[0,s.top+s.rise,0]}),uv=projectArchitectureFace(vertices,basis);
  let maxError=0;
  for(let i=0;i<vertices.length;i++)for(let j=i+1;j<vertices.length;j++){
   const m=Math.hypot(...sub(vertices[i],vertices[j])),p=Math.hypot(...sub(uv[i],uv[j]))*basis.meters;maxError=Math.max(maxError,Math.abs(m-p));
  }
  const area3=Math.hypot(...cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])))/2;
  const a=sub(uv[1],uv[0]),b=sub(uv[2],uv[0]),areaUV=(a[0]*b[1]-a[1]*b[0])/2;
  reports.push({region:s.id,face,vertices,uv,normal:N,V:basis.V,metricErrorM:maxError,areaErrorM2:Math.abs(area3-areaUV*basis.meters**2),downhill:basis.V[1]<0,positiveWinding:areaUV>0});
 }}
 return reports;
}
