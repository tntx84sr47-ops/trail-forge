import {buildHarborProp} from './marine09-harbor.mjs';
import {harborKinds,harborLayout} from './marine09-layout.mjs';
import {marineGltf} from './marine01-export.mjs';
export function harborAssets(){return harborKinds.flatMap(kind=>['near','mid'].map(lod=>[kind+'-'+lod,buildHarborProp(kind,lod)]));}
export function harborGltf(name,m){const g=marineGltf(m,name);g.asset.generator='Trail Frontier MARINE-09 shoreline art';g.nodes[0].extras={...g.nodes[0].extras,artOnly:true,kind:m.kind,origin:'ground'};delete g.nodes[0].extras.waterline;return g;}
export async function writeHarbor(directory){
 const {mkdir,writeFile}=await import('node:fs/promises');const {join}=await import('node:path');await mkdir(directory,{recursive:true});const assets=[];
 for(const [name,m] of harborAssets()){const g=harborGltf(name,m),file=name+'.gltf';await writeFile(join(directory,file),JSON.stringify(g));assets.push({file,kind:m.kind,lod:m.lod,triangles:m.positions.length/9,bytes:g.buffers[0].byteLength,sockets:m.sockets});}
 const layouts=['ferry-landing','fisher-jetty','repair-yard'].map(k=>harborLayout(k,{x:0,z:0},{x:0,z:-5},()=>({dry:true,height:0})));
 await writeFile(join(directory,'manifest.json'),JSON.stringify({artOnly:true,units:'m',up:'+Y',forward:'+Z',assets,illustrativeFlatGroundLayouts:layouts},null,2)+'\n');return assets;
}
if(typeof process!=='undefined'&&process.argv[1]){const {pathToFileURL}=await import('node:url');if(import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2])throw Error('usage: node marine09-export.mjs <directory>');console.log(await writeHarbor(process.argv[2]));}}
