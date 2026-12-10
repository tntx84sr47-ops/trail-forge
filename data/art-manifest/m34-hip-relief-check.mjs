/** node data/art-manifest/m34-hip-relief-check.mjs */
import assert from 'node:assert/strict';
import {buildHybridHipRoof} from './m34-hip-hybrid.mjs';
import {bakeHipFace} from './m34-hip-face-bake.mjs';
import {bakeHipRelief} from './m34-hip-relief-bake.mjs';
import {hipMipChain} from './m34-hip-relief-mips.mjs';
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},rows=[];
const model=buildHybridHipRoof();
for(const size of [128,256,512])for(const f of model.faces){
 const m=bakeHipRelief(model,f.index,size),old=bakeHipFace(model,f.index,size),levels=hipMipChain(m),base=levels[0];
 ck(levels.length===Math.log2(size)+1,'complete mip chain');ck(levels.at(-1).size===1,'tail');ck(m.maxSlope<=.8,'bounded residual');ck(m.edgeTexels>0,'relief present');
 let maxNormalError=0,delta=0,valid=0,partial=0,bytes=0;
 for(let i=0;i<m.valid.length;i++){
  ck(m.valid[base.owner[i]]===1,'valid dilation source');
  for(const k of ['albedo','normal','orm'])ck(base[k].subarray(i*4,i*4+4).every((v,j)=>v===m[k][base.owner[i]*4+j]),'padding copies exact texel');
  if(m.valid[i]){
   ck(base.owner[i]===i,'valid texel retained');valid++;partial+=m.coverage[i]>0&&m.coverage[i]<1?1:0;
   for(let j=0;j<3;j++)delta+=Math.abs(m.albedo[i*4+j]-old.albedo[i*4+j]);
  }
 }
 for(const [j,a] of levels.entries()){
  ck(a.size===size/2**j,'mip dimensions');
  for(const k of ['albedo','normal','orm']){ck(a[k].length===a.size*a.size*4,'map length');bytes+=a[k].length;}
  for(let i=0;i<a.normal.length;i+=4){ck(a.orm[i+2]===0&&a.orm[i+3]===255&&a.albedo[i+3]===255&&a.normal[i+3]===255,'opaque dielectric');maxNormalError=Math.max(maxNormalError,Math.abs(Math.hypot(a.normal[i]/127.5-1,a.normal[i+1]/127.5-1,a.normal[i+2]/127.5-1)-1));}
 }
 ck(maxNormalError<.015,'unit normals');
 rows.push({size,face:f.index,valid,partial,edgeTexels:m.edgeTexels,meanRGBDelta:delta/(valid*3),maxNormalError,bytes});
}
console.log(JSON.stringify({checks,rows}));
