/** Recover a single open boundary from source-welded authored topology.
 * Return representative render vertex indices in positive XZ winding. */
export function neckBoundary(positions,indices,sourceMap){
 const edges=new Map(),rep=new Map(),adj=new Map();
 for(let i=0;i<sourceMap.length;i++)if(!rep.has(sourceMap[i]))rep.set(sourceMap[i],i);
 for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
  const a=sourceMap[indices[i+j]],b=sourceMap[indices[i+(j+1)%3]];
  if(a===b)continue;const key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)||0)+1);
 }
 for(const [key,count] of edges)if(count===1){const [a,b]=key.split(':').map(Number);if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);}
 if(adj.size<12||adj.size>100||[...adj.values()].some(x=>x.length!==2))return null;
 const start=Math.min(...adj.keys()),loop=[];let cur=start,prev=-1;
 do{if(loop.includes(cur))return null;loop.push(cur);const next=adj.get(cur).find(x=>x!==prev);prev=cur;cur=next;}while(cur!==start);
 if(loop.length!==adj.size)return null;
 let ids=loop.map(id=>rep.get(id));const p=ids.map(i=>positions.slice(i*3,i*3+3));
 if(p.some(v=>!v.every(Number.isFinite)))return null;
 const area=p.reduce((s,v,i)=>{const w=p[(i+1)%p.length];return s+v[0]*w[2]-w[0]*v[2]},0);
 if(Math.abs(area)<1e-6)return null;if(area<0)ids.reverse();
 return ids;
}
export function neckBridge(reference,top,steps=8,anatomy=false){
 if(reference.length!==top.length||top.length<12||top.some(p=>p.length!==3||!p.every(Number.isFinite)||p[1]<=.625))return null;
 const n=top.length,center=[0,2].map(k=>reference.reduce((s,v)=>s+v[k],0)/n);
 const angles=reference.map(v=>Math.atan2(v[2]-center[1],v[0]-center[0]));
 const positions=[],uv=[],indices=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,blend=t*t*(3-2*t),r=.060-.007*Math.sin(Math.PI*t);
  for(let j=0;j<=n;j++){
   const k=j%n,a=angles[k],v=top[k],base=[r*Math.cos(a),.59,-.004+r*Math.sin(a)];
   positions.push(base[0]*(1-blend)+v[0]*blend,.59+(v[1]-.59)*t,base[2]*(1-blend)+v[2]*blend);uv.push(j/n,t);
   if(i<steps&&j<n){const q=i*(n+1)+j;indices.push(q,q+n+1,q+1,q+1,q+n+1,q+n+2);}
  }
 }
 const result={positions,uv,indices,count:n,steps,anatomyStrength:0};
 return anatomy?refineNeckBridge(result):result;
}

/** Blend bridge lighting normals into the actual evaluated head edge.
 * Positions, UVs and winding unchanged; the first five rings stay untouched. */
export function matchNeckNormals(normals,topNormals,count,steps){
 if(normals.length!==(count+1)*(steps+1)*3||topNormals.length!==count||steps<3)return null;
 if(topNormals.some(v=>v.length!==3||!v.every(Number.isFinite)||Math.hypot(...v)<1e-8))return null;
 const out=Array.from(normals);
 for(let i=steps-3;i<=steps;i++){
  const t=(i-(steps-3))/3,w=t*t*(3-2*t);
  for(let j=0;j<=count;j++){
   const k=(i*(count+1)+j)*3,raw=topNormals[j%count],len=Math.hypot(...raw),target=raw.map(v=>v/len);
   let v=target.map((x,c)=>out[k+c]*(1-w)+x*w),l=Math.hypot(...v);
   if(l<1e-8){v=target;l=1;}
   for(let c=0;c<3;c++)out[k+c]=v[c]/l;
  }
 }
 return out;
}

/** Bounded anatomical taper. Reject candidates that distort a source face.
 * Attachment rings and their exact positions are unchanged. */
export function refineNeckBridge(data){
 const {positions:p,indices,count:n,steps}=data,delta=new Float64Array(p.length),candidate=p.slice();
 for(let i=1;i<steps;i++){
  const t=i/steps,e=Math.sin(Math.PI*t)**2,start=i*(n+1)*3;
  let cx=0,cz=0;for(let j=0;j<n;j++){cx+=p[start+j*3]/n;cz+=p[start+j*3+2]/n;}
  for(let j=0;j<=n;j++){const k=start+j*3,x=p[k]-cx,z=p[k+2]-cz,r=Math.hypot(x,z),front=r>1e-8?Math.max(0,z/r):0;delta[k]=-.10*x*e;delta[k+2]=-(.045+.035*front)*z*e;}
 }
 const cross=(a,b,c,d,out)=>{const x=a[b+0]-a[c],y=a[b+1]-a[c+1],z=a[b+2]-a[c+2],u=a[d]-a[c],v=a[d+1]-a[c+1],w=a[d+2]-a[c+2];out[0]=y*w-z*v;out[1]=z*u-x*w;out[2]=x*v-y*u;};
 const base=new Float64Array(indices.length),v=new Float64Array(3);
 for(let i=0;i<indices.length;i+=3){cross(p,indices[i+1]*3,indices[i]*3,indices[i+2]*3,v);base.set(v,i);}
 for(const strength of [1,.5,.25,.125,.0625]){
  for(let k=0;k<p.length;k++)candidate[k]=p[k]+delta[k]*strength;
  let safe=true;
  for(let i=0;i<indices.length;i+=3){
   cross(candidate,indices[i+1]*3,indices[i]*3,indices[i+2]*3,v);
   const a=Math.hypot(base[i],base[i+1],base[i+2]),b=Math.hypot(...v),dot=base[i]*v[0]+base[i+1]*v[1]+base[i+2]*v[2];
   if(a<1e-12||b<a*.75||b>a*1.35||dot<.85*a*b){safe=false;break;}
  }
  if(safe)return {...data,positions:candidate,anatomyStrength:strength};
 }
 return {...data,anatomyStrength:0};
}
