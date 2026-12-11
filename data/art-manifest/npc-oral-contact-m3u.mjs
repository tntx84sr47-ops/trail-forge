// M3u: verify solid edge topology and transverse contact on separate oral components.
const box=t=>[0,1,2].map(j=>[Math.min(...t.map(v=>v[j])),Math.max(...t.map(v=>v[j]))]),overlap=(a,b)=>a.every((v,i)=>v[0]<=b[i][1]+1e-9&&v[1]>=b[i][0]-1e-9);
const points=(p,ix)=>ix.map(i=>p.slice(i*3,i*3+3));
export function oralTopology(part){
 const edges=new Map();let minArea=Infinity,volume=0;
 for(let k=0;k<part.ix.length;k+=3){const ids=part.ix.slice(k,k+3),[a,b,c]=points(part.p,ids),u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];minArea=Math.min(minArea,Math.hypot(...n)/2);volume+=a.reduce((s,x,i)=>s+x*n[i],0)/6;for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(','),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}}
 return {name:part.name,vertices:part.p.length/3,faces:part.ix.length/3,open:[...edges.values()].filter(e=>e[0]===1).length,nonmanifold:[...edges.values()].filter(e=>e[0]>2).length,windingErrors:[...edges.values()].filter(e=>e[1]!==0).length,minArea,volume};
}
function prep(mesh){const tris=[];for(let i=0;i<mesh.ix.length;i+=3){const t=points(mesh.p,mesh.ix.slice(i,i+3));tris.push({t,b:box(t)});}return {name:mesh.name,b:box(Array.from({length:mesh.p.length/3},(_,i)=>mesh.p.slice(i*3,i*3+3))),tris};}
function hits(a,b,transverse){if(!overlap(a.b,b.b))return 0;let n=0;for(const x of a.tris)if(overlap(x.b,b.b))for(const y of b.tris)if(overlap(x.b,y.b)&&transverse(x.t,y.t))n++;return n;}
export function oralContacts(parts,transverse,head=null){
 const a=parts.map(prep),pairs=[],headPairs=[];for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const count=hits(a[i],a[j],transverse);if(count)pairs.push({a:a[i].name,b:a[j].name,count});}
 if(head){const h=prep(head);for(const p of a){const count=hits(p,h,transverse);if(count)headPairs.push({part:p.name,count});}}
 return {pairs,headPairs};
}
