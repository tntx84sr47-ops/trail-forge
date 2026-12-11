// Strict interior non-coplanar triangle crossing detector; excludes adjacent faces and tangencies. Not a full collision solver.
export function deerCrossings(mesh,p){
 const ids=mesh.indices,T=ids.length/3,tri=[];const v=i=>p.slice(i*3,i*3+3),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 for(let k=0;k<T;k++){const ii=ids.slice(k*3,k*3+3),pts=ii.map(v),lo=[0,1,2].map(q=>Math.min(...pts.map(x=>x[q]))),hi=[0,1,2].map(q=>Math.max(...pts.map(x=>x[q])));tri.push({ii,pts,lo,hi,k});}tri.sort((a,b)=>a.lo[0]-b.lo[0]);
 function hit(a,b,t){const [v0,v1,v2]=t,dir=sub(b,a),e1=sub(v1,v0),e2=sub(v2,v0),h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-10)return false;const s=sub(a,v0),u=dot(s,h)/det;if(u<1e-6||u>1-1e-6)return false;const q=cross(s,e1),w=dot(dir,q)/det;if(w<1e-6||u+w>1-1e-6)return false;const x=dot(e2,q)/det;return x>1e-6&&x<1-1e-6;}
 const out=[];for(let i=0;i<T;i++){const a=tri[i];for(let j=i+1;j<T;j++){const b=tri[j];if(b.lo[0]>a.hi[0])break;if([1,2].some(q=>a.lo[q]>b.hi[q]||b.lo[q]>a.hi[q]))continue;if(a.ii.some(id=>b.ii.includes(id)))continue;if(a.pts.some((x,k)=>hit(x,a.pts[(k+1)%3],b.pts))||b.pts.some((x,k)=>hit(x,b.pts[(k+1)%3],a.pts)))out.push([a.k,b.k]);}}return out;
}
