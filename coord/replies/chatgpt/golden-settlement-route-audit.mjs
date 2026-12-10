// Golden settlement access review — not a live navigation implementation.
// Exact pin c1fbc5683e9c73f052c95942e7bec143e261e57d. 0.5m grid; each graph edge checked analytically against circles.
// Excludes stable's known bad solid cylinder and assumes its gate correction; no terrain,
// water, fence/hitch geometry, real NPC logic, actual cart dimensions or device acceptance.
// Yard angles reproduce village-yard.ts with no wet callback; counts are sample witnesses.
// Run: node coord/replies/chatgpt/golden-settlement-route-audit.mjs
import { readFileSync } from 'node:fs';
function audit(g){
 const v=g.village, st=g.stable, obs=g.buildings.filter(b=>b.r>0&&b.type!=="stable").map(b=>({...b})).concat(g.trees.map(([x,z])=>({x,z,r:.32,type:"tree"})),g.rocks.map(([x,z])=>({x,z,r:.75,type:"rock"})));
 const gate={x:st.x+Math.sin(st.yaw)*(st.d/2+1.2),z:st.z+Math.cos(st.yaw)*(st.d/2+1.2)};
 const f=(a,b,o)=>{let dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(a.x+t*dx-o.x,a.z+t*dz-o.z)-o.r};
 const clear=(a,b,r)=>obs.every(o=>f(a,b,o)>=r-1e-9);
 const nearest=(p)=>Math.min(...obs.map(o=>Math.hypot(p.x-o.x,p.z-o.z)-o.r));
 const center={x:v.cx,z:v.cz};
 const names=["market","hall","workshop", "warehouse"];
 const step=.5, minX=290,minZ=-140, nx=121,nz=141;
 const point=i=>({x:minX+(i%nx)*step,z:minZ+Math.floor(i/nx)*step});
 const gridSize=nx*nz;
 const local=Array.from({length:gridSize},(_,i)=>point(i));
 const freeGap=local.map(p=>nearest(p));
 function search(r){
  const free=freeGap.map(x=>x>=r);
  const dist=new Float64Array(gridSize).fill(Infinity);
  const start=local.map((p,i)=>({i,d:Math.hypot(p.x-gate.x,p.z-gate.z)})).filter(q=>q.d<=1.0&&free[q.i]&&clear(gate,local[q.i],r)).sort((a,b)=>a.d-b.d);
  const heap=[];function push(q){let i=heap.length;heap.push(q);while(i){let p=(i-1)>>1;if(heap[p].d<=q.d)break;heap[i]=heap[p];i=p;}heap[i]=q}
  function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].d<heap[c].d)c++;if(heap[c].d>=last.d)break;heap[i]=heap[c];i=c;}heap[i]=last;}return top}
  for(const q of start){dist[q.i]=q.d;push(q)}
  while(heap.length){let q=pop();if(q.d!==dist[q.i])continue;let x=q.i%nx,z=Math.floor(q.i/nx);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let X=x+dx,Z=z+dz;if(X<0||X>=nx||Z<0||Z>=nz)continue;let i=Z*nx+X,d=q.d+step*Math.hypot(dx,dz);if(free[i]&&d<dist[i]&&clear(local[q.i],local[i],r)){dist[i]=d;push({i,d})}}}
  return names.map(type=>{const buildings=v.buildings.filter(b=>b.type===type);return {type,buildings:buildings.map(b=>{let candidates=local.map((p,i)=>({p,i,d:Math.hypot(p.x-b.x,p.z-b.z)-b.r})).filter(q=>q.d>=r&&q.d<=r+.75&&free[q.i]);let found=candidates.filter(q=>Number.isFinite(dist[q.i])).sort((a,b)=>dist[a.i]-dist[b.i])[0];return {x:b.x,z:b.z,approachCells:candidates.length,reachable:!!found,pathM:found?+dist[found.i].toFixed(2):null}})}});
 }
 const yardKinds={tree:0,stone:2.1,fiber:4.2};let h=2166136261;for(let i=0;i<v.id.length;i++)h=Math.imul(h^v.id.charCodeAt(i),16777619);
 const yards=Object.entries(yardKinds).map(([kind,turn])=>{let a0=((h>>>0)%10000)/10000*Math.PI*2+turn,p=null;outer:for(let r of [7.5,6.5,9])for(let k=0;k<16;k++){let a=a0+(k%2?-1:1)*Math.ceil(k/2)*.35,x=center.x+Math.sin(a)*r,z=center.z+Math.cos(a)*r;if(v.buildings.some(b=>Math.hypot(b.x-x,b.z-z)<3.5))continue;p={x:Math.round(x*100)/100,z:Math.round(z*100)/100};break outer}if(!p)return {kind,fallback:true};let results=[];for(let rr of [1.3,1.8]){let bad=0,inside=0;for(let i=0;i<360;i++){let a=i*Math.PI/180,q={x:p.x+Math.cos(a)*rr,z:p.z+Math.sin(a)*rr};let n=nearest(q);if(n<.35)bad++;if(n<0)inside++}results.push({rr,inside,bad})}return {kind,p,gap:nearest(p),results}});
 return {gate,straightGateCenterGap:Math.min(...obs.map(o=>f(gate,center,o))),profiles:[.35,1,2].map(radius=>({radius,targets:search(radius)})),yards};
}
console.log(JSON.stringify(audit(JSON.parse(readFileSync(process.argv[2]??'godot/data/golden-v2-s42.json','utf8'))),null,2));
