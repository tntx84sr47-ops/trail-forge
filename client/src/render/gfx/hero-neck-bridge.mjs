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
 // For each face N(s)=N0+s*N1+s²*N2. Bound the difference
 // by the triangle inequality for all strengths in [0,s], not just one
 // sampled endpoint. The positive quadratic root is continuous in pose.
 let strength=1;
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
  const edge=(v,j)=>[v[j]-v[a],v[j+1]-v[a+1],v[j+2]-v[a+2]];
  const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const u=edge(p,b),v=edge(p,c),du=edge(delta,b),dv=edge(delta,c),n0=cross(u,v),l=Math.hypot(...n0);
  if(l<1e-12){strength=0;break;}
  const a1=cross(du,v),b1=cross(u,dv),linear=Math.hypot(...a1.map((x,k)=>x+b1[k])),quadratic=Math.hypot(...cross(du,dv)),budget=.24*l;
  if(linear+quadratic<=budget)continue;
  const limit=2*budget/(linear+Math.sqrt(linear*linear+4*quadratic*budget));
  strength=Math.min(strength,limit);
 }
 for(let k=0;k<p.length;k++)candidate[k]=p[k]+delta[k]*strength;
 return {...data,positions:candidate,anatomyStrength:strength};
}
