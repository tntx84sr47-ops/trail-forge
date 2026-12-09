// M3r offline nonadjacent transverse self-contact diagnostic on a welded head.
// Coplanar, tangential, adjacent-face and continuous-time contacts are excluded.
const box=t=>[0,1,2].map(j=>[Math.min(...t.map(v=>v[j])),Math.max(...t.map(v=>v[j]))]);
const overlap=(a,b)=>a.every((q,j)=>q[0]<=b[j][1]+1e-9&&q[1]>=b[j][0]-1e-9);
export function selfContact(head,top,transverse,w,{cell=.006}={}){
 if(!Number.isFinite(w)||w<0||w>1||!Number.isFinite(cell)||cell<.002||cell>.02)throw Error('invalid self contact');
 const p=top.p.map((v,i)=>v.map((x,j)=>x+w*head.d[2][3*top.groups[i][0]+j])),faces=[],grid=new Map(),seen=new Set(),pairs=new Set();let tests=0;
 for(let f=0;f<head.ix.length/3;f++){
 const ii=head.ix.slice(f*3,f*3+3).map(i=>top.ids[i]),t=ii.map(i=>p[i]),b=box(t),q={ii,t,b};faces.push(q);
 const lo=b.map(v=>Math.floor((v[0]-1e-9)/cell)),hi=b.map(v=>Math.floor((v[1]+1e-9)/cell));
 for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const k=x+','+y+','+z,old=grid.get(k)||[];for(const j of old){const key=j+':'+f;if(seen.has(key))continue;seen.add(key);const a=faces[j];if(ii.some(i=>a.ii.includes(i))||!overlap(a.b,b))continue;tests++;if(transverse(a.t,t))pairs.add(key);}old.push(f);grid.set(k,old);}
 }
 return {pairs,tests};
}
export function compareSelfContact(base,candidate,top,transverse,weights=[0,.25,.5,.75,1]){
 return weights.map(w=>{const a=selfContact(base,top,transverse,w),b=selfContact(candidate,top,transverse,w);return {w,before:a.pairs.size,after:b.pairs.size,added:[...b.pairs].filter(x=>!a.pairs.has(x)).length,removed:[...a.pairs].filter(x=>!b.pairs.has(x)).length,tests:b.tests};});
}
