// V11c.6 topology-aligned leaf and needle charts; portable fallback.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {vertexNormals} from "./m35-ground-cluster-gltf.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
import {compactMarketKit} from "./m35-market-indexed-kit.mjs";
export function botanicalCharts(mesh,lod,kind){
 const parts=mesh.parts??[{type:kind,startVertex:0,vertexCount:mesh.positions.length/3,indexCount:mesh.indices.length}],normal=vertexNormals(mesh),groups=new Map();let offset=0,checks=0,leaves=0,needles=0;
 const ok=(v,m)=>{checks++;if(!v)throw Error(m)},pos=i=>mesh.positions.slice(i*3,i*3+3),distance=(a,b)=>Math.hypot(...a.map((x,j)=>x-b[j]));
 for(const part of parts){const ids=mesh.indices.slice(offset,offset+part.indexCount);offset+=part.indexCount;const s=part.startVertex,n=part.vertexCount;
 if(!["leaf","needle"].includes(part.type))continue;
 const type=part.type;if(!groups.has(type))groups.set(type,{positions:[],normals:[],colors:[],uv:[],indices:[],seams:[]});const g=groups.get(type),base=g.positions.length/3,uv=[];
 if(type==="leaf"){const rings=lod?3:6;ok(n===2+3*(rings-1),"leaf topology");leaves++;uv.push(0,.5,1,.5);for(let r=1;r<rings;r++)uv.push(r/rings,0,r/rings,.5,r/rings,1)}
 else{ok(n%3===0&&part.indexCount===n,"needle topology");needles+=n/3;for(let i=0;i<n;i+=3){const a=pos(s+i),b=pos(s+i+1),t=pos(s+i+2),center=a.map((v,j)=>(v+b[j])/2),len=distance(center,t);ok(len>0,"needle length");uv.push(0,.42,0,.58,len/.06,.5)}}
 for(let i=0;i<n;i++){const j=s+i;g.positions.push(...pos(j));g.normals.push(...normal.slice(j*3,j*3+3));g.colors.push(...mesh.colors.slice(j*3,j*3+3));g.uv.push(...uv.slice(i*2,i*2+2))}
 for(const i of ids){ok(i>=s&&i<s+n,"cross part index");g.indices.push(base+i-s)}
 }
 ok(offset===mesh.indices.length,"part count");
 for(const [type,g] of groups){const t=detailTangents(g);ok(t.degenerate===0&&t.fallback===0,"invalid botanical tangent");g.tangents=t.tangents;for(let i=0;i<g.positions.length/3;i++){const n=g.normals.slice(i*3,i*3+3),v=g.tangents.slice(i*4,i*4+3);ok(Math.abs(n.reduce((s,x,j)=>s+x*v[j],0))<1e-8&&Math.abs(Math.hypot(...v)-1)<1e-8,"tangent frame");if(type==="leaf")ok(g.uv.slice(i*2,i*2+2).every(v=>v>=0&&v<=1),"leaf chart range")}}
 return {groups,checks,leaves,needles};
}
export function buildBotanicalKit(control,pbr,buffers){
 const c=JSON.parse(JSON.stringify(control)),p=JSON.parse(JSON.stringify(pbr)),extra=[],bufferIndex=buffers.length;
 let checks=0,leaves=0,needles=0,meshes=0,instances=0,beforeVertices=0,afterVertices=0,oldDiscontinuous=0,newDiscontinuous=0,leafPositions=0;
 const ok=(v,m)=>{checks++;if(!v)throw Error(m)},read=id=>{const a=control.accessors[id],v=control.bufferViews[a.bufferView],d=new DataView(buffers[v.buffer].buffer,buffers[v.buffer].byteOffset+(v.byteOffset??0)+(a.byteOffset??0),v.byteLength),n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];return Array.from({length:a.count*n},(_,i)=>a.componentType===5126?d.getFloat32(i*4,true):d.getUint16(i*2,true))};
 function acc(values,n,type,target,bounds=false){while(extra.length%4)extra.push(0);const offset=extra.length,b=new Uint8Array(values.length*(type===5126?4:2)),d=new DataView(b.buffer);values.forEach((v,i)=>{ok(Number.isFinite(v),"nonfinite");type===5126?d.setFloat32(i*4,v,true):d.setUint16(i*2,v,true)});for(const v of b)extra.push(v);const view=c.bufferViews.push({buffer:bufferIndex,byteOffset:offset,byteLength:b.length,target})-1,a={bufferView:view,componentType:type,count:values.length/n,type:n===1?"SCALAR":"VEC"+n};if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((v,i)=>{v=Math.fround(v);const j=i%n;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)})}return c.accessors.push(a)-1}
 function sig(pos,col,idx){const out=[];for(let i=0;i<idx.length;i+=3)out.push(idx.slice(i,i+3).map(v=>[...pos.slice(v*3,v*3+3),...col.slice(v*3,v*3+3)].map(Math.fround).join(",")).join("|"));return out.sort()}
 function discontinuities(pos,uv,idx,repeat){const groups=new Map();for(const i of idx){const k=pos.slice(i*3,i*3+3).map(Math.fround).join(","),v=uv.slice(i*2,i*2+2).map(Math.fround);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(v)}let count=0;for(const values of groups.values())if(values.some(v=>v.some((x,j)=>{const d=x-values[0][j];return Math.abs(d-(repeat?Math.round(d):0))>1e-5})))count++;return {count,positions:groups.size}}
 for(let i=0;i<c.meshes.length;i++){const cm=c.meshes[i],pm=p.meshes[i],[kind,lod,refined,seed]=JSON.parse(cm.name);if(refined||!pm.primitives.some(q=>[6,7].includes(q.material)))continue;
 const m=["stone","root","twig","leaf","needle"].includes(kind)?groundDetailMesh(kind,seed,lod):groundCluster(kind,seed,lod),g=botanicalCharts(m,lod,kind);checks+=g.checks;leaves+=g.leaves;needles+=g.needles;meshes++;instances+=c.nodes.filter(n=>n.mesh===i).length;
 for(const [type,q] of g.groups){const j=pm.primitives.findIndex(v=>v.material===(type==="leaf"?7:6));ok(j>=0,"missing source primitive");const a=cm.primitives[j],b=pm.primitives[j],pos=read(a.attributes.POSITION),col=read(a.attributes.COLOR_0),idx=read(a.indices),uv=read(b.attributes.TEXCOORD_0),old=sig(pos,col,idx),next=sig(q.positions,q.colors,q.indices);ok(old.length===next.length,"triangle count");old.forEach((v,k)=>ok(v===next[k],"oriented corner change"));beforeVertices+=pos.length/3;afterVertices+=q.positions.length/3;
 if(type==="leaf"){const oldD=discontinuities(pos,uv,idx,true),newD=discontinuities(q.positions,q.uv,q.indices,false);oldDiscontinuous+=oldD.count;newDiscontinuous+=newD.count;leafPositions+=oldD.positions}
 const attrs={POSITION:acc(q.positions,3,5126,34962,true),NORMAL:acc(q.normals,3,5126,34962)},indices=acc(q.indices,1,5123,34963);cm.primitives[j]={attributes:{...attrs,COLOR_0:acc(q.colors,3,5126,34962)},indices,material:a.material,mode:4};pm.primitives[j]={attributes:{...attrs,TEXCOORD_0:acc(q.uv,2,5126,34962),TANGENT:acc(q.tangents,4,5126,34962)},indices,material:type==="leaf"?4:6,mode:4};
 }}
 c.buffers.push({uri:"temp.bin",byteLength:extra.length});p.buffers=c.buffers;p.accessors=c.accessors;p.bufferViews=c.bufferViews;
 const g=compactMarketKit(c,p,[...buffers,Uint8Array.from(extra)]);g.control.asset.generator=g.pbr.asset.generator="Trail Frontier M3.5 V11c.6 botanical charts";g.metrics={...g.metrics,sourceGeometryBytes:buffers.reduce((s,b)=>s+b.length,0),botanicalChecks:checks,botanicalMeshes:meshes,botanicalInstances:instances,leaves,needles,beforeVertices,afterVertices,leafPositions,oldDiscontinuous,newDiscontinuous};ok(g.metrics.triangles===9596&&newDiscontinuous===0,"acceptance");return g;
}
