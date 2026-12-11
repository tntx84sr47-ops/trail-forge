/** Plane-local metric UV for authored roof faces only. No topology, normals or material changes. */
export function roofMetricUV(name,pos,nor,labels,oldUv,repeat=1.7) {
 if(!Number.isFinite(repeat)||repeat<=0||pos.length!==nor.length||pos.length!==labels.length*3||oldUv.length!==labels.length*2||labels.length%3)return null;
 const out=new Float32Array(oldUv);
 for(let i=0;i<labels.length;i+=3){
  const k=labels[i];if(k!==2&&k!==3)continue;
  if(labels[i+1]!==k||labels[i+2]!==k)return null;
  const at=i*3;
  const a=[pos[at],pos[at+1],pos[at+2]],b=[pos[at+3],pos[at+4],pos[at+5]],c=[pos[at+6],pos[at+7],pos[at+8]];
  const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const len=Math.hypot(...n);if(!Number.isFinite(len)||len<1e-9)return null;n=n.map(x=>x/len);
  // Plane-local ridge axis for cottages; circumferential horizontal tangent for tower.
  let t=name==='tower'&&Math.hypot(n[0],n[2])>1e-6?[n[2],0,-n[0]]:[1,0,0];
  if(Math.abs(n[0])>.999&&name!=='tower')t=[0,0,1];
  const dot=t.reduce((s,x,j)=>s+x*n[j],0);t=t.map((x,j)=>x-dot*n[j]);
  const tl=Math.hypot(...t);if(tl<1e-8)return null;t=t.map(x=>x/tl);
  // Stable sign across opposite triangle winding; keep V upward whenever possible.
  const sign=t.find(x=>Math.abs(x)>1e-6);if(sign<0)t=t.map(x=>-x);
  let q=[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]];
  if(q[1]<-1e-6||(Math.abs(q[1])<=1e-6&&q[2]<0))q=q.map(x=>-x);
  for(let j=0;j<3;j++){
   const p=[pos[at+j*3],pos[at+j*3+1],pos[at+j*3+2]];
   out[(i+j)*2]=p.reduce((s,x,k)=>s+x*t[k],0)/repeat;
   out[(i+j)*2+1]=p.reduce((s,x,k)=>s+x*q[k],0)/repeat;
  }
 }
 return out.every(Number.isFinite)?out:null;
}
