/** Source-derived lighthouse hip roof, visual review only.
 * Convex clipping in metric slope coordinates. Vertical offsets preserve XZ footprint.
 */
import {SURFACES} from './m34-portable-pbr.mjs';
import {ROOF_PATCH} from './m34-slate-roof.mjs';
import {SLATE_ROOFS,roofFaces} from './m34-regional-roof-uv-audit.mjs';
import {architectureFaceBasis} from './m34-architecture-uv.mjs';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
export const polygonArea=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)/2;
const eps=1e-10;
function clean(p){
 const q=[];for(const a of p)if(!q.length||Math.hypot(...sub(a,q.at(-1)))>eps)q.push(a);
 if(q.length>1&&Math.hypot(...sub(q[0],q.at(-1)))<=eps)q.pop();
 let changed=true;while(changed&&q.length>=3){changed=false;for(let i=0;i<q.length;i++){if(Math.abs(side(q[(i+q.length-1)%q.length],q[i],q[(i+1)%q.length]))<eps){q.splice(i,1);changed=true;break;}}}
 return q.length>=3&&polygonArea(q)>eps?q:[];
}
export function clipHalf(poly,a,b,offset=0){
 const out=[];for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],dp=side(a,b,p)-offset,dq=side(a,b,q)-offset;
  if(dp>=-eps)out.push(p);
  if((dp>=-eps)!==(dq>=-eps)){const t=dp/(dp-dq);out.push(p.map((v,k)=>v+t*(q[k]-v)));}
 }
 return clean(out);
}
export function hipFaceLayout(){
 const spec=SLATE_ROOFS.find(s=>s.id==='lighthouse'),origin=[0,spec.top+spec.rise,0];
 return roofFaces(spec).map((vertices,index)=>{
  const N=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0]))),planeOffset=dot(sub(vertices[0],origin),N),planeOrigin=origin.map((v,k)=>v+N[k]*planeOffset),basis=architectureFaceBasis('roof',N,{origin:planeOrigin});
  const poly=vertices.map(p=>{const q=sub(p,planeOrigin);return [dot(q,basis.U),dot(q,basis.V)];});
  return {index,vertices,poly,basis};
 });
}
export const HIP_CAP=Object.freeze({wing:.14,raise:.042});
export function buildHipRoof({detail='edge',seed=42,trim=true}={}){
 if(!['near','edge'].includes(detail)||!Number.isSafeInteger(seed)||typeof trim!=='boolean')throw Error('invalid hip roof');
 const d=ROOF_PATCH,m=SURFACES.slate.meters,group={material:'slate',position:[],normal:[],uv:[],triangleTiles:[],triangleFaces:[]},faces=hipFaceLayout(),tiles=[],caps=[];
 const hash=s=>Array.from(s).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0;
 function emit(id,role,p,uv,reverse=false){
  for(let i=1;i<p.length-1;i++){const ix=reverse?[0,i+1,i]:[0,i,i+1],N=unit(cross(sub(p[ix[1]],p[0]),sub(p[ix[2]],p[0])));for(const j of ix){group.position.push(...p[j]);group.normal.push(...N);group.uv.push(...uv[j]);}group.triangleTiles.push(id);group.triangleFaces.push(role);}
 }
 for(const f of faces){
  const {poly,basis,index}=f,{origin,U,V,N}=basis,world=(p,h)=>origin.map((v,k)=>v+U[k]*p[0]+V[k]*p[1]+(k===1?h/N[1]:0));
  const uMin=Math.min(...poly.map(p=>p[0])),uMax=Math.max(...poly.map(p=>p[0])),vMax=Math.max(...poly.map(p=>p[1]));
  emit(index+':deck','deck',poly.map(p=>world(p,0)),poly.map(p=>p.map(v=>v/m)));
  for(let row=0;row<Math.ceil(vMax/d.exposure);row++){
   const v0=row*d.exposure,v1=v0+d.tileLength,offset=row%2*d.tileWidth/2;
   for(let col=Math.floor((uMin-offset)/d.tileWidth)-1;col<=Math.ceil((uMax-offset)/d.tileWidth);col++){
    const joint=k=>(hash(seed+':'+index+':'+row+':'+k)/4294967296-.5)*.012;
    const u0=col*d.tileWidth+offset+joint(col)+d.gap/2,u1=(col+1)*d.tileWidth+offset+joint(col+1)-d.gap/2;
    const raw=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];let cut=raw;
    for(let i=0;i<poly.length&&cut.length;i++)cut=clipHalf(cut,poly[i],poly[(i+1)%poly.length]);
    if(!cut.length)continue;
    const id=index+':'+row+':'+col,phase=hash(id)/4294967296,h=p=>d.baseOffset+d.lift*(p[1]-v0);
    const A=cut.map(p=>world(p,h(p))),B=cut.map(p=>world(p,h(p)+d.thickness)),uv=cut.map(p=>[phase+(p[0]-u0)/m,phase+(p[1]-v0)/m]);
    emit(id,'top',B,uv);if(detail==='near')emit(id,'bottom',A,uv,true);
    for(let i=0;i<cut.length;i++){
     const j=(i+1)%cut.length,head=Math.abs(cut[i][1]-v0)<eps&&Math.abs(cut[j][1]-v0)<eps;
     if(head&&detail==='edge')continue;
     const len=Math.hypot(...sub(A[j],A[i]))/m,t=d.thickness/N[1]/m;
     emit(id,'edge',[A[i],A[j],B[j],B[i]],[[phase,0],[phase+len,0],[phase+len,t],[phase,t]]);
    }
    tiles.push({id,index,row,col,polygon:cut,rawArea:polygonArea(raw),area:polygonArea(cut)});
   }
  }
  if(trim){
   // Partition the face into non-overlapping bands at internal edges. All
   // bands are lifted by the same WORLD Y distance, including shared apex.
   let rest=poly;
   const eaveY=Math.min(...f.vertices.map(p=>p[1]));
   for(let i=0;i<poly.length&&rest.length;i++){
    const j=(i+1)%poly.length;
    if(f.vertices[i][1]<=eaveY+eps&&f.vertices[j][1]<=eaveY+eps)continue;
    const a=poly[i],b=poly[j],distance=HIP_CAP.wing*Math.hypot(...sub(b,a));
    const band=clipHalf(rest,b,a,-distance);
    rest=clipHalf(rest,a,b,distance);
    if(!band.length)continue;
    const id=index+':cap:'+i;
    emit(id,'cap',band.map(p=>world(p,HIP_CAP.raise*N[1])),band.map(p=>p.map(v=>v/m)));
    caps.push({id,index,edge:i,polygon:band,area:polygonArea(band)});
   }
  }
 }
 return {detail,seed,trim,faces,tiles,caps,groups:[group],triangles:group.position.length/9,notes:'Vertical displacement preserves horizontal footprint; Cap bands cover diagonal and ridge seams, surface-only with no thickness. Review only.'};
}
