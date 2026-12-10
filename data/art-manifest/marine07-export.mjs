import {buildMarine,buildOar} from './marine01-geometry.mjs';
import {buildFishingArt} from './marine03-fishing.mjs';
import {buildSailingHull,buildSail} from './marine04-sailing.mjs';
import {buildWreck} from './marine05-wreck.mjs';
import {marineGltf} from './marine01-export.mjs';
import {marineMaterialMesh,marineTextureMaps,marinePbrGltf} from './marine07-materials.mjs';
export const sourcePin={commit:'295b75a14c5724987c426255e020bac75a1b3641',blob:'e8f4ddad1a32a906027f8b763816547f4506ca8c',path:'data/art-manifest/m34-portable-pbr.mjs'};
export const pilotKinds=['rowboat','ferry','coastal-skiff','sloop','cargo_barrel','rope-coil','oar'];
function splitTags(m,groups){
 const rows=[];let i=0;for(const [tag,n] of Object.entries(m.tags)){const g=groups[tag];if(!g)throw Error('unmapped '+tag);let r=rows.find(x=>x.recipe===g);if(!r){r={recipe:g,mesh:{...m,positions:[],normals:[],colors:[],uv:[],tags:{},sockets:{}}};rows.push(r);}
 for(const k of ['positions','normals','colors','uv']){const stride=k==='uv'?6:9;r.mesh[k].push(...m[k].slice(i*stride,(i+n)*stride));}r.mesh.tags[tag]=n;i+=n;}
 if(i!==m.positions.length/9)throw Error('tag coverage');return rows;
}
export function marinePilot(kind,lod,surfaces,wet=0){
 if(!pilotKinds.includes(kind)||!['near','mid'].includes(lod))throw Error('unknown pilot');
 const part=(id,m,recipe,axis=[0,0,1],translation=[0,0,0],doubleSided=false,w=0)=>({id,mesh:marineMaterialMesh(m,recipe,{axis,tileMeters:surfaces[recipe].meters,wet:w}),translation,doubleSided});
 if(kind==='rowboat'||kind==='ferry')return [part(kind,buildMarine(kind,lod),'oak_longgrain',[0,0,1],[0,0,0],false,wet)];
 if(kind==='coastal-skiff')return [part(kind,buildFishingArt(kind,lod),'oak_longgrain',[0,0,1],[0,0,0],false,wet)];
 if(kind==='oar')return [part(kind,buildOar(lod),'oak_longgrain',[0,1,0])];
 if(kind==='sloop'){const m=buildSailingHull(kind,lod);return [part(kind,m,'oak_longgrain',[0,0,1],[0,0,0],false,wet),...m.rig.map(r=>part(r.id,buildSail(r,lod),'linen',[0,1,0],r.origin,true))];}
 if(kind==='rope-coil')return [part(kind,buildFishingArt(kind,lod),'linen',[0,0,1])]; // textile proxy, not twisted hemp map
 if(kind==='cargo_barrel'){const m=buildWreck(kind,lod);return splitTags(m,{staves:'oak_longgrain',lids:'oak_endgrain',bands:'forged_iron'}).map(r=>part(kind+'-'+r.recipe,r.mesh,r.recipe,[0,1,0]));}
}
export function buildPilot(kind,lod,bakeMaterial,surfaces,{size=128,wet=0,condition=.7}={}){
 const parts=marinePilot(kind,lod,surfaces,wet),maps={};for(const p of parts)if(!maps[p.mesh.recipe])maps[p.mesh.recipe]=marineTextureMaps(bakeMaterial,surfaces,p.mesh.recipe,{size,condition,wet:p.mesh.recipe==='oak_longgrain'?wet:0});
 const g=marinePbrGltf(parts,{name:kind+'-'+lod,marineGltf,maps});g.extras.m34=sourcePin;g.extras.wet=wet;g.extras.condition=condition;g.extras.triangleCount=parts.reduce((n,p)=>n+p.mesh.positions.length/9,0);return {g,parts,maps};
}
export async function writePilot(out,m34Path,size=128){
 const {readFile,mkdir,writeFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto'),{resolve,join}=await import('node:path'),{pathToFileURL}=await import('node:url');
 const source=await readFile(m34Path),hash=createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');if(hash!==sourcePin.blob)throw Error('M3.4 source mismatch '+hash);
 const {SURFACES,bakeMaterial}=await import(pathToFileURL(resolve(m34Path)).href);await mkdir(out,{recursive:true});const assets=[];
 for(const kind of pilotKinds)for(const lod of ['near','mid']){const wet=0,{g,parts}=buildPilot(kind,lod,bakeMaterial,SURFACES,{size,wet}),file=kind+'-'+lod+'.gltf';await writeFile(join(out,file),JSON.stringify(g));assets.push({file,triangles:g.extras.triangleCount,primitives:parts.length,wet});}
 for(const kind of ['rowboat','ferry','coastal-skiff','sloop']){const wet=1,{g,parts}=buildPilot(kind,'near',bakeMaterial,SURFACES,{size,wet}),file=kind+'-near-wet.gltf';await writeFile(join(out,file),JSON.stringify(g));assets.push({file,triangles:g.extras.triangleCount,primitives:parts.length,wet});}
 await writeFile(join(out,'manifest.json'),JSON.stringify({artOnly:true,sourcePin,size,assets},null,2)+'\n');return assets;
}
if(typeof process!=='undefined'&&process.argv[1]){const {pathToFileURL}=await import('node:url');if(import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2]||!process.argv[3])throw Error('usage: node marine07-export.mjs <out> <pinned-m34-portable-pbr.mjs> [64|128|256]');console.log(await writePilot(process.argv[2],process.argv[3],Number(process.argv[4]||128)));}}
