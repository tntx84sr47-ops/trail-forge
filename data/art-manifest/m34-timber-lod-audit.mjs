/** Offline orthographic silhouette comparison of assembled timber LODs. */
import {buildPegJoinery} from './m34-timber-peg.mjs';
import {buildJoineryLOD} from './m34-timber-joinery-lod.mjs';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
export function silhouette(model,view,size){
 const V=unit(view),R=unit(cross([0,1,0],V)),U=cross(V,R),out=new Uint8Array(size*size),scale=size/1.22,center=[-.265,0,0];
 const project=p=>{const q=p.map((v,i)=>v-center[i]);return [size/2+dot(q,R)*scale,size/2-dot(q,U)*scale];};
 for(const g of model.groups)for(let i=0;i<g.position.length;i+=9){
  const f=[0,1,2].map(k=>project(g.position.slice(i+k*3,i+k*3+3))),[a,b,c]=f;
  const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-12)continue;
  for(let y=Math.max(0,Math.floor(Math.min(...f.map(v=>v[1]))));y<=Math.min(size-1,Math.ceil(Math.max(...f.map(v=>v[1]))));y++)for(let x=Math.max(0,Math.floor(Math.min(...f.map(v=>v[0]))));x<=Math.min(size-1,Math.ceil(Math.max(...f.map(v=>v[0]))));x++){
   const w0=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,w1=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;
   if(Math.min(w0,w1,1-w0-w1)>=-1e-9)out[y*size+x]=1;
  }
 }
 return out;
}
export function auditJoineryLOD(){
 const full=buildPegJoinery(),rows=[];
 for(const detail of ['near','mid']){
  const m=buildJoineryLOD({detail});
  for(const size of [96,192,384])for(let i=0;i<8;i++){
   const az=(i+.25)*Math.PI/4,view=[Math.cos(az),.35,Math.sin(az)],a=silhouette(full,view,size),b=silhouette(m,view,size);
   let inter=0,union=0,miss=0,extra=0;
   for(let k=0;k<a.length;k++){inter+=a[k]&b[k];union+=a[k]|b[k];miss+=a[k]&&!b[k]?1:0;extra+=b[k]&&!a[k]?1:0;}
   rows.push({detail,size,view:i,triangles:m.triangles,iou:inter/union,miss,extra});
  }
 }
 return rows;
}
