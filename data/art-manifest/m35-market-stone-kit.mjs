// V11c.8 longitude/ring charts. Pole wedges intentionally split.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {vertexNormals} from "./m35-ground-cluster-gltf.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
import {compactMarketKit} from "./m35-market-indexed-kit.mjs";
export function stoneCharts(mesh,lod,kind){
 const normal=vertexNormals(mesh),parts=mesh.parts??[{type:kind,startVertex:0,vertexCount:mesh.positions.length/3,indexCount:mesh.indices.length}],n=lod?6:9,g={positions:[],normals:[],colors:[],uv:[],indices:[],seams:[]},poles=[];let checks=0,stones=0,offset=0;
 const ok=(v,m)=>{checks++;if(!v)throw Error(m)};
 function add(id,u,v){const j=g.positions.length/3;g.positions.push(...mesh.positions.slice(id*3,id*3+3));g.normals.push(...normal.slice(id*3,id*3+3));g.colors.push(...mesh.colors.slice(id*3,id*3+3));g.uv.push(u,v);return j}
 for(const part of parts){const ids=mesh.indices.slice(offset,offset+part.indexCount);offset+=part.indexCount;if(part.type!=="stone")continue;const s=part.startVertex;ok(part.vertexCount===2+2*n&&part.indexCount===12*n,"stone topology");stones++;
 const low=[],high=[];for(let k=0;k<=n;k++){low.push(add(s+2+k%n,k/n,.28));high.push(add(s+2+n+k%n,k/n,.65))}
 g.seams.push([low[0],low[n]],[high[0],high[n]]);
 for(let k=0;k<n;k++){const b=add(s,(k+.5)/n,0),t=add(s+1,(k+.5)/n,1);poles.push(b,t);g.indices.push(b,low[k],low[k+1],low[k],high[k],low[k+1],low[k+1],high[k],high[k+1],t,high[k+1],high[k])}
 }
 ok(offset===mesh.indices.length,"parts");const t=detailTangents(g);ok(t.degenerate===0&&t.fallback===0,"tangent degeneracy");g.tangents=t.tangents;
 for(const [a,b] of g.seams){ok(g.uv[b*2]-g.uv[a*2]===1&&g.uv[a*2+1]===g.uv[b*2+1],"wrap phase");ok(g.positions.slice(a*3,a*3+3).every((v,j)=>v===g.positions[b*3+j]),"wrap position");ok(g.tangents.slice(a*4,a*4+4).every((v,j)=>Math.abs(v-g.tangents[b*4+j])<1e-8),"wrap tangent")}
 for(let i=0;i<g.positions.length/3;i++){const N=g.normals.slice(i*3,i*3+3),T=g.tangents.slice(i*4,i*4+3);ok(Math.abs(N.reduce((s,x,j)=>s+x*T[j],0))<1e-8&&Math.abs(Math.hypot(...T)-1)<1e-8,"tangent frame")}
 return {g,poles,stones,checks};
}
export function buildStoneKit(control,pbr,buffers){
 const c=JSON.parse(JSON.stringify(control)),p=JSON.parse(JSON.stringify(pbr)),extra=[],bufferIndex=buffers.length;
 let checks=0,stones=0,meshes=0,instances=0,beforeVertices=0,afterVertices=0,oldDiscontinuous=0,newDiscontinuous=0,nonPoleOld=0,nonPoleNew=0,polePositions=0,wrapSeams=0;
 const ok=(v,m)=>{checks++;if(!v)throw Error(m)},read=id=>{const a=control.accessors[id],v=control.bufferViews[a.bufferView],d=new DataView(buffers[v.buffer].buffer,buffers[v.buffer].byteOffset+(v.byteOffset??0)+(a.byteOffset??0),v.byteLength),n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];return Array.from({length:a.count*n},(_,i)=>a.componentType===5126?d.getFloat32(i*4,true):d.getUint16(i*2,true))};
 function acc(values,n,type,target,bounds=false){while(extra.length%4)extra.push(0);const offset=extra.length,b=new Uint8Array(values.length*(type===5126?4:2)),d=new DataView(b.buffer);values.forEach((v,i)=>{ok(Number.isFinite(v),"nonfinite");type===5126?d.setFloat32(i*4,v,true):d.setUint16(i*2,v,true)});for(const v of b)extra.push(v);const view=c.bufferViews.push({buffer:bufferIndex,byteOffset:offset,byteLength:b.length,target})-1,a={bufferView:view,componentType:type,count:values.length/n,type:n===1?"SCALAR":"VEC"+n};if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((v,i)=>{v=Math.fround(v);const j=i%n;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)})}return c.accessors.push(a)-1}
 function sig(pos,col,idx){const out=[];for(let i=0;i<idx.length;i+=3)out.push(idx.slice(i,i+3).map(v=>[...pos.slice(v*3,v*3+3),...col.slice(v*3,v*3+3)].map(Math.fround).join(",")).join("|"));return out.sort()}
 const key=(pos,i)=>pos.slice(i*3,i*3+3).map(Math.fround).join(",");
 function discontinuities(pos,uv,idx,poles){const groups=new Map();for(const i of idx){const k=key(pos,i),v=uv.slice(i*2,i*2+2).map(Math.fround);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(v)}let total=0,nonPole=0;for(const [k,values] of groups)if(values.some(v=>v.some((x,j)=>{const d=x-values[0][j];return Math.abs(d-Math.round(d))>1e-5}))){total++;if(!poles.has(k))nonPole++}return {total,nonPole}}
 for(let i=0;i<c.meshes.length;i++){const cm=c.meshes[i],pm=p.meshes[i],[kind,lod,refined,seed]=JSON.parse(cm.name),j=pm.primitives.findIndex(q=>q.material===5);if(refined||j<0)continue;
 const m=kind==="stone"?groundDetailMesh(kind,seed,lod):groundCluster(kind,seed,lod),r=stoneCharts(m,lod,kind),q=r.g;checks+=r.checks;stones+=r.stones;meshes++;instances+=c.nodes.filter(n=>n.mesh===i).length;wrapSeams+=q.seams.length;
 const a=cm.primitives[j],b=pm.primitives[j],pos=read(a.attributes.POSITION),col=read(a.attributes.COLOR_0),idx=read(a.indices),uv=read(b.attributes.TEXCOORD_0),old=sig(pos,col,idx),next=sig(q.positions,q.colors,q.indices);ok(old.length===next.length,"triangle count");old.forEach((v,k)=>ok(v===next[k],"oriented corner change"));beforeVertices+=pos.length/3;afterVertices+=q.positions.length/3;
 const poles=new Set(r.poles.map(i=>key(q.positions,i))),before=discontinuities(pos,uv,idx,poles),after=discontinuities(q.positions,q.uv,q.indices,poles);polePositions+=poles.size;oldDiscontinuous+=before.total;newDiscontinuous+=after.total;nonPoleOld+=before.nonPole;nonPoleNew+=after.nonPole;
 const attrs={POSITION:acc(q.positions,3,5126,34962,true),NORMAL:acc(q.normals,3,5126,34962)},indices=acc(q.indices,1,5123,34963);cm.primitives[j]={attributes:{...attrs,COLOR_0:acc(q.colors,3,5126,34962)},indices,material:a.material,mode:4};pm.primitives[j]={attributes:{...attrs,TEXCOORD_0:acc(q.uv,2,5126,34962),TANGENT:acc(q.tangents,4,5126,34962)},indices,material:5,mode:4};
 }
 c.buffers.push({uri:"temp.bin",byteLength:extra.length});p.buffers=c.buffers;p.accessors=c.accessors;p.bufferViews=c.bufferViews;
 for(const im of p.images)if(!im.uri.startsWith("../"))im.uri="../m35-market-limestone-kit/"+im.uri;
 const g=compactMarketKit(c,p,[...buffers,Uint8Array.from(extra)]);g.control.asset.generator=g.pbr.asset.generator="Trail Frontier M3.5 V11c.8 stone charts";g.metrics={...g.metrics,sourceGeometryBytes:buffers.reduce((s,b)=>s+b.length,0),stoneChecks:checks,stoneMeshes:meshes,stoneInstances:instances,stones,beforeVertices,afterVertices,oldDiscontinuous,newDiscontinuous,nonPoleOld,nonPoleNew,polePositions,wrapSeams};ok(g.metrics.triangles===9596&&nonPoleNew===0,"acceptance");return g;
}
