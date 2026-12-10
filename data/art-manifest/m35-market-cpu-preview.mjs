// V11c.9 diagnostic CPU rasterizer of published glTF indexed primitives. Orthographic, bilinear PBR inputs; approximate lighting, no shadows/mips/GPU.
export function renderMarketMesh(doc,buffers,meshIndex,maps,settings={}){
 const size=settings.size??128,view=settings.view??[.46,.86,.29],light=settings.light??[-.48,.82,.32],sat=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);return l>1e-12?a.map(x=>x/l):[0,1,0]},sub=(a,b)=>a.map((x,i)=>x-b[i]),linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const V=unit(view),L=unit(light),R=unit(cross([0,1,0],V)),U=unit(cross(V,R)),H=unit(L.map((x,i)=>x+V[i])),read=id=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],stride=a.componentType===5126?4:2,d=new DataView(buffers[v.buffer].buffer,buffers[v.buffer].byteOffset+(v.byteOffset??0)+(a.byteOffset??0),a.count*n*stride);return Array.from({length:a.count*n},(_,i)=>stride===4?d.getFloat32(i*4,true):d.getUint16(i*2,true))};
 const mesh=doc.meshes[meshIndex];if(!mesh||!Number.isInteger(size)||size<64||size>256)throw Error("invalid preview input");
 const primitives=mesh.primitives.map(q=>({q,p:read(q.attributes.POSITION),n:read(q.attributes.NORMAL),uv:read(q.attributes.TEXCOORD_0),t:read(q.attributes.TANGENT),i:read(q.indices)}));
 const coords=primitives.flatMap(o=>Array.from({length:o.p.length/3},(_,i)=>{const v=o.p.slice(i*3,i*3+3);return [dot(v,R),dot(v,U)]}));
 const min=[0,1].map(j=>Math.min(...coords.map(v=>v[j]))),max=[0,1].map(j=>Math.max(...coords.map(v=>v[j]))),camera=settings.camera??{center:min.map((v,j)=>(v+max[j])/2),span:Math.max(...max.map((v,j)=>v-min[j]))*1.17};
 const rgba=new Uint8Array(size*size*4),depth=new Float64Array(size*size).fill(-Infinity),mask=new Uint8Array(size*size);
 for(let i=0;i<size*size;i++)rgba.set([42,43,40,255],i*4);
 function sample(map,role,u,v,repeat){
 const s=map.size,x=u*s-.5,y=v*s-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy,wrap=(x,n)=>repeat?((x%n)+n)%n:Math.max(0,Math.min(n-1,x));
 const get=(x,y,k)=>{const v=map[role][4*(wrap(y,s)*s+wrap(x,s))+k]/255;return role==="albedo"?linear(v):v};
 return [0,1,2].map(k=>(1-b)*((1-a)*get(ix,iy,k)+a*get(ix+1,iy,k))+b*((1-a)*get(ix,iy+1,k)+a*get(ix+1,iy+1,k)));
 }
 let triangles=0,culled=0;
 for(const o of primitives){const mat=doc.materials[o.q.material],tex=maps[mat.name];if(!tex)throw Error("missing material "+mat.name);
 for(let i=0;i<o.i.length;i+=3){triangles++;const ids=o.i.slice(i,i+3),p=ids.map(k=>o.p.slice(k*3,k*3+3)),face=cross(sub(p[1],p[0]),sub(p[2],p[0])),front=dot(face,V)>0;if(!front&&!mat.doubleSided){culled++;continue}
 const [A,B,C]=p.map(v=>[(dot(v,R)-camera.center[0])/camera.span*size+size/2,-(dot(v,U)-camera.center[1])/camera.span*size+size/2,dot(v,V)]);
 const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-10)continue;
 for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
 const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-9)continue;
 const j=y*size+x,z=a*A[2]+b*B[2]+c*C[2];if(z<=depth[j])continue;depth[j]=z;mask[j]=1;
 const interp=(ar,n,k)=>a*ar[ids[0]*n+k]+b*ar[ids[1]*n+k]+c*ar[ids[2]*n+k],uv=[0,1].map(k=>interp(o.uv,2,k)),repeat=doc.samplers[doc.textures[mat.pbrMetallicRoughness.baseColorTexture.index].sampler].wrapS===10497;
 let N=unit([0,1,2].map(k=>interp(o.n,3,k))),t0=[0,1,2].map(k=>interp(o.t,4,k)),T=unit(t0.map((v,k)=>v-dot(t0,N)*N[k])),Bt=cross(N,T).map(v=>v*(interp(o.t,4,3)<0?-1:1)),nm=unit(sample(tex,"normal",...uv,repeat).map(v=>2*v-1));
 N=unit(N.map((v,k)=>T[k]*nm[0]+Bt[k]*nm[1]+v*nm[2]));if(!front)N=N.map(v=>-v);
 const base=sample(tex,"albedo",...uv,repeat),[ao,rough]=sample(tex,"orm",...uv,repeat),diff=.31+.69*Math.max(0,dot(N,L)),spec=.055*(1-.6*rough)*Math.max(0,dot(N,H))**(3+44*(1-rough));
 rgba.set([...base.map(v=>Math.round(srgb(sat(v*diff*ao+spec))*255)),255],4*j);
 }
 }}
 return {size,rgba,mask,camera,triangles,culled,covered:mask.reduce((a,b)=>a+b,0)};
}
export function compareMarketMesh(a,b){
 if(a.size!==b.size)throw Error("size mismatch");let common=0,maskDifference=0,delta=0;for(let i=0;i<a.mask.length;i++){if(a.mask[i]!==b.mask[i])maskDifference++;if(a.mask[i]&&b.mask[i]){common++;for(let k=0;k<3;k++)delta+=Math.abs(a.rgba[i*4+k]-b.rgba[i*4+k])}}
 const size=a.size,rgba=new Uint8Array(size*size*8);for(let y=0;y<size;y++){rgba.set(a.rgba.subarray(y*size*4,(y+1)*size*4),y*size*8);rgba.set(b.rgba.subarray(y*size*4,(y+1)*size*4),y*size*8+size*4)}
 return {width:size*2,height:size,rgba,metrics:{trianglesBefore:a.triangles,trianglesAfter:b.triangles,coveredBefore:a.covered,coveredAfter:b.covered,maskDifference,meanVisibleRgbDelta:common?delta/(3*common):0}};
}
