// V11d.7 nonuniform rim smoothing, preserves true geometric holes and original topology.
import {decayedLeaf,auditDecayedLeaf} from "./m35-decayed-leaf.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
export function organicDecay(seed=42,lod=0,style="decayed"){
 const m=decayedLeaf(seed,lod,style),edges=new Map(),graph=new Map(),p=m.positions.slice(),uv=m.uv.slice();
 for(let i=0;i<m.indices.length;i+=3)for(let k=0;k<3;k++){const a=m.indices[i+k],b=m.indices[i+(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(",");edges.set(key,(edges.get(key)??0)+1)}
 for(const [key,n] of edges)if(n===1){const [a,b]=key.split(",").map(Number);for(const [x,y] of [[a,b],[b,a]]){if(!graph.has(x))graph.set(x,[]);graph.get(x).push(y)}}
 const visited=new Set(),holes=[];
 for(const start of graph.keys()){if(visited.has(start))continue;const loop=[];let prev=-1,cur=start;do{loop.push(cur);visited.add(cur);const next=graph.get(cur).find(x=>x!==prev);prev=cur;cur=next}while(cur!==start);if(!loop.some(i=>m.uv[i*2]===0||m.uv[i*2]===1))holes.push(loop)}
 let maxMove=0;
 // Smooth only hole boundaries. Nonuniform weights retain a torn, asymmetric rim.
 for(const loop of holes)for(let j=0;j<loop.length;j++){
  const id=loop[j],a=loop[(j+loop.length-1)%loop.length],b=loop[(j+1)%loop.length],w=.18+.12*(.5+.5*Math.sin(j*2.39+seed*.37));
  for(let k=0;k<3;k++)p[3*id+k]=m.positions[3*id+k]*(1-w)+w*(m.positions[3*a+k]+m.positions[3*b+k])/2;
  for(let k=0;k<2;k++)uv[2*id+k]=m.uv[2*id+k]*(1-w)+w*(m.uv[2*a+k]+m.uv[2*b+k])/2;
  maxMove=Math.max(maxMove,Math.hypot(...p.slice(id*3,id*3+3).map((v,k)=>v-m.positions[id*3+k])));
 }
 const acc=p.map(()=>0),at=i=>p.slice(i*3,i*3+3),sub=(a,b)=>a.map((v,k)=>v-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(at),n=cross(sub(b,a),sub(c,a));for(const id of ids)for(let k=0;k<3;k++)acc[id*3+k]+=n[k]}
 const normals=[];for(let i=0;i<acc.length;i+=3){const a=acc.slice(i,i+3),l=Math.hypot(...a);if(l<1e-12)throw Error("zero normal");normals.push(...a.map(x=>x/l))}
 const bottom=Math.min(...p.filter((_,i)=>i%3===1));for(let i=1;i<p.length;i+=3)p[i]-=bottom;
 return {...m,positions:p,uv,normals,holeLoops:holes,maxMove};
}
export function auditOrganicDecay(m){
 const a=auditDecayedLeaf(m),old=decayedLeaf(m.seed,m.lod,m.style),t=detailTangents({...m,seams:[]});let checks=a.checks;
 const ok=(v,msg)=>{checks++;if(!v)throw Error(msg)};
 ok(JSON.stringify(old.indices)===JSON.stringify(m.indices),"topology");ok(t.degenerate===0&&t.fallback===0,"tangent");ok(m.holeLoops.length===a.holes,"loops");ok(m.maxMove<.006,"move");
 for(let i=0;i<m.positions.length/3;i++){const n=m.normals.slice(i*3,i*3+3),q=t.tangents.slice(i*4,i*4+3);ok(Math.abs(n.reduce((s,v,j)=>s+v*q[j],0))<1e-8,"orthogonal")}
 return {...a,checks,maxMove:m.maxMove};
}
