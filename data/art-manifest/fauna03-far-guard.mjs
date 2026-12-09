// Reject collapses introducing strict nonadjacent crossings in bind/selected skinned poses.
export function farCollapseGuard(mesh,poses){
 const part=Array.from({length:mesh.indices.length/3},(_,i)=>mesh.parts?.findIndex(q=>i>=q.start&&i<q.start+q.count)??0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const frames=poses.map(p=>Array.from({length:p.length/3},(_,i)=>p.slice(i*3,i*3+3)));
 const hit=(a,b,t)=>{const [v0,v1,v2]=t,dir=sub(b,a),e1=sub(v1,v0),e2=sub(v2,v0),h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-10)return false;const s=sub(a,v0),u=dot(s,h)/det;if(u<1e-6||u>1-1e-6)return false;const q=cross(s,e1),w=dot(dir,q)/det;if(w<1e-6||u+w>1-1e-6)return false;const x=dot(e2,q)/det;return x>1e-6&&x<1-1e-6;};
 // Only changed triangles can introduce new crossings. AABB filter before strict triangle tests.
 return (faces,changed)=>{for(const p of frames){const tri=f=>{const pts=f.map(i=>p[i]);return {pts,lo:[0,1,2].map(k=>Math.min(...pts.map(v=>v[k]))),hi:[0,1,2].map(k=>Math.max(...pts.map(v=>v[k])))};};const cache=new Map();for(const i of changed){const f=faces[i];if(!f)continue;const a=tri(f);for(let j=0;j<faces.length;j++){const g=faces[j];if(!g||i===j||part[i]!==part[j]||f.some(v=>g.includes(v)))continue;let b=cache.get(j);if(!b){b=tri(g);cache.set(j,b);}if([0,1,2].some(k=>a.lo[k]>b.hi[k]||b.lo[k]>a.hi[k]))continue;if(a.pts.some((v,k)=>hit(v,a.pts[(k+1)%3],b.pts))||b.pts.some((v,k)=>hit(v,b.pts[(k+1)%3],a.pts)))return false;}}}return true;};
}
