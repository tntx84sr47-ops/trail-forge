/** Review-only bored timber joint and chamfered wooden peg.
 * Retains original flat timber faces outside the actual bore; no structural simulation.
 */
import {buildJoinery,JOINERY} from './m34-timber-joinery.mjs';
import {architectureFaceBasis,projectArchitectureFace} from './m34-architecture-uv.mjs';
import {SURFACES} from './m34-portable-pbr.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>a.map(v=>v/Math.hypot(...a)),tau=2*Math.PI;
export const PEG=Object.freeze({radius:.009,boreRadius:.010,length:.224,chamfer:.002,segments:16});
export function buildPegJoinery({exploded=false}={}){
 const original=buildJoinery(),d=JOINERY,p=PEG,px=d.postWidth/2,py=d.postHeight/2,pz=d.postDepth/2,hy=d.tenonHeight/2+d.clearance,hz=d.tenonDepth/2+d.clearance,ty=d.tenonHeight/2,tz=d.tenonDepth/2,end=-px-d.shoulderGap,tip=px+d.projection;
 const groups=new Map(),parts={post:0,beam:0,peg:0};const shift=exploded?-.32:0,pegShift=exploded?.30:0;
 function group(material){if(!groups.has(material))groups.set(material,{material,position:[],normal:[],uv:[],triangleParts:[]});return groups.get(material);}
 const source=Object.fromEntries(original.groups.map(g=>[g.material,g])),removed=[];
 function tri(part,points,N,material,uv){
  const g=group(material);
  if(dot(cross(sub(points[1],points[0]),sub(points[2],points[0])),N)<0){points=[points[0],points[2],points[1]];uv=[uv[0],uv[2],uv[1]];}
  for(let j=0;j<3;j++){g.position.push(...points[j].map((v,k)=>v+(k===0?(part==='beam'?shift:part==='peg'?pegShift:0):0)));g.normal.push(...N);g.uv.push(...uv[j]);}
  g.triangleParts.push(part);parts[part]++;
 }
 for(const f of original.faces){const g=source[f.material],z=g.position[f.start*3+2];
  if(f.axis===2&&(f.part==='post'||Math.abs(Math.abs(z)-tz)<1e-8)){removed.push({part:f.part,z});continue;}
  for(let i=f.start;i<f.start+6;i+=3){const points=[0,1,2].map(j=>g.position.slice((i+j)*3,(i+j)*3+3)),uv=[0,1,2].map(j=>g.uv.slice((i+j)*2,(i+j)*2+2));tri(f.part,points,g.normal.slice(i*3,i*3+3),f.material,uv);}
 }
 // One common angular sequence includes all rectangle corner directions. Each
 // annulus terminates exactly on a rectangular perimeter, not a floating disc.
 const bounds=[[-px,px,-py,py],[-px,px,-hy,hy],[end,tip,-ty,ty]];
 const angles=Array.from({length:p.segments},(_,i)=>tau*i/p.segments);
 for(const [a,b,c,e] of bounds)for(const x of [a,b])for(const y of [c,e])angles.push((Math.atan2(y,x)+tau)%tau);
 angles.sort((a,b)=>a-b);const A=angles.filter((a,i)=>i===0||a-angles[i-1]>1e-9),n=A.length;
 const ring=(radius,z,i)=>[radius*Math.cos(A[i%n]),radius*Math.sin(A[i%n]),z];
 function outer(rect,z,i){const [a,b,c,e]=rect,x=Math.cos(A[i%n]),y=Math.sin(A[i%n]),m=Math.min(Math.abs(x)<1e-12?Infinity:(x>0?b:a)/x,Math.abs(y)<1e-12?Infinity:(y>0?e:c)/y);return [m*x,m*y,z];}
 const holes=[];
 function annulus(part,z,rect,sign,grain){
  const N=[0,0,sign],basis=architectureFaceBasis('beam',N,{grain});
  for(let i=0;i<n;i++){const a=outer(rect,z,i),b=outer(rect,z,i+1),c=ring(p.boreRadius,z,i+1),d=ring(p.boreRadius,z,i);for(const t of [[a,b,c],[a,c,d]])tri(part,t,N,basis.material,projectArchitectureFace(t,basis));}
  holes.push({part,z,radius:p.boreRadius,vertices:n});
 }
 for(const s of [-1,1]){annulus('post',s*pz,bounds[0],s,[0,1,0]);annulus('post',s*hz,bounds[1],-s,[0,1,0]);annulus('beam',s*tz,bounds[2],s,[1,0,0]);}
 function tube(part,r0,z0,r1,z1,inward=false){
  for(let i=0;i<n;i++){
   const a=ring(r0,z0,i),b=ring(r0,z0,i+1),c=ring(r1,z1,i+1),d=ring(r1,z1,i),N=norm(cross(sub(b,a),sub(d,a))).map(v=>v*(inward?-1:1));
   const m=SURFACES.oak_longgrain.meters,r=(r0+r1)*.5,u0=A[i]*r/m,u1=(i+1===n?tau:A[i+1])*r/m;
   tri(part,[a,b,c],N,'oak_longgrain',[[u0,z0/m],[u1,z0/m],[u1,z1/m]]);
   tri(part,[a,c,d],N,'oak_longgrain',[[u0,z0/m],[u1,z1/m],[u0,z1/m]]);
  }
 }
 tube('post',p.boreRadius,-pz,p.boreRadius,-hz,true);tube('post',p.boreRadius,hz,p.boreRadius,pz,true);tube('beam',p.boreRadius,-tz,p.boreRadius,tz,true);
 const z=p.length/2,r=p.radius-p.chamfer;
 tube('peg',r,-z,p.radius,-z+p.chamfer);tube('peg',p.radius,-z+p.chamfer,p.radius,z-p.chamfer);tube('peg',p.radius,z-p.chamfer,r,z);
 for(const s of [-1,1]){const N=[0,0,s],basis=architectureFaceBasis('beam',N,{grain:[0,0,1],origin:[0,0,s*z]});for(let i=0;i<n;i++){const t=[[0,0,s*z],ring(r,s*z,i),ring(r,s*z,i+1)];tri('peg',t,N,basis.material,projectArchitectureFace(t,basis));}}
 return {mode:exploded?'exploded':'assembled',groups:[...groups.values()],triangles:Object.values(parts).reduce((a,b)=>a+b,0),parts,holes,removed,angles:A,clearance:p.boreRadius-p.radius,chamfer:p.chamfer,notes:'Original beam/post sharp edges retained; peg ends chamfered. Bore perimeter has unwelded T-junctions on adjacent original faces; native validation required.'};
}
