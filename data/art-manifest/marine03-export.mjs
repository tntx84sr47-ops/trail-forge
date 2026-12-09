import {buildFishingArt} from './marine03-fishing.mjs';
import {marineGltf} from './marine01-export.mjs';
export const fishingKinds=['lake-skiff','coastal-skiff','creel','fish-crate','net-bundle','rope-coil','lantern','float-line'];
// Gear is removable; net/float-line are alternate bow loadouts, not piled together.
// No claim of collision, capacity, inventory or emissive lamp behavior.
export function fishingLoadout(kind,mode='net'){
 if(!['lake-skiff','coastal-skiff'].includes(kind)||!['net','line','empty'].includes(mode))throw Error('loadout');
 const m=buildFishingArt(kind,'near');
 if(mode==='empty')return [];
 return [['fish-crate','crate'],['creel','creel'],['lantern','lantern'],[mode==='net'?'net-bundle':'float-line',mode==='net'?'net':'floatLine']].map(([asset,socket])=>({asset,socket,translation:m.sockets[socket]}));
}
export function fishingAssets(){return fishingKinds.flatMap(kind=>['near','mid'].map(lod=>[kind+'-'+lod,buildFishingArt(kind,lod)]));}
export function fishingGltf(name,m){const g=marineGltf(m,name);g.asset.generator='Trail Frontier MARINE-03 original portable art';g.nodes[0].extras={...g.nodes[0].extras,artOnly:true,kind:m.kind};return g;}
export async function writeFishing(directory){const {mkdir,writeFile}=await import('node:fs/promises');const {join}=await import('node:path');await mkdir(directory,{recursive:true});const assets=[];for(const [name,m] of fishingAssets()){const g=fishingGltf(name,m),file=name+'.gltf';await writeFile(join(directory,file),JSON.stringify(g));assets.push({file,kind:m.kind,lod:m.lod,triangles:m.positions.length/9,byteLength:g.buffers[0].byteLength,sockets:m.sockets});}const loadouts=Object.fromEntries(fishingKinds.slice(0,2).map(k=>[k,Object.fromEntries(['net','line','empty'].map(m=>[m,fishingLoadout(k,m)]))]));await writeFile(join(directory,'manifest.json'),JSON.stringify({schema:1,artOnly:true,units:'m',up:'+Y',forward:'+Z',waterline:0,assets,loadouts},null,2)+'\n');return assets;}
if(typeof process!=='undefined'&&process.argv[1]){const {pathToFileURL}=await import('node:url');if(import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2])throw Error('usage: node marine03-export.mjs <output-dir>');console.log(await writeFishing(process.argv[2]));}}
