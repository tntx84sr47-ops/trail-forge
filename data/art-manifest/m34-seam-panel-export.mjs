/** node data/art-manifest/m34-seam-panel-export.mjs <new-directory> [size=256] */
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {SEAM_PROFILES,bakeSeamPanel} from './m34-seam-panel.mjs';
import {png} from './m34-pbr-export.mjs';
const [dir,sizeText='256']=process.argv.slice(2),size=Number(sizeText);
if(!dir||![64,128,256,512,1024].includes(size))throw Error('output directory and supported size required');
const out=resolve(dir);mkdirSync(out,{recursive:false});
const rows=[];
for(const [id,p] of Object.entries(SEAM_PROFILES))for(const condition of [1,.5,.25]){
 const a=bakeSeamPanel(id,size,4,42,condition),prefix=id+'-c'+Math.round(condition*100),files={};
 for(const [name,map] of [['plain',a.plain],['stitched',a]])for(const channel of ['albedo','normal','orm']){
  const file=prefix+'-'+name+'-'+channel+'.png';writeFileSync(join(out,file),png(map[channel],size,channel==='albedo'),{flag:'wx'});files[name+'_'+channel]=file;
 }
 rows.push({id,condition,grade:4,dimensionsM:a.dimensionsM,threadM:p.thread,pitchM:p.pitch,fade:a.fade,files});
}
writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:1,size,seed:42,uvContract:'One rectangular physical panel per UV island, clamp-to-edge both axes. Do not apply to shared body UV or repeat sampler.',channels:'RGB albedo sRGB; tangent normal and ORM linear. Choose plain or stitched set, not both.',rows},null,2),{flag:'wx'});
console.log(rows.length,'matched comparisons;',rows.length*6,'PNG maps');
