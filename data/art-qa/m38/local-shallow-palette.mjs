// Separate static colour review, not actual transparency or refraction.
// Reuse the existing optical attenuation constants and local bank palette.
// Underlying terrain is the full-resolution protected source lattice.
import {WATER_OPTICS} from './water-column-optics.mjs';
import {createBankLookup,bankTerrainColor} from './local-bank-palette.mjs';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function shallowBodyColor(bottom,depth,turbidity=.12){
 if(!Array.isArray(bottom)||bottom.length!==3||bottom.some(v=>!Number.isFinite(v)||v<0||v>1)||!Number.isFinite(depth)||depth<0||!Number.isFinite(turbidity)||turbidity<0||turbidity>1)throw Error('shallow body inputs');
 const T=WATER_OPTICS.absorption.map(k=>Math.exp(-k*(1+2*turbidity)*Math.min(depth,WATER_OPTICS.maxPathM)));
 return bottom.map((v,i)=>Math.fround(clamp(v*T[i]+WATER_OPTICS.scatter[i]*(1-T[i]))));
}
export function localShallowPalette(g,water,{turbidity=.12}={}){
 const lookup=createBankLookup(water),bed=new Map(),shared=new Map(),out={},stats={records:0,unique:0,changed:0,shallow:0,deep:0,deepChanged:0,maxDepthErrorM:0,maxColorDelta:0};
 function vertex(i,j){
  const key=i+','+j;if(!bed.has(key)){
   const p=[g.w.minX+i*g.c,Math.fround(g.at(i,j)),g.w.minZ+j*g.c];
   bed.set(key,{h:p[1],color:bankTerrainColor(g,p,g.normal(i,j),lookup).color});
  }return bed.get(key);
 }
 function at(x,z){
  const f=clamp((x-g.w.minX)/g.c,0,g.n-1),k=clamp((z-g.w.minZ)/g.c,0,g.n-1),i=Math.min(g.n-2,Math.floor(f)),j=Math.min(g.n-2,Math.floor(k)),u=f-i,v=k-j;
  const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1),rows=u+v<=1?[a,b,c]:[d,c,b],weights=u+v<=1?[1-u-v,u,v]:[u+v-1,1-u,1-v];
  return {h:rows.reduce((s,r,i)=>s+r.h*weights[i],0),color:[0,1,2].map(k=>rows.reduce((s,r,i)=>s+r.color[k]*weights[i],0))};
 }
 for(const kind of ['lake','rivers']){
  const m=water[kind],col=[];
  for(let i=0;i<m.p.length/3;i++){
   const p=m.p.slice(i*3,i*3+3).map(Math.fround),key=p.join(',');let r=shared.get(key);
   if(!r){const b=at(p[0],p[2]),depth=Math.max(0,p[1]-.03-b.h);const body=shallowBodyColor(b.color,depth,turbidity),original=m.col.slice(i*3,i*3+3),weight=.65*(1-smooth(.12,1.2,depth));r={depth,color:original.map((v,k)=>Math.fround(v+(body[k]-v)*weight))};shared.set(key,r);}
   stats.records++;if(r.depth<.35)stats.shallow++;if(r.depth>=2)stats.deep++;
   stats.maxDepthErrorM=Math.max(stats.maxDepthErrorM,Math.abs(r.depth-m.depth[i]));
   const delta=Math.hypot(...r.color.map((v,k)=>v-m.col[i*3+k]));if(delta>1e-6){stats.changed++;if(r.depth>=2)stats.deepChanged++;}stats.maxColorDelta=Math.max(stats.maxColorDelta,delta);col.push(...r.color);
  }
  out[kind]={...m,col};
 }
 stats.unique=shared.size;stats.bedVertices=bed.size;
 return {...out,stats};
}
