// Run: node data/art-manifest/horse-secondary-export.mjs <near|mid> <mounted|unmounted> <new-output.gltf>
import {readFileSync,writeFileSync} from 'node:fs';
import {createHorseSecondaryBaker} from './horse-secondary-bake.mjs';
const [lod,preset,path]=process.argv.slice(2);
if(!['near','mid'].includes(lod)||!['mounted','unmounted'].includes(preset)||!path?.endsWith('.gltf'))throw Error('expected LOD, preset and new output .gltf path');
const source=JSON.parse(readFileSync(new URL('./horse-portable-'+lod+'.gltf',import.meta.url),'utf8'));
writeFileSync(path,JSON.stringify(createHorseSecondaryBaker().bake(source,{preset})),{flag:'wx'});
