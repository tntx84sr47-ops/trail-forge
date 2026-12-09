// Reuse M3.8's seam-safe tile builder. Protect actual water triangle bounds,
// not a whole 100m WORLD chunk. Offline fixed terrain candidate only.
import {buildSeamTile,auditSeamTile,assembleGoldenTiles} from './golden-seam-tiles.mjs';
export function waterCorridorPlan(g,water,{size=10,bufferM=2,maxErrorM=.25,prior=[]}={}){
 if(!Number.isInteger(size)||size<2||(g.n-1)%size||!Number.isFinite(bufferM)||bufferM<0||bufferM>20||!Number.isFinite(maxErrorM)||maxErrorM<=0)throw Error('corridor plan');
 const n=(g.n-1)/size,span=size*g.c,wet=new Set(),fixed=new Set(prior.filter(r=>r.reason?.some(v=>v==='checkpoint'||v==='building')).map(r=>r.x+','+r.z));
 const clamp=v=>Math.max(0,Math.min(n-1,v));
 const cover=(a,b,c,d)=>{
  const x0=clamp(Math.floor((a-g.w.minX-bufferM-1e-6)/span)),x1=clamp(Math.floor((b-g.w.minX+bufferM+1e-6)/span)),z0=clamp(Math.floor((c-g.w.minZ-bufferM-1e-6)/span)),z1=clamp(Math.floor((d-g.w.minZ+bufferM+1e-6)/span));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)wet.add(x*size+','+z*size);
 };
 for(const kind of ['lake','rivers']){
  const p=water[kind].p;if(p.length%9||!p.every(Number.isFinite))throw Error('water triangles');
  for(let i=0;i<p.length;i+=9){const x=[p[i],p[i+3],p[i+6]].map(Math.fround),z=[p[i+2],p[i+5],p[i+8]].map(Math.fround);cover(Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z));}
 }
 const rows=[],choices=[size,...Array.from({length:size-1},(_,i)=>size-1-i).filter(s=>size%s===0)];
 for(let z=0;z<g.n-1;z+=size)for(let x=0;x<g.n-1;x+=size){
  const id=x+','+z,reason=[];if(wet.has(id))reason.push('water');if(fixed.has(id))reason.push('checkpoint/building');
  let chosen;
  for(const step of reason.length?[1]:choices){const t=buildSeamTile(g,x,z,size,step),a=auditSeamTile(g,t);if(a.maxErrorM<=maxErrorM+1e-9){chosen={x,z,step,reason,...a};break;}}
  if(!chosen)throw Error('no accepted corridor tile');rows.push(chosen);
 }
 const mesh=assembleGoldenTiles(g,rows,size);
 return {size,bufferM,maxErrorM,rows,mesh,waterTiles:wet.size,protectedTiles:rows.filter(r=>r.reason.length).length};
}
