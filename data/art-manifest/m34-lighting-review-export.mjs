/** node data/art-manifest/m34-lighting-review-export.mjs <new-dir> [size=96] */
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
import {REVIEW_LIGHTS,reviewSwatch} from './m34-lighting-review.mjs';
import {png} from './m34-pbr-export.mjs';
const [dir,sizeText='96']=process.argv.slice(2),size=Number(sizeText);
if(!dir||!Number.isInteger(size)||size<8||size>256)throw Error('invalid output or dimensions');
const out=resolve(dir);mkdirSync(out);const rows=[];
for(const id of Object.keys(SURFACES))for(const condition of [1,.5,.25]){
 const maps=bakeMaterial(id,256,4,42,condition);
 for(const [light,preset] of Object.entries(REVIEW_LIGHTS)){
  const rgb=reviewSwatch(maps,preset,size),rgba=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){rgba.set(rgb.subarray(i*3,i*3+3),i*4);rgba[i*4+3]=255;}
  const file=id+'-c'+Math.round(condition*100)+'-'+light+'.png';
  writeFileSync(join(out,file),png(rgba,size,true),{flag:'wx'});rows.push({id,condition,grade:4,light,file});
 }
}
writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:1,size,exposure:1,presets:REVIEW_LIGHTS,rows,notes:'Offline GGX comparison with approximate environment reflection, not Godot. Fixed exposure and geometry.'},null,2),{flag:'wx'});
console.log(rows.length,'review renders');
