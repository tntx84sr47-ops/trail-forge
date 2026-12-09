// Run: node data/art-manifest/horse-idle-export.mjs <near|mid> <mounted|unmounted> <wind -1..1> <new-output.gltf>
import {readFileSync,writeFileSync} from 'node:fs';
import {createHorseSecondaryBaker} from './horse-secondary-bake.mjs';
import {createManeBaker} from './horse-mane-bake.mjs';
import {createHorseBodyMorph} from './horse-body-morph.mjs';
import {createHorseIdleBaker} from './horse-idle-bake.mjs';
const [lod,preset,wind,path]=process.argv.slice(2);
if(!['near','mid'].includes(lod)||!['mounted','unmounted'].includes(preset)||wind===undefined||wind.trim()===''||!path?.endsWith('.gltf'))throw Error('expected LOD, preset, normalized wind and new output glTF path');
const api=createHorseSecondaryBaker(),raw=JSON.parse(readFileSync(new URL('./horse-portable-'+lod+'.gltf',import.meta.url),'utf8')),source=createHorseBodyMorph(api).bake(createManeBaker(api).bake(api.bake(raw,{preset}),{wind:Number(wind)}));
writeFileSync(path,JSON.stringify(createHorseIdleBaker(api).bake(source,{mounted:preset==='mounted'})),{flag:'wx'});
