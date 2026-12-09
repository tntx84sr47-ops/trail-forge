import {marineBuildRecipe,marineConstruction,marineRepair} from './marine10-build.mjs';
import {marineGltf} from './marine01-export.mjs';
export function constructionAssets(){
 const assets=[];for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid']){
 const r=marineBuildRecipe(kind,lod);for(let stage=0;stage<5;stage++){const a=marineConstruction(r,stage,1);assets.push({name:kind+'-'+lod+'-'+r.stages[stage],mesh:a.mesh,stage,condition:1});}
 // Complete geometry is identical to MARINE-01, so no duplicate complete file.
 for(const condition of [0,.5])assets.push({name:kind+'-'+lod+'-condition-'+condition,mesh:marineRepair(r,condition,42).mesh,stage:5,condition});
 }return assets;
}
export function constructionGltf(a){const g=marineGltf(a.mesh,a.name);g.asset.generator='Trail Frontier MARINE-10 original construction presentation';g.nodes[0].extras={...g.nodes[0].extras,artOnly:true,stage:a.stage,condition:a.condition,notGameplayProgress:true};return g;}
export async function writeConstruction(out){const {mkdir,writeFile}=await import('node:fs/promises'),{join}=await import('node:path');await mkdir(out,{recursive:true});const assets=[];for(const a of constructionAssets()){const g=constructionGltf(a),file=a.name+'.gltf';await writeFile(join(out,file),JSON.stringify(g));assets.push({file,stage:a.stage,condition:a.condition,triangles:a.mesh.positions.length/9,bytes:g.buffers[0].byteLength});}await writeFile(join(out,'manifest.json'),JSON.stringify({artOnly:true,completeSource:'MARINE-01',assets},null,2)+'\n');return assets;}
if(typeof process!=='undefined'&&process.argv[1]){const {pathToFileURL}=await import('node:url');if(import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2])throw Error('usage: node marine10-export.mjs <directory>');console.log(await writeConstruction(process.argv[2]));}}
