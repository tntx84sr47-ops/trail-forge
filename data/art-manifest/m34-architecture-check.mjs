/** node data/art-manifest/m34-architecture-check.mjs [new-output-directory]
 * Optional PNG export. Offline reference only, no runtime assignment.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {ARCH_TILES,architectureSample,bakeArchitectureTile} from './m34-architecture-tiles.mjs';
import {bakeMaterial} from './m34-portable-pbr.mjs';
import {png} from './m34-pbr-export.mjs';
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},rows=[];
for(const [id,p] of Object.entries(ARCH_TILES))for(const size of [64,128,256]){
 for(let i=0;i<=32;i++)for(const [u,v,a,b] of [[0,i/32,1,i/32],[i/32,0,i/32,1]])ck(JSON.stringify(architectureSample(id,u,v,size))===JSON.stringify(architectureSample(id,a,b,size)),'periodic joint');
 const a=bakeArchitectureTile(id,size,4,42,.5),b=bakeArchitectureTile(id,size,4,42,.5),base=bakeMaterial(p.material,Math.round(size*a.sourceRepeatMeters/p.meters),4,42,.5);
 let max=0;
 for(let i=0;i<a.normal.length;i+=4)max=Math.max(max,Math.abs(Math.hypot(a.normal[i]/127.5-1,a.normal[i+1]/127.5-1,a.normal[i+2]/127.5-1)-1));
 ck(max<.015,'unit normal');ck(a.orm.every((v,i)=>i%4!==2||v===0),'dielectric');
 for(const k of ['albedo','normal','orm']){
  ck(a[k].every((v,i)=>v===b[k][i]),'determinism');ck(a[k].every((v,i)=>i%4!==3||v===255),'alpha');
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const j=(y*size+x)*4,i=((y%base.size)*base.size+x%base.size)*4;ck(a.plain[k].subarray(j,j+4).every((v,l)=>v===base[k][i+l]),'exact repeat');}
 }
 ck(a.albedo.some((v,i)=>v!==a.plain.albedo[i]),'visible joint modification');
 rows.push({id,size,max,meters:a.meters,sourceRepeatMeters:a.sourceRepeatMeters});
}
console.log(JSON.stringify({checks,rows}));
const out=process.argv[2];
if(out){
 mkdirSync(out);const manifest=[];
 for(const [id,p] of Object.entries(ARCH_TILES)){
  const a=bakeArchitectureTile(id,256,4,42,.5),files={};
  for(const [variant,m] of [['plain',a.plain],['joined',a]])for(const channel of ['albedo','normal','orm']){
   const name=id+'-'+variant+'-'+channel+'.png';writeFileSync(join(out,name),png(m[channel],256,channel==='albedo'),{flag:'wx'});files[variant+'_'+channel]=name;
  }
  manifest.push({id,meters:a.meters,sourceRepeatMeters:a.sourceRepeatMeters,columns:p.columns,rows:p.rows,jointM:p.joint,files});
 }
 writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:1,size:256,condition:.5,grade:4,seed:42,uvContract:'1 UV repeat per meters of local surface; wood V is longitudinal; roof V follows slope. Repeat wrap; no extra texture fetch if replacing three existing maps. Texture-only relief.',manifest},null,2),{flag:'wx'});
}
