/** node data/art-manifest/m34-seam-panel-check.mjs */
import assert from 'node:assert/strict';
import {SEAM_PROFILES,bakeSeamPanel} from './m34-seam-panel.mjs';
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++};
for(const id of Object.keys(SEAM_PROFILES)){
 for(const size of [64,128,256]){
  const a=bakeSeamPanel(id,size,4,42,.5);let maxErr=0,hot=0,changed=0;
  for(let i=0;i<a.normal.length;i+=4){maxErr=Math.max(maxErr,Math.abs(Math.hypot(a.normal[i]/127.5-1,a.normal[i+1]/127.5-1,a.normal[i+2]/127.5-1)-1));if(a.mask[i/4]>.1)hot++;if(a.albedo[i]!==a.plain.albedo[i])changed++;}
  ck(maxErr<.015,id+' normal');ck(a.orm.every((v,i)=>i%4!==2||v===0),id+' dielectric');ck(a.albedo.every((v,i)=>i%4!==3||v===255),id+' alpha');
  ck(a.mask.every(v=>v>=0&&v<=1),id+' mask');ck(a.mask[Math.floor(size/2)*size+Math.floor(size/2)]===0,id+' center');ck(size===64||changed>0,id+' effect');
  console.log(JSON.stringify({id,size,fade:a.fade,hot,changed,maxErr}));
 }
 const a=bakeSeamPanel(id,128,2,42,1),b=bakeSeamPanel(id,128,2,42,1);
 for(const k of ['albedo','normal','orm'])ck(a[k].every((v,i)=>v===b[k][i]),id+' deterministic');
}
console.log('M34 seam panels:',count,'assertions passed');
