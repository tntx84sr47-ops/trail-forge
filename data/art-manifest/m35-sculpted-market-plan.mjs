// V11d.3 static budget study using exported diagnostic terrain. Pure stone groups only.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {sculptStone} from "./m35-sculpted-stone.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
export function planSculptedMarket(audit,control,pbr,sample,{extraCap=2400,near=2,mid=7,burial=.006}={}){
 if(!Number.isSafeInteger(extraCap)||extraCap<0||!Number.isFinite(near)||!Number.isFinite(mid)||near<=0||mid<=near||!Number.isFinite(burial)||burial<0)throw Error("invalid upgrade options");
 const r=audit.results[0],origin=control.extras.worldOrigin,placements=new Map(r.placements.map(x=>[x.id,x])),candidates=[],cache=new Map(),checks={samples:0,acceptedVertices:0},reject={budget:0,mask:0,range:0},selected=[];let added=0;
 const baseTriangles=control.nodes.reduce((s,n)=>s+control.meshes[n.mesh].primitives.reduce((a,q)=>a+control.accessors[q.indices].count/3,0),0);
 const styles=["fractured","rounded","layered"];
 function variant(kind,lod,seed,target){
 const key=JSON.stringify([kind,lod,seed,target]);if(cache.has(key))return cache.get(key);
 const source=kind==="stone"?groundDetailMesh(kind,seed,lod):groundCluster(kind,seed,lod),parts=source.parts??[{type:"stone",startVertex:0,vertexCount:source.positions.length/3,indexCount:source.indices.length}],g={positions:[],normals:[],colors:[],uv:[],tangents:[],indices:[]};
 for(let j=0;j<parts.length;j++){const part=parts[j];if(part.type!=="stone")throw Error("mixed cluster");const old=source.positions.slice(part.startVertex*3,(part.startVertex+part.vertexCount)*3),m=sculptStone(seed+j*17,target,styles[((seed+j)%3+3)%3]),lo=[0,1,2].map(k=>Math.min(...old.filter((_,i)=>i%3===k))),hi=[0,1,2].map(k=>Math.max(...old.filter((_,i)=>i%3===k))),mn=[0,1,2].map(k=>Math.min(...m.positions.filter((_,i)=>i%3===k))),mx=[0,1,2].map(k=>Math.max(...m.positions.filter((_,i)=>i%3===k))),scale=hi.map((v,k)=>(v-lo[k])/(mx[k]-mn[k]));
 // Preserve old horizontal AABB; preserve style-dependent height within old envelope.
 scale[1]*=m.style==="layered"?.72:m.style==="rounded"?.90:1;
 const pos=m.positions.map((v,i)=>(v-mn[i%3])*scale[i%3]+lo[i%3]),normal=[];for(let i=0;i<m.normals.length;i+=3){const n=m.normals.slice(i,i+3).map((v,k)=>v/scale[k]),l=Math.hypot(...n);normal.push(...n.map(v=>v/l))}
 const transformed={...m,positions:pos,normals:normal},t=detailTangents(transformed);if(t.degenerate||t.fallback)throw Error("tangent");
 const base=g.positions.length/3;g.positions.push(...pos);g.normals.push(...normal);g.colors.push(...m.colors);g.uv.push(...m.uv);g.tangents.push(...t.tangents);g.indices.push(...m.indices.map(i=>i+base));
 }
 const result={key,g,triangles:g.indices.length/3};cache.set(key,result);return result;
 }
 for(const [index,n] of control.nodes.entries()){const p=placements.get(n.name);if(!p)throw Error("missing audit node");const [kind,lod,refined,seed]=JSON.parse(control.meshes[n.mesh].name);if(!["stone","stone_group"].includes(kind)||refined)continue;const distance=Math.hypot(p.position[0]-origin[0],p.position[2]-origin[2]);if(distance>mid){reject.range++;continue}candidates.push({index,n,p,kind,lod,seed,distance})}
 candidates.sort((a,b)=>a.distance-b.distance||a.index-b.index);
 for(const item of candidates){const {index,n,p,kind,lod,seed,distance}=item,oldTriangles=control.meshes[n.mesh].primitives.reduce((s,q)=>s+control.accessors[q.indices].count/3,0);let accepted=false,maskFailed=false;
 for(const target of (distance<=near?[0,1]:[1])){const v=variant(kind,lod,seed,target),delta=v.triangles-oldTriangles;if(delta<=0||added+delta>extraCap)continue;
 const matrix=n.matrix,world=[];let lift=-Infinity,minClearance=Infinity,blocked=false;
 for(let i=0;i<v.g.positions.length;i+=3){const [x,y,z]=v.g.positions.slice(i,i+3),q=[0,1,2].map(k=>origin[k]+matrix[12+k]+matrix[k]*x+matrix[4+k]*y+matrix[8+k]*z),s=sample(q[0],q[2]);checks.samples++;if(s.blocked||s.clearance<=0||s.waterDepth>0){blocked=true;break}lift=Math.max(lift,s.height-q[1]);minClearance=Math.min(minClearance,s.clearance);world.push({q,h:s.height})}
 if(blocked){maskFailed=true;continue}
 const dy=lift-burial,minGap=Math.min(...world.map(({q,h})=>q[1]+dy-h));if(Math.abs(minGap+burial)>1e-8)throw Error("contact audit");checks.acceptedVertices+=world.length;
 selected.push({index,id:n.name,key:v.key,target,oldTriangles,newTriangles:v.triangles,delta,distance,dy,minGap,minClearance});added+=delta;accepted=true;break
 }
 if(!accepted)reject[maskFailed?"mask":"budget"]++;
 }
 return {selected,variants:[...new Set(selected.map(x=>x.key))].map(k=>cache.get(k)),metrics:{baseTriangles,extraCap,added,totalTriangles:baseTriangles+added,candidates:candidates.length,upgraded:selected.length,reject,checks,maxVerticalAdjustment:Math.max(0,...selected.map(x=>Math.abs(x.dy))),minClearance:Math.min(...selected.map(x=>x.minClearance)),source:audit.source}};
}
