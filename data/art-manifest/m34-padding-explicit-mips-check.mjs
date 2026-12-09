/** node data/art-manifest/m34-padding-explicit-mips-check.mjs */
import assert from 'node:assert/strict';
import {bakePaddingAtlas} from './m34-m36-padding-atlas.mjs';
import {buildPaddingMipChain,packPaddingMipChain,paddingMipGain} from './m34-padding-explicit-mips.mjs';
import {auditPaddingMips} from './m34-padding-mip-audit.mjs';
let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++};
for(const size of [256,512]){
 const atlas=bakePaddingAtlas([0,1,2,3,8,9,10,11,13,15],.5,4,42,size),levels=buildPaddingMipChain(atlas),diagnostic=auditPaddingMips(size);
 let maxErr=0;for(const l of levels){for(let i=0;i<l.normal.length;i+=4){
  const err=Math.abs(Math.hypot(l.normal[i]/127.5-1,l.normal[i+1]/127.5-1,l.normal[i+2]/127.5-1)-1);maxErr=Math.max(maxErr,err);ck(err<.015,'unit normal');ck(l.orm[i+2]===0&&l.orm[i+3]===255,'ORM');
  if(l.level>=3)ck(l.normal[i]===128&&l.normal[i+1]===128&&l.normal[i+2]===255&&l.orm[i]===255&&l.orm[i+1]===232,'neutral');
 }}
 for(const k of ['normal','orm']){ck(levels[0][k].every((v,i)=>v===atlas[k][i]),'level0');const packed=packPaddingMipChain(levels,k);ck(packed.data.length===4*(4*size*size-1)/3,'packed length');for(const l of packed.offsets)ck(packed.data.subarray(l.offset,l.offset+l.bytes).every((v,i)=>v===levels[l.level][k][i]),'roundtrip');}
 for(const l of diagnostic.levels)ck(l.maxForeign*paddingMipGain(l.level)<1e-12,'nonneutral foreign contribution');
 console.log(JSON.stringify({size,levels:levels.length,maxErr,packedBytes:packPaddingMipChain(levels,'normal').data.length*2}));
}
console.log('M34 authored mip:',checks,'assertions passed');
