// Experimental visual-only seam reconciliation. Source water/physics is untouched.
// Split partial edges, then raise towards a shared local envelope; blend flow as a vector.
export function reconcileWaterSeams(result,report,{radius=1.5,eps=1e-7}={}){
 if(!(radius>0&&eps>0))throw Error('invalid blend settings');
 const cuts=new Map(),segments=report.issues.filter(q=>q.heightGapM>report.settings.heightTol||q.flowDelta>report.settings.flowTol);
 const key=(kind,i,k)=>kind+','+i+','+k;
 for(const q of report.issues)for(const [kind,i,k] of [[q.kindA,q.triangleA,q.edgeA],[q.kindB,q.triangleB,q.edgeB]]){
  const id=key(kind,i,k);if(!cuts.has(id))cuts.set(id,[]);cuts.get(id).push(q.a,q.b);
 }
 const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const make=()=>({p:[],norm:[],uv:[],col:[],indices:[],depth:[],flow:[],triangles:0});
 const stats={splitTriangles:0,newTriangles:0,maxRaiseM:0,changedVertices:0,maxFlowChange:0};
 const cache=new Map();
 function deform(v){
  const id=v.join(',');if(cache.has(id))return cache.get(id);
  const p=[...v];let nearest=Infinity,targetY=-Infinity,fx=0,fz=0,count=0;
  for(const s of segments){
   const a=s.a,b=s.b,dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((v[0]-a[0])*dx+(v[1]-a[1])*dz)/l2)),d=Math.hypot(v[0]-a[0]-t*dx,v[1]-a[1]-t*dz);
   if(d>radius||d>nearest+eps)continue;
   const h=mix(a,b,t),j=mix(s.otherA,s.otherB,t),y=Math.max(h[2],j[2]);
   if(d<nearest-eps){nearest=d;targetY=y;fx=(h[3]+j[3])/2;fz=(h[4]+j[4])/2;count=1;}
   else{targetY=Math.max(targetY,y);fx+=(h[3]+j[3])/2;fz+=(h[4]+j[4])/2;count++;}
  }
  if(count){const t=Math.max(0,1-nearest/radius),w=t*t*(3-2*t),dy=Math.max(0,targetY-v[2])*w;p[2]+=dy;p[11]+=dy;p[12]+=(fx/count-v[12])*w;p[13]+=(fz/count-v[13])*w;stats.maxRaiseM=Math.max(stats.maxRaiseM,dy);stats.maxFlowChange=Math.max(stats.maxFlowChange,Math.hypot(p[12]-v[12],p[13]-v[13]));if(dy>eps||Math.hypot(p[12]-v[12],p[13]-v[13])>eps)stats.changedVertices++;}
  cache.set(id,p);return p;
 }
 function emit(m,tri){
  if(cross(...tri)>=-2e-9)throw Error('small or reversed seam triangle');
  for(const v0 of tri){const v=deform(v0);m.indices.push(m.p.length/3);m.p.push(v[0],v[2],v[1]);m.norm.push(...v.slice(3,6));m.uv.push(...v.slice(6,8));m.col.push(...v.slice(8,11));m.depth.push(v[11]);m.flow.push(...v.slice(12,14));}m.triangles++;
 }
 const out={lake:make(),rivers:make()};
 for(const kind of ['lake','rivers']){
  const src=result[kind],dst=out[kind];
  for(let i=0;i<src.p.length/3;i+=3){
   const t=[i,i+1,i+2].map(j=>[src.p[3*j],src.p[3*j+2],src.p[3*j+1],...src.norm.slice(3*j,3*j+3),...src.uv.slice(2*j,2*j+2),...src.col.slice(3*j,3*j+3),src.depth[j],...src.flow.slice(2*j,2*j+2)]);
   const ring=[];
   for(let k=0;k<3;k++){
    const a=t[k],b=t[(k+1)%3],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz,ts=[];ring.push(a);
    for(const q of cuts.get(key(kind,i/3,k))||[]){const u=((q[0]-a[0])*dx+(q[1]-a[1])*dz)/l2;if(u*Math.sqrt(l2)>eps&&(1-u)*Math.sqrt(l2)>eps)ts.push(u);}
    ts.sort((a,b)=>a-b);let last=0;for(const u of ts)if((u-last)*Math.sqrt(l2)>eps){ring.push(mix(a,b,u));last=u;}
   }
   if(ring.length===3){emit(dst,t);continue;}
   stats.splitTriangles++;const center=t[0].map((v,k)=>(v+t[1][k]+t[2][k])/3);
   for(let k=0;k<ring.length;k++)emit(dst,[center,ring[k],ring[(k+1)%ring.length]]);
  }
 }
 stats.newTriangles=out.lake.triangles+out.rivers.triangles-result.lake.triangles-result.rivers.triangles;
 return {...out,stats};
}
