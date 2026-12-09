/** Reproducible CPU comparison of hybrid roof profiles against full Edge.
 * node data/art-manifest/m34-hip-profile-check.mjs
 * Fixed orthographic views, no cast shadows or GPU equivalence claim.
 */
import assert from 'node:assert/strict';
import {buildHipRoof} from './m34-hip-roof.mjs';
import {buildHybridHipRoof} from './m34-hip-hybrid.mjs';
import {bakeHipReviewProfile} from './m34-hip-review-profiles.mjs';
import {bakeMaterial} from './m34-portable-pbr.mjs';
import {rasterSlate} from './m34-slate-roof-visibility.mjs';
import {REVIEW_LIGHTS,shadeMaterial,linearSRGB,toneReview} from './m34-lighting-review.mjs';
const norm=a=>a.map(v=>v/Math.hypot(...a));
const configs=['old','strong','smooth','mild','medium','soft-gap'];
export const PROFILE_CASES=[
 {view:[1,1.25,1.5],zoom:1,light:'noon',split:'tune'},
 {view:[1,.65,1],zoom:3,light:'noon',split:'tune'},
 {view:[-1,1,1.3],zoom:1,light:'dawn',split:'tune'},
 {view:[1,.8,-1],zoom:1,light:'overcast',split:'tune'},
 {view:[-1,.65,-1],zoom:1,light:'dusk',split:'tune'},
 {view:[.25,1.4,-1],zoom:1,light:'noon',split:'holdout'},
 {view:[-1,.5,.4],zoom:2,light:'overcast',split:'holdout'},
 {view:[.8,.75,-.3],zoom:1,light:'dawn',split:'holdout'},
 {view:[-.4,1,-.8],zoom:2,light:'dusk',split:'holdout'}
];
export function shadeHipHit(a,map,V,L){
 const face=a.material.startsWith('slate_face_'),[u,v]=a.uv,coord=t=>face?Math.max(0,Math.min(map.size-1,Math.floor(t*map.size))):Math.floor((t-Math.floor(t))*map.size),k=(coord(v)*map.size+coord(u))*4;
 const nn=Array.from(map.normal.subarray(k,k+3),v=>v/127.5-1),n=norm(a.N.map((v,j)=>v*nn[2]+a.T[j]*nn[0]+a.B[j]*nn[1])),base=Array.from(map.albedo.subarray(k,k+3),v=>linearSRGB(v/255));
 return toneReview(shadeMaterial({base,normal:n,view:V,roughness:map.orm[k+1]/255,metallic:0,ao:map.orm[k]/255},L));
}
export function auditHipProfiles({seed=42,size=256,cases=PROFILE_CASES,profiles=configs}={}){
 const model=buildHybridHipRoof({seed}),full=buildHipRoof({seed}),base=bakeMaterial('slate',256,4,42,.5);
 const maps=profiles.map(p=>model.faces.map(f=>bakeHipReviewProfile(model,f.index,size,p).map));
 const rows=[];
 for(const v of cases){
  const opts={center:v.zoom>1?[1.1,3.9,1.45]:[0,3.85,0],span:10};
  const a=rasterSlate(full,v.view,128,v.zoom,opts),b=rasterSlate(model,v.view,128,v.zoom,opts),L=REVIEW_LIGHTS[v.light],errors=profiles.map(()=>0);let n=0;
  for(let i=0;i<a.hits.length;i++){
   const p=a.hits[i],q=b.hits[i];if(!p||!q?.material.startsWith('slate_face_'))continue;
   n++;const ref=shadeHipHit(p,base,a.view,L),f=Number(q.material.split('_').at(-1));
   for(let k=0;k<maps.length;k++){const rgb=shadeHipHit(q,maps[k][f],b.view,L);errors[k]+=rgb.reduce((s,v,j)=>s+Math.abs(v-ref[j]),0);}
  }
  rows.push({...v,pixels:n,mae:Object.fromEntries(profiles.map((c,i)=>[c,errors[i]/(n*3)]))});
 }
 return rows;
}
export function checkHipProfiles(){
 let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++};
 const rows=auditHipProfiles(),holdout=auditHipProfiles({seed:2026,size:512,cases:PROFILE_CASES.filter(v=>v.split==='holdout'),profiles:['old','smooth','mild']});
 for(const row of [...rows,...holdout]){ck(row.pixels>0,'sample coverage');ck(Object.values(row.mae).every(Number.isFinite),'finite metrics');}
 const summarize=(rows,profiles)=>Object.fromEntries(profiles.map(p=>[p,rows.reduce((s,r)=>s+r.mae[p],0)/rows.length]));
 return {checks,rows,holdout,means:{tune:summarize(rows.filter(v=>v.split==='tune'),configs),holdout:summarize(rows.filter(v=>v.split==='holdout'),configs),seed2026:summarize(holdout,['old','smooth','mild'])}};
}

console.log(JSON.stringify(checkHipProfiles()));
