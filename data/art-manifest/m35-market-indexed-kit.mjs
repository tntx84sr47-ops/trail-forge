// V11c.3 exact indexed compaction for paired V11c.2 market glTFs. No runtime edits.
export function compactMarketKit(control,pbr,buffers,maxBytes=120000){
 const clone=x=>JSON.parse(JSON.stringify(x)),c=clone(control),p=clone(pbr),width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},size={5123:2,5126:4},accessors=[],views=[],chunks=[[]],copied=new Map();
 let checks=0,oldCorners=0,newVertices=0,oldVertices=0;
 const ok=(x,msg)=>{checks++;if(!x)throw Error(msg)};
 ok(Number.isSafeInteger(maxBytes)&&maxBytes>=1024,"buffer limit");
 ok(JSON.stringify(c.accessors)===JSON.stringify(p.accessors)&&JSON.stringify(c.bufferViews)===JSON.stringify(p.bufferViews)&&JSON.stringify(c.buffers)===JSON.stringify(p.buffers),"shared source");
 ok(JSON.stringify(c.nodes)===JSON.stringify(p.nodes)&&JSON.stringify(c.scenes)===JSON.stringify(p.scenes),"placement mismatch");
 ok(buffers.length===c.buffers.length&&buffers.every((b,i)=>b.length===c.buffers[i].byteLength),"source buffer sizes");
 function read(id){const a=control.accessors[id],v=control.bufferViews[a.bufferView],stride=width[a.type]*size[a.componentType],start=(v.byteOffset??0)+(a.byteOffset??0),length=a.count*stride;ok(!!stride&&!a.sparse&&!v.byteStride&&start+length<=(v.byteOffset??0)+v.byteLength&&start+length<=buffers[v.buffer].length,"unsupported accessor");return {a,v,stride,bytes:buffers[v.buffer].subarray(start,start+length)}}
 function put(src,bytes,count){let chunk=chunks.at(-1),pad=(4-chunk.length%4)%4;ok(bytes.length<=maxBytes,"view exceeds chunk");if(chunk.length+pad+bytes.length>maxBytes){chunks.push([]);chunk=chunks.at(-1);pad=0}while(pad--)chunk.push(0);const start=chunk.length;for(const b of bytes)chunk.push(b);const a={...src.a,bufferView:views.push({buffer:chunks.length-1,byteOffset:start,byteLength:bytes.length,target:src.v.target})-1,count};delete a.byteOffset;
 if(a.type==="SCALAR"&&a.componentType===5123){delete a.min;delete a.max}
 return accessors.push(a)-1}
 function copy(id){if(!copied.has(id)){const r=read(id);copied.set(id,put(r,r.bytes,r.a.count))}return copied.get(id)}
 function indices(id){const r=read(id);ok(r.a.type==="SCALAR"&&r.a.componentType===5123,"unsupported indices");const d=new DataView(r.bytes.buffer,r.bytes.byteOffset,r.bytes.length);return Array.from({length:r.a.count},(_,i)=>d.getUint16(i*2,true))}
 function row(r,i){ok(i>=0&&i<r.a.count,"index range");return r.bytes.subarray(i*r.stride,(i+1)*r.stride)}
 function tuple(rs,i){return rs.map(r=>Array.from(row(r,i)).join(",")).join("|")}
 for(let i=0;i<c.meshes.length;i++){
 const cm=c.meshes[i],pm=p.meshes[i],refined=JSON.parse(cm.name)[2];
 ok(cm.name===pm.name&&cm.primitives.length===pm.primitives.length,"mesh pair");
 for(let j=0;j<cm.primitives.length;j++){const a=cm.primitives[j],b=pm.primitives[j];ok(a.indices===b.indices&&a.mode===4&&b.mode===4,"paired primitive");
 const old=indices(a.indices);oldCorners+=old.length;
 const ids=[...new Set([...Object.values(a.attributes),...Object.values(b.attributes)])];const rs=ids.map(read);
 if(refined){for(const q of [a,b]){q.indices=copy(q.indices);for(const k of Object.keys(q.attributes))q.attributes[k]=copy(q.attributes[k])}continue}
 const n=rs[0].a.count;ok(rs.every(r=>r.a.count===n),"attribute count");oldVertices+=n;
 const unique=new Map(),representatives=[],mapped=[];
 for(const v of old){const key=tuple(rs,v);let idx=unique.get(key);if(idx===undefined){idx=representatives.length;unique.set(key,idx);representatives.push(v)}mapped.push(idx)}
 ok(representatives.length<=65536,"uint16 index overflow");newVertices+=representatives.length;
 const newIds=rs.map(r=>{const bytes=new Uint8Array(representatives.length*r.stride);representatives.forEach((v,k)=>bytes.set(row(r,v),k*r.stride));return put(r,bytes,representatives.length)});
 const ib=new Uint8Array(mapped.length*2),dv=new DataView(ib.buffer);mapped.forEach((v,k)=>dv.setUint16(k*2,v,true));const ii=put(read(a.indices),ib,mapped.length);
 // Exact corner validation from serialized output, including original winding and every vertex attribute.
 for(let k=0;k<old.length;k++){const index=dv.getUint16(k*2,true);for(let l=0;l<rs.length;l++){const r=rs[l],v=views[accessors[newIds[l]].bufferView],bytes=chunks[v.buffer],start=v.byteOffset+index*r.stride,original=row(r,old[k]);for(let n=0;n<r.stride;n++)ok(bytes[start+n]===original[n],"corner changed")}}
 for(const q of [a,b]){q.indices=ii;for(const k of Object.keys(q.attributes))q.attributes[k]=newIds[ids.indexOf(q.attributes[k])]}
 }}
 const files=Object.fromEntries(chunks.map((b,i)=>["geometry-"+i+".bin",Uint8Array.from(b)])),outBuffers=Object.entries(files).map(([uri,b])=>({uri,byteLength:b.length}));
 for(const d of [c,p]){d.accessors=accessors;d.bufferViews=views;d.buffers=outBuffers;d.asset.generator="Trail Frontier M3.5 V11c.3 exact indexed compaction"}
 for(const im of p.images??[]){if(!im.uri.startsWith("../"))im.uri="../m35-market-full-kit/"+im.uri}
 const triangles=c.nodes.reduce((n,v)=>n+c.meshes[v.mesh].primitives.reduce((s,q)=>s+accessors[q.indices].count/3,0),0);
 return {control:c,pbr:p,files,metrics:{checks,nodes:c.nodes.length,meshes:c.meshes.length,triangles,uniqueCorners:oldCorners,projectedVerticesBefore:oldVertices,projectedVerticesAfter:newVertices,geometryBefore:buffers.reduce((s,b)=>s+b.length,0),geometryAfter:outBuffers.reduce((s,b)=>s+b.byteLength,0),accessorsBefore:control.accessors.length,accessorsAfter:accessors.length,bufferSizes:outBuffers.map(b=>b.byteLength)}}
}
