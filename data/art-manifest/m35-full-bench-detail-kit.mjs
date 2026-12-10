// V11c.2 extend the matched kit without altering audited triangles or transforms.
// Dominant-face planar UVs are a diagnostic fallback, not seamless authored unwrap.
import {buildBenchDetailKit} from "./m35-bench-detail-kit.mjs";
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {vertexNormals} from "./m35-ground-cluster-gltf.mjs";
import {LITTER_MATERIALS,bakeLitterMaterial} from "./m35-litter-material.mjs";
import {detailPng} from "./m35-textured-detail-gltf.mjs";
const simple=["stone","root","twig","leaf","needle"],material={stone:5,root:2,twig:2,needle:6,leaf:7},period={stone:.12,root:.20,twig:.08,needle:.06,leaf:.08};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const n=Math.hypot(...v);if(n<1e-12)throw Error("degenerate tangent");return v.map(x=>x/n);};
export function projectLitterMesh(m,kind){
 const normals=vertexNormals(m),groups=new Map(),parts=m.parts??[{type:kind,startVertex:0,vertexCount:m.positions.length/3,indexCount:m.indices.length}];let offset=0;
 for(const part of parts){
  const mat=material[part.type],tile=period[part.type];if(!tile)throw Error("unknown part");
  if(!groups.has(mat))groups.set(mat,{material:mat,positions:[],normals:[],colors:[],uv:[],tangents:[],indices:[]});
  const g=groups.get(mat);
  for(let i=offset;i<offset+part.indexCount;i+=3){
   const ids=m.indices.slice(i,i+3);if(ids.some(v=>v<part.startVertex||v>=part.startVertex+part.vertexCount))throw Error("cross part index");
   const p=ids.map(j=>m.positions.slice(j*3,j*3+3)),a=p[1].map((v,j)=>v-p[0][j]),b=p[2].map((v,j)=>v-p[0][j]),face=cross(a,b);
   const axis=[0,1,2].sort((i,j)=>Math.abs(face[j])-Math.abs(face[i])||i-j)[0],u=(axis+1)%3,v=(axis+2)%3,eu=[0,0,0],ev=[0,0,0];eu[u]=1;ev[v]=1;
   for(let k=0;k<3;k++){
    const j=ids[k],N=normals.slice(j*3,j*3+3);let t=eu.map((v,i)=>v-N[i]*dot(eu,N));
    if(Math.hypot(...t)<1e-8)t=cross(ev,N);
    t=unit(t);g.indices.push(g.positions.length/3);g.positions.push(...p[k]);g.normals.push(...N);g.colors.push(...m.colors.slice(j*3,j*3+3));g.uv.push(p[k][u]/tile,p[k][v]/tile);g.tangents.push(...t,dot(cross(N,t),ev)<0?-1:1);
   }
  }
  offset+=part.indexCount;
 }
 if(offset!==m.indices.length)throw Error("part count mismatch");
 return [...groups.values()].sort((a,b)=>a.material-b.material);
}
export function buildFullBenchDetailKit(audit){
 const g=buildBenchDetailKit(audit),{control:c,pbr:p}=g,bytes=Array.from(g.binary),files={};
 // New repeating textures, shared by the material families. Existing bark and
 // refined leaf maps remain linked through V11c.
 for(const kind of LITTER_MATERIALS){
  const maps=bakeLitterMaterial(kind),tex={};
  for(const role of ["albedo","normal","orm"]){const uri="m35-"+kind+"-"+role+".png";files[uri]=detailPng(maps.size,maps.size,maps[role],role==="albedo");const source=p.images.push({uri})-1;tex[role]=p.textures.push({source,sampler:0})-1;}
  p.materials.push({name:kind,doubleSided:kind!=="limestone",pbrMetallicRoughness:{baseColorTexture:{index:tex.albedo},metallicRoughnessTexture:{index:tex.orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:tex.normal},occlusionTexture:{index:tex.orm}});
 }
 function acc(values,n,type,target,bounds=false){
  while(bytes.length%4)bytes.push(0);const offset=bytes.length,b=new ArrayBuffer(values.length*(type===5126?4:2)),d=new DataView(b);
  values.forEach((v,i)=>{if(!Number.isFinite(v)||type===5123&&(!Number.isInteger(v)||v<0||v>65535))throw Error("bad accessor");if(type===5126)d.setFloat32(i*4,v,true);else d.setUint16(i*2,v,true);});for(const v of new Uint8Array(b))bytes.push(v);
  const bufferView=c.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,target})-1,a={bufferView,componentType:type,count:values.length/n,type:n===1?"SCALAR":"VEC"+n};
  if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((v,i)=>{v=Math.fround(v);const j=i%n;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v);});}
  return c.accessors.push(a)-1;
 }
 let projectedMeshes=0,projectedVertices=0;
 for(let i=0;i<c.meshes.length;i++){
  const [kind,lod,refined,seed]=JSON.parse(c.meshes[i].name);if(refined)continue;
  const m=simple.includes(kind)?groundDetailMesh(kind,seed,lod):groundCluster(kind,seed,lod),groups=projectLitterMesh(m,kind),control=[],pbr=[];
  for(const q of groups){
   const attrs={POSITION:acc(q.positions,3,5126,34962,true),NORMAL:acc(q.normals,3,5126,34962)},indices=acc(q.indices,1,5123,34963);
   control.push({attributes:{...attrs,COLOR_0:acc(q.colors,3,5126,34962)},indices,material:p.materials[q.material].doubleSided?1:0,mode:4});
   pbr.push({attributes:{...attrs,TEXCOORD_0:acc(q.uv,2,5126,34962),TANGENT:acc(q.tangents,4,5126,34962)},indices,material:q.material,mode:4});projectedVertices+=q.positions.length/3;
  }
  c.meshes[i]={name:c.meshes[i].name,primitives:control};p.meshes[i]={name:p.meshes[i].name,primitives:pbr};projectedMeshes++;
 }
 // For refined meshes also match primitive splits in the control.
 for(let i=0;i<c.meshes.length;i++)if(JSON.parse(c.meshes[i].name)[2]){
  const attrs=c.meshes[i].primitives[0].attributes;c.meshes[i].primitives=p.meshes[i].primitives.map(q=>({attributes:attrs,indices:q.indices,material:p.materials[q.material].doubleSided?1:0,mode:4}));
 }
 // Old accessors are retained for reproducible shared-buffer construction; some unused.
 while(bytes.length%4)bytes.push(0);c.buffers[0].byteLength=bytes.length;
 const draws=c.nodes.reduce((s,n)=>s+c.meshes[n.mesh].primitives.length,0);
 return {control:c,pbr:p,binary:Uint8Array.from(bytes),files,metrics:{...g.metrics,previousGeometryBytes:g.binary.length,geometryBytes:bytes.length,texturedInstances:c.nodes.length,projectedMeshes,projectedVertices,primitiveSubmissions:draws,addedTextureBytes:Object.values(files).reduce((s,v)=>s+v.length,0)}};
}
