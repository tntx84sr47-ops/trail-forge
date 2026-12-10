/** node data/art-manifest/m34-padding-mips-export.mjs <hero.gltf> <new-dir> [256|512]
 * PNG glTF is the base-only review copy. Explicit mip data are separate, loaded natively.
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {applyPaddingAtlas} from './m34-m36-padding-atlas.mjs';
import {buildPaddingMipChain,packPaddingMipChain} from './m34-padding-explicit-mips.mjs';
import {png} from './m34-pbr-export.mjs';
const [input,dir,sizeText='256']=process.argv.slice(2),size=Number(sizeText);
if(!input||!dir||![256,512].includes(size))throw Error('hero, new output directory and valid size required');
const eq=buildEquipment(JSON.parse(readFileSync(input,'utf8')),'lamellar','near','core-fit');
const result=applyPaddingAtlas(eq.doc,{size,encodePNG:(a,n)=>'data:image/png;base64,'+png(a,n,false).toString('base64')});
const levels=buildPaddingMipChain(result.atlas),out=resolve(dir);mkdirSync(out);
const channels={};
for(const key of ['normal','orm']){
 const packed=packPaddingMipChain(levels,key),file=key+'.rgba8';
 writeFileSync(join(out,file),packed.data,{flag:'wx'});
 if(!readFileSync(join(out,file)).equals(Buffer.from(packed.data)))throw Error('packed file roundtrip');
 channels[key]={file,bytes:packed.data.length,levels:packed.offsets};
}
writeFileSync(join(out,'base-review.gltf'),JSON.stringify(result.doc),{flag:'wx'});
writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:1,size,format:'RGBA8',colorSpace:'linear',targetMaterial:'M36 padding',mipGain:levels.map(l=>l.gain),channels,atlas:result.report,notes:'Base glTF PNG does not store explicit mips. Native review must replace padding normal/ORM with packed textures; do not regenerate mips. No production activation.'},null,2),{flag:'wx'});
console.log(JSON.stringify({size,levels:levels.length,bytes:channels.normal.bytes+channels.orm.bytes}));
