// MARINE-26 discrete triangle surface intersection, no continuous or solid-containment claim.
export function marine26Transform(p,d){
 // Same shortest arc quaternion as Three setFromUnitVectors([0,-1,0],d), including antiparallel fallback.
 const q=[-d[2],0,d[0],1-d[1]];if(q[3]<1e-7){q[0]=0;q[1]=0;q[2]=1;q[3]=0;}const n=Math.hypot(...q);for(let i=0;i<4;i++)q[i]/=n;
 const [x,y,z,w]=q,[a,b,c]=p,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);
 return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];
}
export function marine26TriangleHit(a,b,epsilon=1e-9){
 // Separating axis test including in-plane edge normals for coplanar triangles.
 const sub=(p,q)=>p.map((v,i)=>v-q[i]),cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
 const ea=a.map((p,i)=>sub(a[(i+1)%3],p)),eb=b.map((p,i)=>sub(b[(i+1)%3],p)),na=cross(ea[0],ea[1]),nb=cross(eb[0],eb[1]);
 const axes=[na,nb,...ea.flatMap(p=>eb.map(q=>cross(p,q))),...ea.map(p=>cross(na,p)),...eb.map(p=>cross(nb,p))];
 for(const v of axes){const n=Math.hypot(...v);if(n<1e-14)continue;const p=a.map(x=>dot(x,v)),q=b.map(x=>dot(x,v));if(Math.max(...p)<Math.min(...q)-epsilon*n||Math.max(...q)<Math.min(...p)-epsilon*n)return false;}
 return true;
}
export function marine26Prepare(mesh){
 let start=0;const rows=[];for(const [tag,count] of Object.entries(mesh.tags??{oar:mesh.positions.length/9})){for(let i=start;i<start+count;i++){const p=[0,3,6].map(k=>mesh.positions.slice(i*9+k,i*9+k+3)),lo=[0,1,2].map(k=>Math.min(...p.map(x=>x[k]))),hi=[0,1,2].map(k=>Math.max(...p.map(x=>x[k])));rows.push({tag,index:i,p,lo,hi});}start+=count;}return rows;
}
export function marine26Exact(body,oar,pose,{stopAfter=Infinity}={}){
 const transformed=oar.map(t=>{const p=t.p.map(v=>marine26Transform(v,pose.direction).map((x,i)=>x+pose.pivot[i]));return {...t,p,lo:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),hi:[0,1,2].map(k=>Math.max(...p.map(v=>v[k])))};});
 const lo=[0,1,2].map(k=>Math.min(...transformed.map(t=>t.lo[k]))),hi=[0,1,2].map(k=>Math.max(...transformed.map(t=>t.hi[k]))),overlap=(a,b,c,d)=>a.every((v,k)=>v<=d[k]+1e-9&&b[k]>=c[k]-1e-9);
 const tags=new Set(),contacts=[];let pairs=0;
 for(const a of body){if(!overlap(a.lo,a.hi,lo,hi))continue;for(const b of transformed){if(!overlap(a.lo,a.hi,b.lo,b.hi))continue;pairs++;if(marine26TriangleHit(a.p,b.p)){tags.add(a.tag);contacts.push({body:a.index,oar:b.index,bodyTag:a.tag,oarTag:b.tag});if(contacts.length>=stopAfter)return {ok:false,tags:[...tags].sort(),contacts,pairs};}}}
 return {ok:contacts.length===0,tags:[...tags].sort(),contacts,pairs};
}
