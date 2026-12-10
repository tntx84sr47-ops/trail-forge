/** node data/art-manifest/m34-object-wear-check.mjs */
import assert from 'node:assert/strict';
import {WEAR_PROFILES,wearMask,applyLocalWear,bakeObjectWear} from './m34-object-wear.mjs';
import {bakeMaterial,SURFACES} from './m34-portable-pbr.mjs';
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++};
for(const [name,p] of Object.entries(WEAR_PROFILES)){
 for(const size of [64,128])for(const g of [0,2,4]){
  const b=bakeMaterial(p.material,size,g,42,1),a=bakeObjectWear(name,size,g,42,1);
  for(const k of ['albedo','normal','orm'])ck(a[k].every((v,i)=>v===b[k][i]),name+' new');
  const old=bakeMaterial(p.material,size,g,42,.25),w=applyLocalWear(old,name,.25),d=applyLocalWear(old,name,.25);
  for(const k of ['albedo','normal','orm']){ck(w[k].every((v,i)=>v===d[k][i]),name+' deterministic');ck(w[k].every((v,i)=>i%4!==3||v===255),name+' opaque');}
  ck(w.normal.every((v,i)=>v===old.normal[i]),name+' normals unchanged');
  ck(w.orm.every((v,i)=>i%4!==0||v===old.orm[i]),name+' AO unchanged');
  ck(w.orm.every((v,i)=>i%4!==2||SURFACES[p.material].metal===1||v===0),name+' dielectric');
  ck(w.albedo.some((v,i)=>v!==old.albedo[i]),name+' actual change');
 }
 let hot=0,cold=0,hn=0,cn=0;const n=128,base=bakeMaterial(p.material,n,4,42,.5),a=applyLocalWear(base,name,.5);
 for(let y=0;y<n;y++)for(let z=0;z<n;z++){const i=(y*n+z)*4,m=wearMask(name,(z+.5)/n,(y+.5)/n),v=Math.max(m.polish,m.abrasion),delta=Math.abs(a.orm[i+1]-base.orm[i+1])+Math.abs(a.albedo[i]-base.albedo[i]);if(v>.45){hot+=delta;hn++;}if(v<.08){cold+=delta;cn++;}}
 ck(hn>0&&cn>0&&hot/hn>cold/cn,name+' spatial localization');
}
for(const name of ['tool_grip','cloth_cuff'])for(let i=0;i<=16;i++){const a=wearMask(name,0,i/16),b=wearMask(name,1,i/16);ck(Math.abs(a.polish-b.polish)+Math.abs(a.abrasion-b.abrasion)<1e-12,name+' wrap');}
console.log('M3.4 local wear:',count,'checks passed');
