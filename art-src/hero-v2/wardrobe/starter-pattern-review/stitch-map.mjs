// H08 G1.9: starter-only seam correspondence and gated weld.
// Usage: node stitch-map.mjs PATTERN.json OUT [EVALUATED_STAGE.json SOURCE_BLOB]
// Stage is evaluated drape vertex order (Blender metres Z up), original oriented triangles,
// schema h08-evaluated-starter-drape/1, pattern_blob, source_blob, positions, faces.
// LEAD extracts those fields from actual accepted sewing evaluation, NOT from flat/initial panels.
// Source pin must be the actual authoritative staged source, not the raw A-pose replay.
// No geometry proximity welding; UVs retained per corner. Thresholds are provisional review gates.
function seamMap(d){
 const req=(ok,msg)=>{if(!ok)throw Error(msg)};
 req(d.schema==="h08-flat-pattern/1"&&d.positions.length===4090&&d.faces.length===7696&&d.seams.length===10,"wrong pattern topology");
 const N=d.positions.length,parents=Array.from({length:N},(_,i)=>i),find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}return i},pairs=new Set(),valid=i=>Number.isInteger(i)&&i>=0&&i<N,key=(a,b)=>a<b?a+","+b:b+","+a;
 for(const s of d.seams){req(s.a.length===s.b.length,"seam arity");for(let i=0;i<s.a.length;i++){let a=s.a[i],b=s.b[i];req(valid(a)&&valid(b)&&a!==b,"bad seam endpoint");pairs.add(key(a,b));let u=find(a),v=find(b);if(u!==v)parents[Math.max(u,v)]=Math.min(u,v)}}
 req(pairs.size===160,"unexpected correspondence count");
 const groups=[],g=new Map(),oldToNew=parents.map((_,i)=>{let a=find(i);if(!g.has(a)){g.set(a,groups.length);groups.push([])}let j=g.get(a);groups[j].push(i);return j});
 const flip=new Set(["back","sleeve_positive_x"]),originalFaces=d.faces.map(f=>{req(f.length===3&&f.every(valid),"bad face");let p=d.panels.find(p=>f.every(i=>i>=p.start&&i<p.start+p.vertex_count));req(p,"cross-panel face");return flip.has(p.name)?[f[0],f[2],f[1]]:f.slice()});
 const faces=originalFaces.map(f=>f.map(i=>oldToNew[i])),edges=new Map();
 for(const f of faces){req(new Set(f).size===3,"collapsed face");for(let i=0;i<3;i++){let a=f[i],b=f[(i+1)%3],k=key(a,b),e=edges.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e)}}
 req([...edges.values()].every(e=>e[0]===1||(e[0]===2&&e[1]===0)),"nonmanifold or bad winding");
 const open=new Map();for(const [k,e] of edges)if(e[0]===1){let [a,b]=k.split(",").map(Number);if(!open.has(a))open.set(a,[]);if(!open.has(b))open.set(b,[]);open.get(a).push(b);open.get(b).push(a)}
 req([...open.values()].every(a=>a.length===2),"branched opening");
 const seen=new Set(),loops=[];for(const a of open.keys()){if(seen.has(a))continue;let l=[],prev=-1,cur=a;do{req(!seen.has(cur),"bad loop");l.push(cur);seen.add(cur);const next=open.get(cur).find(x=>x!==prev);prev=cur;cur=next}while(cur!==a);loops.push(l)}
 // Every actual boundary edge must match an explicitly designated pattern opening.
 const intended=new Set();for(const o of d.open_edges)for(let j=1;j<o.ids.length;j++)intended.add(key(oldToNew[o.ids[j-1]],oldToNew[o.ids[j]]));
 const actual=[...edges].filter(([k,e])=>e[0]===1).map(([k])=>k);
 req(actual.length===176&&loops.length===4&&intended.size===actual.length&&actual.every(k=>intended.has(k)),"unexpected boundary");
 req(groups.length===3934,"unexpected welded vertex count");
 return {schema:"h08-starter-seam-map/1",pattern_blob:"c95849bed37d38feffa618059965972346326d44",oldToNew,groups,originalFaces,faces,openLoops:loops,stats:{input_vertices:N,welded_vertices:groups.length,triangles:faces.length,pairs:pairs.size,seam_groups:groups.filter(g=>g.length>1).length,group_sizes:Object.fromEntries([1,2,3,4].map(n=>[n,groups.filter(g=>g.length===n).length])),boundary_edges:actual.length,boundary_loops:loops.map(l=>l.length),bad_oriented_edges:0}};
}
function weld(d,map,stage,expectedSource){
 const req=(x,m)=>{if(!x)throw Error(m)},P=stage.positions,dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),cross=(a,b,c)=>{let u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]};
 req(stage.schema==="h08-evaluated-starter-drape/1"&&stage.pattern_blob===map.pattern_blob&&stage.source_blob===expectedSource&&/^[0-9a-f]{40}$/.test(expectedSource)&&stage.basis==="Blender metres Z up","wrong evaluated stage binding");
 req(Array.isArray(P)&&P.length===4090&&P.every(p=>p.length===3&&p.every(Number.isFinite)),"invalid stage positions");
 req(Array.isArray(stage.faces)&&stage.faces.length===map.originalFaces.length&&stage.faces.every((f,i)=>f.length===3&&f.every((v,j)=>v===map.originalFaces[i][j])),"stage changed topology or winding");
 let maxSpread=0,maxMove=0;const Q=map.groups.map(g=>{for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)maxSpread=Math.max(maxSpread,dist(P[g[i]],P[g[j]]));let q=[0,1,2].map(j=>g.reduce((s,i)=>s+P[i][j],0)/g.length);for(const i of g)maxMove=Math.max(maxMove,dist(P[i],q));return q});
 req(maxSpread<=.003,"seam equivalence spread exceeds 3mm; return to sewing");
 let minArea=Infinity,minCos=1,maxEdgeChange=0;
 for(let i=0;i<map.faces.length;i++){let a=map.originalFaces[i].map(j=>P[j]),b=map.faces[i].map(j=>Q[j]),na=cross(...a),nb=cross(...b),la=Math.hypot(...na),lb=Math.hypot(...nb);req(la>2e-10&&lb>2e-10,"degenerate triangle");minArea=Math.min(minArea,lb/2);let cos=na.reduce((s,v,j)=>s+v*nb[j],0)/(la*lb);minCos=Math.min(minCos,cos);req(cos>.5,"weld rotates triangle >60 degrees");for(let j=0;j<3;j++){let e0=dist(a[j],a[(j+1)%3]),e1=dist(b[j],b[(j+1)%3]);maxEdgeChange=Math.max(maxEdgeChange,Math.abs(e1/e0-1));}}
 req(maxEdgeChange<=.15,"weld changes structural edge >15%; return to sewing");
 // OBJ retains the original flat coordinates for each face corner even where position vertices are welded.
 const fmt=x=>x.toFixed(9),obj="# H08 welded review surface; Blender metres Z up; not rigged or collision accepted\n"+Q.map(p=>"v "+p.map(fmt).join(" ")).join("\n")+"\n"+d.positions.map(p=>"vt "+p.map(x=>fmt(x/.064)).join(" ")).join("\n")+"\n"+map.faces.map((f,i)=>"f "+f.map((v,j)=>(v+1)+"/"+(map.originalFaces[i][j]+1)).join(" ")).join("\n")+"\n";
 return {obj,receipt:{status:"WELDED_STATIC_REVIEW_ONLY",source_blob:stage.source_blob,pattern_blob:map.pattern_blob,...map.stats,max_group_spread_m:maxSpread,max_vertex_move_m:maxMove,min_triangle_area_m2:minArea,min_normal_cosine:minCos,max_relative_edge_change:maxEdgeChange,limitations:"No body/cloth collision, material, thickness, UV tangent, weights, physics, Blender import, visual or gameplay acceptance established."}};
}
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const [pat,out,stage,source]=process.argv.slice(2);
if(!pat||!out||Boolean(stage)!==Boolean(source))throw Error('usage: PATTERN.json OUT [EVALUATED_STAGE.json SOURCE_BLOB]');
const raw=readFileSync(pat);
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
if(blob(raw)!=='c95849bed37d38feffa618059965972346326d44')throw Error('wrong exact starter pattern');
const d=JSON.parse(raw),map=seamMap(d);
const result=stage?weld(d,map,JSON.parse(readFileSync(stage)),source):null;
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'seam-map.json'),JSON.stringify(map)+'\n');
if(result){writeFileSync(join(out,'welded-review.obj'),result.obj);writeFileSync(join(out,'weld-receipt.json'),JSON.stringify(result.receipt,null,2)+'\n');}
