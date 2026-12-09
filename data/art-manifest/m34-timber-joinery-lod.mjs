/** Assembled-only visual LOD. Hidden mortise/bore deliberately omitted.
 * Chamfered external timber, exposed tenon stub and two peg caps. Not collision geometry.
 */
import {JOINERY} from './m34-timber-joinery.mjs';
import {PEG} from './m34-timber-peg.mjs';
import {SURFACES} from './m34-portable-pbr.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
export function buildJoineryLOD({detail='near'}={}){
 if(!['near','mid'].includes(detail))throw Error('unsupported assembled LOD');
 const d=JOINERY,p=PEG,groups=new Map(),parts={post:0,beam:0,tenon:0,peg:0},bevel=detail==='near'?.003:0,segments=detail==='near'?8:6;
 const long=SURFACES.oak_longgrain.meters,endgrain=SURFACES.oak_endgrain.meters;
 function triangle(part,ps,N,material,uv){
  if(dot(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])),N)<0){ps=[ps[0],ps[2],ps[1]];uv=[uv[0],uv[2],uv[1]];}
  if(!groups.has(material))groups.set(material,{material,position:[],normal:[],uv:[],triangleParts:[]});
  const g=groups.get(material);for(let k=0;k<3;k++){g.position.push(...ps[k]);g.normal.push(...N);g.uv.push(...uv[k]);}g.triangleParts.push(part);parts[part]++;
 }
 function prism(part,axis,lo,hi,a,b,c,capLow=true,capHigh=true){
  const A=[0,1,2].filter(k=>k!==axis);
  const poly=c>0?[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
  const pt=(z,q)=>{const v=[0,0,0];v[axis]=z;v[A[0]]=q[0];v[A[1]]=q[1];return v;};
  let along=0;
  for(let i=0;i<poly.length;i++){
   const q=poly[i],w=poly[(i+1)%poly.length],a0=pt(lo,q),b0=pt(lo,w),a1=pt(hi,q),b1=pt(hi,w);
   const N=[0,0,0];N[A[0]]=w[1]-q[1];N[A[1]]=q[0]-w[0];const n=unit(N),L=Math.hypot(w[0]-q[0],w[1]-q[1]);
   const t0=[along/long,lo/long],t1=[(along+L)/long,lo/long],t2=[(along+L)/long,hi/long],t3=[along/long,hi/long];along+=L;
   triangle(part,[a0,b0,b1],n,'oak_longgrain',[t0,t1,t2]);triangle(part,[a0,b1,a1],n,'oak_longgrain',[t0,t2,t3]);
  }
  for(const [z,sign,on] of [[lo,-1,capLow],[hi,1,capHigh]])if(on){
   const N=[0,0,0];N[axis]=sign;const uv=q=>[.43+q[0]/endgrain,.56+q[1]/endgrain];
   for(let i=1;i<poly.length-1;i++){const q=[poly[0],poly[i],poly[i+1]];triangle(part,q.map(v=>pt(z,v)),N,'oak_endgrain',q.map(uv));}
  }
 }
 const px=d.postWidth/2,pz=d.postDepth/2,shoulder=-px-d.shoulderGap;
 prism('post',1,-d.postHeight/2,d.postHeight/2,px,pz,bevel);
 prism('beam',0,shoulder-d.beamLength,shoulder,d.beamHeight/2,d.beamDepth/2,bevel);
 // Only exposed tip; no hidden tenon or bore. Open back lies on the post surface.
 prism('tenon',0,px,px+d.projection,d.tenonHeight/2,d.tenonDepth/2,0,false,true);
 for(const sign of [-1,1]){
  const z0=sign*pz,z1=sign*(p.length/2-(detail==='near'?p.chamfer:0)),z2=sign*p.length/2,tip=detail==='near'?p.radius-p.chamfer:p.radius;
  const ring=(radius,z,i)=>[radius*Math.cos(i*2*Math.PI/segments),radius*Math.sin(i*2*Math.PI/segments),z];
  const layers=detail==='near'?[[p.radius,z0],[p.radius,z1],[tip,z2]]:[[p.radius,z0],[tip,z2]];
  for(let j=0;j<layers.length-1;j++)for(let i=0;i<segments;i++){
   const [r0,z0]=layers[j],[r1,z1]=layers[j+1],a=ring(r0,z0,i),b=ring(r0,z0,i+1),c=ring(r1,z1,i+1),e=ring(r1,z1,i),mid=(i+.5)*2*Math.PI/segments;
   let N=unit(cross(sub(b,a),sub(e,a)));if(dot(N,[Math.cos(mid),Math.sin(mid),0])<0)N=N.map(v=>-v);
   const u0=i*2*Math.PI*p.radius/segments/long,u1=(i+1)*2*Math.PI*p.radius/segments/long;
   triangle('peg',[a,b,c],N,'oak_longgrain',[[u0,z0/long],[u1,z0/long],[u1,z1/long]]);
   triangle('peg',[a,c,e],N,'oak_longgrain',[[u0,z0/long],[u1,z1/long],[u0,z1/long]]);
  }
  for(let i=0;i<segments;i++){const a=[0,0,z2],b=ring(tip,z2,i),c=ring(tip,z2,i+1),uv=q=>[.43+q[0]/endgrain,.56+q[1]/endgrain];triangle('peg',[a,b,c],[0,0,sign],'oak_endgrain',[a,b,c].map(uv));}
 }
 return {detail,groups:[...groups.values()],parts,triangles:Object.values(parts).reduce((a,b)=>a+b,0),bevel,segments,notes:'Assembled visual proxy only, closed post with no bore; exposed caps and tenon open at contact plane. No collision or exploded use.'};
}
