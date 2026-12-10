// V11c.4: tube topology UV charts, caps and matched asset kit.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {vertexNormals} from "./m35-ground-cluster-gltf.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
import {compactMarketKit} from "./m35-market-indexed-kit.mjs";
export function woodCharts(mesh,lod,kind){
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);if(l<1e-10)throw Error("degenerate frame");return a.map(x=>x/l)};
 const normals=vertexNormals(mesh),parts=mesh.parts??[{type:kind,startVertex:0,vertexCount:mesh.positions.length/3,indexCount:mesh.indices.length}],rings=lod?4:7,sides=lod?4:6;
 const make=()=>({positions:[],normals:[],colors:[],uv:[],indices:[],seams:[]}),side=make(),cap=make();let offset=0,tubes=0,checks=0;
 const ok=(v,m)=>{checks++;if(!v)throw Error(m)},pos=i=>mesh.positions.slice(i*3,i*3+3);
 function add(g,id,uv,N){const i=g.positions.length/3;g.positions.push(...pos(id));g.colors.push(...mesh.colors.slice(id*3,id*3+3));g.normals.push(...N);g.uv.push(...uv);return i}
 for(const part of parts){
  const start=part.startVertex,count=part.indexCount,ids=mesh.indices.slice(offset,offset+count);offset+=count;if(!["root","twig"].includes(part.type))continue;
  tubes++;ok(part.vertexCount===rings*sides+2&&count===rings*sides*6,"unexpected tube topology");
  const centers=Array.from({length:rings},(_,r)=>Array.from({length:3},(_,j)=>Array.from({length:sides},(_,k)=>pos(start+r*sides+k)[j]).reduce((s,v)=>s+v,0)/sides));
  let distance=0;const base=side.positions.length/3;
  for(let r=0;r<rings;r++){if(r)distance+=Math.hypot(...sub(centers[r],centers[r-1]));for(let k=0;k<=sides;k++){const id=start+r*sides+k%sides;add(side,id,[k/sides,distance/(part.type==="root"?.20:.08)],normals.slice(id*3,id*3+3))}
   side.seams.push([base+r*(sides+1),base+r*(sides+1)+sides]);}
  for(let r=0;r<rings-1;r++)for(let k=0;k<sides;k++){const a=base+r*(sides+1)+k,b=a+1,c=a+sides+1,d=c+1;side.indices.push(a,c,b,b,c,d)}
  const sideCount=(rings-1)*sides*6;
  for(let end=0;end<2;end++){
   const ring=start+(end?rings-1:0)*sides,center=start+rings*sides+end;
   const source=Array.from({length:sides},(_,k)=>ids.slice(sideCount+k*6+end*3,sideCount+k*6+end*3+3));
   const [a,b,c]=source[0].map(pos),N=unit(cross(sub(b,a),sub(c,a))),map=new Map();
   map.set(center,add(cap,center,[.5,.5],N));for(let k=0;k<sides;k++){const angle=2*Math.PI*k/sides;map.set(ring+k,add(cap,ring+k,[.5+.48*Math.cos(angle),.5+.48*Math.sin(angle)*(end?-1:1)],N))}
   for(const tri of source){ok(tri.every(v=>map.has(v)),"bad cap topology");cap.indices.push(...tri.map(v=>map.get(v)))}
  }
 }
 for(const g of [side,cap])if(g.indices.length){const t=detailTangents(g);ok(t.degenerate===0&&t.fallback===0,"bad wood tangent");g.tangents=t.tangents;
  for(let i=0;i<g.positions.length/3;i++){const n=g.normals.slice(i*3,i*3+3),t=g.tangents.slice(i*4,i*4+3);ok(Math.abs(dot(n,t))<1e-8&&Math.abs(Math.hypot(...t)-1)<1e-8,"nonorthogonal tangent")}
 }
 for(const [a,b] of side.seams){ok(side.uv[b*2]-side.uv[a*2]===1&&side.uv[b*2+1]===side.uv[a*2+1],"seam UV phase");ok(side.positions.slice(a*3,a*3+3).every((v,j)=>v===side.positions[b*3+j]),"seam position");
  ok(Math.hypot(...sub(side.tangents.slice(a*4,a*4+3),side.tangents.slice(b*4,b*4+3)))<1e-8&&side.tangents[a*4+3]===side.tangents[b*4+3],"seam tangent");
 }
 return {side,cap,tubes,checks};
}
export function buildWoodChartKit(control,pbr,buffers){
 const c=JSON.parse(JSON.stringify(control)),p=JSON.parse(JSON.stringify(pbr)),extra=[],bufferIndex=buffers.length;
 let checks=0,tubes=0,meshes=0,sideSeams=0,oldWoodVertices=0,newWoodVertices=0,woodTriangles=0,oldDiscontinuousSideVertices=0,newDiscontinuousSideVertices=0,sideVertices=0,instances=0;
 const ok=(v,msg)=>{checks++;if(!v)throw Error(msg)};
 const read=id=>{const a=control.accessors[id],v=control.bufferViews[a.bufferView],d=new DataView(buffers[v.buffer].buffer,buffers[v.buffer].byteOffset+(v.byteOffset??0)+(a.byteOffset??0),v.byteLength),n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];return Array.from({length:a.count*n},(_,i)=>a.componentType===5126?d.getFloat32(i*4,true):d.getUint16(i*2,true))};
 function acc(values,n,type,target,bounds=false){while(extra.length%4)extra.push(0);const offset=extra.length,b=new Uint8Array(values.length*(type===5126?4:2)),d=new DataView(b.buffer);values.forEach((v,i)=>{ok(Number.isFinite(v),"nonfinite");type===5126?d.setFloat32(i*4,v,true):d.setUint16(i*2,v,true)});for(const v of b)extra.push(v);
 const view=c.bufferViews.push({buffer:bufferIndex,byteOffset:offset,byteLength:b.length,target})-1,a={bufferView:view,componentType:type,count:values.length/n,type:n===1?"SCALAR":"VEC"+n};if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((v,i)=>{v=Math.fround(v);const j=i%n;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)})}return c.accessors.push(a)-1}
 function signature(positions,colors,indices){const out=[];for(let i=0;i<indices.length;i+=3)out.push(indices.slice(i,i+3).map(v=>[...positions.slice(v*3,v*3+3),...colors.slice(v*3,v*3+3)].map(Math.fround).join(",")).join("|"));return out.sort()}
 const simple=["stone","root","twig","leaf","needle"];
 for(let i=0;i<c.meshes.length;i++){
  const cm=c.meshes[i],pm=p.meshes[i],[kind,lod,refined,seed]=JSON.parse(cm.name);if(refined)continue;
  const j=pm.primitives.findIndex(q=>q.material===2);if(j<0)continue;
  const a=cm.primitives[j],b=pm.primitives[j],m=simple.includes(kind)?groundDetailMesh(kind,seed,lod):groundCluster(kind,seed,lod);
  const g=woodCharts(m,lod,kind);ok(g.tubes>0,"no wood tubes");checks+=g.checks;tubes+=g.tubes;meshes++;sideSeams+=g.side.seams.length;instances+=c.nodes.filter(n=>n.mesh===i).length;
  const oldPos=read(a.attributes.POSITION),oldColor=read(a.attributes.COLOR_0),oldIdx=read(a.indices),oldUV=read(b.attributes.TEXCOORD_0);
  const before=signature(oldPos,oldColor,oldIdx),after=[...signature(g.side.positions,g.side.colors,g.side.indices),...signature(g.cap.positions,g.cap.colors,g.cap.indices)].sort();ok(before.length===after.length,"triangle count");before.forEach((v,k)=>ok(v===after[k],"wood corner changed"));
  const oldSide=new Map(),newSide=new Map(),oldTriangles=new Map();for(let k=0;k<oldIdx.length;k+=3){const ids=oldIdx.slice(k,k+3),key=ids.map(v=>oldPos.slice(v*3,v*3+3).join(",")).join("|");oldTriangles.set(key,ids)}
  for(let k=0;k<g.side.indices.length;k+=3){const ids=g.side.indices.slice(k,k+3),key=ids.map(v=>g.side.positions.slice(v*3,v*3+3).map(Math.fround).join(",")).join("|"),old=oldTriangles.get(key);ok(!!old,"side winding");for(const v of old){const key=oldPos.slice(v*3,v*3+3).join(",");if(!oldSide.has(key))oldSide.set(key,[]);oldSide.get(key).push(oldUV.slice(v*2,v*2+2))}for(const v of ids){const key=g.side.positions.slice(v*3,v*3+3).map(Math.fround).join(",");if(!newSide.has(key))newSide.set(key,[]);newSide.get(key).push(g.side.uv.slice(v*2,v*2+2).map(Math.fround))}}
  const discontinuous=values=>values.some(uv=>uv.some((x,j)=>Math.abs(x-values[0][j]-Math.round(x-values[0][j]))>1e-5));
  for(const values of oldSide.values()){sideVertices++;if(discontinuous(values))oldDiscontinuousSideVertices++}
  for(const values of newSide.values())if(discontinuous(values))newDiscontinuousSideVertices++;
  oldWoodVertices+=oldPos.length/3;newWoodVertices+=(g.side.positions.length+g.cap.positions.length)/3;woodTriangles+=before.length;
  const ca=[],pa=[];
  for(const [q,mat] of [[g.side,2],[g.cap,3]]){const attrs={POSITION:acc(q.positions,3,5126,34962,true),NORMAL:acc(q.normals,3,5126,34962)},indices=acc(q.indices,1,5123,34963);ca.push({attributes:{...attrs,COLOR_0:acc(q.colors,3,5126,34962)},indices,material:0,mode:4});pa.push({attributes:{...attrs,TEXCOORD_0:acc(q.uv,2,5126,34962),TANGENT:acc(q.tangents,4,5126,34962)},indices,material:mat,mode:4})}
  cm.primitives.splice(j,1,...ca);pm.primitives.splice(j,1,...pa);
 }
 c.buffers.push({uri:"temporary-wood.bin",byteLength:extra.length});p.buffers=c.buffers;p.accessors=c.accessors;p.bufferViews=c.bufferViews;
 const g=compactMarketKit(c,p,[...buffers,Uint8Array.from(extra)]);g.control.asset.generator=g.pbr.asset.generator="Trail Frontier M3.5 V11c.4 wood charts";
 const submitted=d=>d.nodes.reduce((s,n)=>s+d.meshes[n.mesh].primitives.length,0);
 g.metrics={...g.metrics,sourceGeometryBytes:buffers.reduce((s,b)=>s+b.length,0),woodChecks:checks,woodMeshes:meshes,woodInstances:instances,tubes,sideSeams,oldWoodVertices,newWoodVertices,woodTriangles,sideVertices,oldDiscontinuousSideVertices,newDiscontinuousSideVertices,submissionsBefore:submitted(control),submissionsAfter:submitted(g.control)};
 ok(g.metrics.triangles===9596&&g.metrics.nodes===215&&newDiscontinuousSideVertices===0,"kit acceptance");return g;
}
