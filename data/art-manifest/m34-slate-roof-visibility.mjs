/** Deterministic CPU visibility reference, not a GPU or frame-time measurement. */
import {buildSlateRoof} from './m34-slate-roof.mjs';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>a.map(v=>v/Math.hypot(...a));
export function rasterSlate(model,view,size=192,zoom=1,{center:customCenter,span=1.9}={}){
 const V=unit(view),R=unit(cross([0,1,0],V)),U=cross(V,R),center=customCenter??[.6,-.6*Math.sin(model.pitch),-.6*Math.cos(model.pitch)],scale=size/span*zoom;
 const depth=new Float64Array(size*size).fill(-Infinity),hits=Array(size*size).fill(null);
 const project=p=>{const q=sub(p,center);return [size/2+dot(q,R)*scale,size/2-dot(q,U)*scale,dot(q,V)];};
 for(const g of model.groups)for(let i=0;i<g.position.length/9;i++){
  const p=[0,1,2].map(k=>g.position.slice(i*9+k*3,i*9+k*3+3)),uv=[0,1,2].map(k=>g.uv.slice(i*6+k*2,i*6+k*2+2)),N=g.normal.slice(i*9,i*9+3);
  if(dot(N,V)<=0)continue;
  const [a,b,c]=p.map(project),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(den)<1e-12)continue;
  const e1=sub(p[1],p[0]),e2=sub(p[2],p[0]),t1=sub(uv[1],uv[0]),t2=sub(uv[2],uv[0]),det=t1[0]*t2[1]-t1[1]*t2[0];
  const T=unit(e1.map((v,k)=>(v*t2[1]-e2[k]*t1[1])/det)),B=unit(e1.map((v,k)=>(e2[k]*t1[0]-v*t2[0])/det));
  for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(size-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(size-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
   const w0=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,w1=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,w2=1-w0-w1;
   if(Math.min(w0,w1,w2)<-1e-9)continue;
   const z=w0*a[2]+w1*b[2]+w2*c[2],k=y*size+x;if(z<=depth[k]+1e-12)continue;depth[k]=z;
   hits[k]={material:g.material,tile:g.triangleTiles[i],face:g.triangleFaces[i],N,T,B,uv:uv[0].map((v,j)=>w0*v+w1*uv[1][j]+w2*uv[2][j])};
  }
 }
 return {hits,depth,view:V,size};
}
export const ROOF_VIEWS=Object.freeze([[.65,.95,-.9],[-.65,.95,-.9],[.9,.4,-.65],[-.9,.4,-.65],[.4,1,.7],[-.4,1,.7]]);
export function compareSlateVisibility({irregular=true,seed=42}={}){
 const models=['near','edge','mid'].map(detail=>buildSlateRoof({detail,irregular,seed})),rows=[];
 for(const size of [128,256])for(const [viewIndex,view] of ROOF_VIEWS.entries()){
  const [a,...rest]=models.map(m=>rasterSlate(m,view,size));
  for(const [j,b] of rest.entries()){
   let union=0,same=0,side=0,sideRetained=0;
   for(let k=0;k<a.hits.length;k++){
    const p=a.hits[k],q=b.hits[k];if(!p&&!q)continue;union++;
    const match=!!p&&!!q&&p.tile===q.tile&&p.face===q.face&&Math.abs(a.depth[k]-b.depth[k])<1e-9;
    same+=match?1:0;if(p?.face==='side'){side++;sideRetained+=match?1:0;}
   }
   rows.push({size,view:viewIndex,detail:j===0?'edge':'mid',sameFraction:same/union,side,sideRetained});
  }
 }
 return rows;
}
