// Run: node data/art-manifest/horse-standing-shift-export.mjs <near|mid> <wind -1..1> <new-output.gltf>
import {readFileSync,writeFileSync} from 'node:fs';
import {createHorseSecondaryBaker} from './horse-secondary-bake.mjs';
import {createManeBaker} from './horse-mane-bake.mjs';
import {createHorseBodyMorph} from './horse-body-morph.mjs';
import {createHorseIdleBaker} from './horse-idle-bake.mjs';
import {createHorseReachBaker} from './horse-raised-reach.mjs';
import {createHorseWeightShift} from './horse-standing-shift.mjs';
const [lod,wind,path]=process.argv.slice(2);
if(!['near','mid'].includes(lod)||wind===undefined||wind.trim()===''||!path?.endsWith('.gltf'))throw Error('expected LOD, normalized wind and new output glTF path');
const api=createHorseSecondaryBaker(),raw=JSON.parse(readFileSync(new URL('./horse-portable-'+lod+'.gltf',import.meta.url),'utf8')),source=createHorseReachBaker(api).bake(createHorseIdleBaker(api).bake(createHorseBodyMorph(api).bake(createManeBaker(api).bake(api.bake(raw,{preset:'unmounted'}),{wind:Number(wind)})),{mounted:false}));
writeFileSync(path,JSON.stringify(createHorseWeightShift(api).bake(source)),{flag:'wx'});
