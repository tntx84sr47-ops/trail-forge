// V11c portable matched asset-only comparison, no terrain/lighting/scene ownership.
// Both files share one binary and exact placement matrices. Textures on refined
// roots/leaves only; other families retain their vertex-color material.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {prepareRefinedGround} from "./m35-refined-surface.mjs";
import {vertexNormals} from "./m35-ground-cluster-gltf.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
const simple=["stone","root","twig","leaf","needle"],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function buildBenchDetailKit(audit){
 const r=audit?.results?.[0];if(!audit.diagnosticOnly||audit.results.length!==1||!r||!Array.isArray(r.placements)||!Array.isArray(r.position)||r.position.length!==2||!r.position.every(Number.isFinite)||!Number.isFinite(r.sampledHeight))throw Error("invalid bench audit");
 const origin=[r.position[0],r.sampledHeight,r.position[1]],bytes=[],cache=new Map(),ids=new Set();
 const base={asset:{version:"2.0",generator:"Trail Frontier M3.5 V11c"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[{name:"vertex color closed",doubleSided:false,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.88}},{name:"vertex color open",doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.88}}],accessors:[],bufferViews:[],buffers:[],extras:{diagnosticOnly:true,worldOrigin:origin,benchmark:r.name,source:audit.source??null}};
 const texturedMeshes=[],materials=[],images=[],textures=[],samplers=[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497},{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];
 for(const [i,kind] of ["bark","endgrain","dry_leaf"].entries()){
  const tex={};for(const role of ["albedo","normal","orm"]){const source=images.push({uri:"../m35-textured-detail/m35-detail-"+kind+"-"+role+".png"})-1;tex[role]=textures.push({source,sampler:i===0?0:1})-1;}
  materials.push({name:kind,doubleSided:kind==="dry_leaf",pbrMetallicRoughness:{baseColorTexture:{index:tex.albedo},metallicRoughnessTexture:{index:tex.orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:tex.normal},occlusionTexture:{index:tex.orm}});
 }
 function acc(values,n,type,target,bounds=false){
  if(values.length%n||values.some(v=>!Number.isFinite(v)||(type===5123&&(!Number.isInteger(v)||v<0||v>65535))))throw Error("invalid accessor");
  while(bytes.length%4)bytes.push(0);const offset=bytes.length,b=new ArrayBuffer(values.length*(type===5126?4:2)),dv=new DataView(b);
  values.forEach((v,i)=>type===5126?dv.setFloat32(i*4,v,true):dv.setUint16(i*2,v,true));for(const v of new Uint8Array(b))bytes.push(v);
  const bufferView=base.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,target})-1,a={bufferView,componentType:type,count:values.length/n,type:n===1?"SCALAR":"VEC"+n};
  if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((v,i)=>{v=type===5126?Math.fround(v):v;const j=i%n;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v);});}
  return base.accessors.push(a)-1;
 }
 let tris=0,texturedInstances=0,uniqueTris=0,uniqueVertices=0;
 for(const p of r.placements){
  if(typeof p.id!=="string"||ids.has(p.id)||!Array.isArray(p.position)||p.position.length!==3||!p.position.every(Number.isFinite)||!Number.isFinite(p.scale)||p.scale<=0||!Array.isArray(p.basis)||p.basis.length!==3||p.basis.some(v=>!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)||Math.abs(Math.hypot(...v)-1)>1e-8)||Math.abs(dot(cross(p.basis[0],p.basis[1]),p.basis[2])-1)>1e-8)throw Error("invalid placement");
  ids.add(p.id);
  const key=JSON.stringify([p.kind,p.meshLod,p.refined,p.meshSeed]);let item=cache.get(key);
  if(!item){
   const m=p.refined?prepareRefinedGround(p.kind,p.meshSeed,p.meshLod):simple.includes(p.kind)?groundDetailMesh(p.kind,p.meshSeed,p.meshLod):groundCluster(p.kind,p.meshSeed,p.meshLod);
   const pos=acc(m.positions,3,5126,34962,true),normal=acc(m.normals??vertexNormals(m),3,5126,34962),color=acc(m.colors,3,5126,34962),attributes={POSITION:pos,NORMAL:normal,COLOR_0:color};
   const indices=acc(m.indices,1,5123,34963),plain={name:key,primitives:[{attributes,indices,material:m.doubleSided?1:0,mode:4}]};
   let textured=plain;
   if(p.refined){const t=detailTangents(m);if(t.degenerate||t.fallback)throw Error("invalid tangent frame");
    const a={POSITION:pos,NORMAL:normal,TEXCOORD_0:acc(m.uv,2,5126,34962),TANGENT:acc(t.tangents,4,5126,34962)};
    const primitive=(indices,material)=>({attributes:a,indices:acc(indices,1,5123,34963),material,mode:4});
    textured={name:key,primitives:[primitive(m.sideIndices,p.kind==="root_fan"?2:4)]};if(m.capIndices.length)textured.primitives.push(primitive(m.capIndices,3));
   }
   const index=base.meshes.push(plain)-1;texturedMeshes.push(textured);item={index,triangles:m.indices.length/3};cache.set(key,item);uniqueTris+=item.triangles;uniqueVertices+=m.positions.length/3;
  }
  if(item.triangles!==p.triangles)throw Error("placement triangle mismatch");
  const matrix=[...p.basis.flatMap(v=>[...v.map(k=>k*p.scale),0]),...p.position.map((v,i)=>v-origin[i]),1];
  base.scenes[0].nodes.push(base.nodes.push({name:p.id,mesh:item.index,matrix,extras:{desiredTier:p.desiredTier,actualTier:p.actualTier}})-1);
  tris+=item.triangles;if(p.refined)texturedInstances++;
 }
 if(tris!==r.triangles.reduce((a,b)=>a+b,0)||base.nodes.length!==r.selected)throw Error("audit total mismatch");
 while(bytes.length%4)bytes.push(0);base.buffers.push({byteLength:bytes.length,uri:"geometry.bin"});
 const pbr={...base,meshes:texturedMeshes,materials:[...base.materials,...materials],images,textures,samplers};
 return {control:base,pbr,binary:Uint8Array.from(bytes),metrics:{nodes:base.nodes.length,uniqueMeshes:cache.size,triangles:tris,texturedInstances,uniqueTriangles:uniqueTris,uniqueVertices,geometryBytes:bytes.length}};
}
