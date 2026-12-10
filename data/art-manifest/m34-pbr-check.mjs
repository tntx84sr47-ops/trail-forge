/** Regression tests: node data/art-manifest/m34-pbr-check.mjs */
import assert from 'node:assert/strict';
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
let count=0;const check=(v,label)=>{assert.ok(v,label);count++};
for(const [id,s] of Object.entries(SURFACES))for(const grade of [0,2,4]){
 const a=bakeMaterial(id,64,grade),b=bakeMaterial(id,64,grade);
 for(const k of ['albedo','normal','orm']){
  check(a[k].length===64*64*4,id+' size');
  check(a[k].every((v,i)=>v===b[k][i]),id+' deterministic');
  check(a[k].every((v,i)=>i%4!==3||v===255),id+' opaque');
 }
 check(a.normal.every((v,i)=>i%4!==2||v>=127),id+' upper hemisphere');
 check(a.orm.every((v,i)=>i%4!==2||s.metal!==0||v===0),id+' dielectric');
 let min=1,max=0;
 for(let i=0;i<a.normal.length;i+=4){const l=Math.hypot(a.normal[i]/127.5-1,a.normal[i+1]/127.5-1,a.normal[i+2]/127.5-1);min=Math.min(min,l);max=Math.max(max,l);}
 check(min>.985&&max<1.015,id+' unit normal');
}
for(const id of Object.keys(SURFACES)){
 const a=bakeMaterial(id,64,0),b=bakeMaterial(id,64,4);
 check(a.albedo.some((v,i)=>v!==b.albedo[i]),id+' grade difference');
}
console.log('M3.4',count,'checks passed');
