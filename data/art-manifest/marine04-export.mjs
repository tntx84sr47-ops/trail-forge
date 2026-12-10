import {buildSailingHull,buildSail} from './marine04-sailing.mjs';
import {marineGltf} from './marine01-export.mjs';
export const sailingKinds=['sloop','schooner','brig'];
// Hull coordinates are vessel-local. Cloth vertices are relative to their origin;
// the combined scene translates each sail exactly once, never bakes the offset twice.
export function sailingGltf(kind,lod,wind=.65,reef=0){
 const hull=buildSailingHull(kind,lod),base=marineGltf(hull,kind+'-'+lod),materials=[...base.materials];
 const meshes=[...base.meshes],buffers=[...base.buffers],bufferViews=[...base.bufferViews],accessors=[...base.accessors];
 const nodes=[...base.nodes],root=nodes[0];root.extras={...root.extras,artOnly:true,kind,waterline:0,units:'m',up:'+Y',forward:'+Z',wind,reef};
 let clothMat=null;const parts=[{id:'hull',triangles:hull.positions.length/9}];
 for(const r of hull.rig){
  const sail=buildSail(r,lod,wind,reef),g=marineGltf(sail,r.id),bi=buffers.length,vi=bufferViews.length,ai=accessors.length,mi=meshes.length,ni=nodes.length;
  buffers.push(...g.buffers);bufferViews.push(...g.bufferViews.map(v=>({...v,buffer:v.buffer+bi})));accessors.push(...g.accessors.map(a=>({...a,bufferView:a.bufferView+vi})));
  if(clothMat===null){clothMat=materials.length;materials.push({...g.materials[0],name:'Sailcloth / linear vertex colors',doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.97}});}
  meshes.push({name:r.id,primitives:g.meshes[0].primitives.map(p=>({...p,material:clothMat,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,v+ai]))}))});
  nodes.push({name:r.id,mesh:mi,translation:r.origin,extras:{cloth:true,rig:r,mast:r.mast,artOnly:true}});root.children.push(ni);parts.push({id:r.id,triangles:sail.positions.length/9});
 }
 return {...base,asset:{...base.asset,generator:'Trail Frontier MARINE-04 original sailing art'},nodes,meshes,buffers,bufferViews,accessors,materials,extras:{artOnly:true,parts,triangleCount:parts.reduce((s,p)=>s+p.triangles,0)}};
}
export async function writeSailing(directory){
 const {mkdir,writeFile}=await import('node:fs/promises');const {join}=await import('node:path');await mkdir(directory,{recursive:true});const assets=[];
 for(const kind of sailingKinds)for(const lod of ['near','mid']){const gltf=sailingGltf(kind,lod),file=kind+'-'+lod+'.gltf';await writeFile(join(directory,file),JSON.stringify(gltf));assets.push({file,kind,lod,triangles:gltf.extras.triangleCount,byteLength:gltf.buffers.reduce((s,b)=>s+b.byteLength,0),parts:gltf.extras.parts,sockets:buildSailingHull(kind,lod).sockets});}
 await writeFile(join(directory,'manifest.json'),JSON.stringify({schema:1,artOnly:true,units:'m',up:'+Y',forward:'+Z',waterline:0,assets},null,2)+'\n');return assets;
}
if(typeof process!=='undefined'&&process.argv[1]){const {pathToFileURL}=await import('node:url');if(import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2])throw Error('usage: node marine04-export.mjs <output-dir>');console.log(await writeSailing(process.argv[2]));}}
