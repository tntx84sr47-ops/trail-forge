// M3m margin experiment; diagnostic, not an approved morph export.
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,compareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {eyeProxies} from './npc-facial-bake.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=read('./hero-portable-head.gltf'),b=read('./hero-portable-head-repaired.gltf'),e=read('./hero-portable-eyes.gltf'),original=readMesh(a,0),repaired=readMesh(b,0),eyes=e.nodes.map(n=>prepareEye(readMesh(e,n.mesh,n.translation))),proxies=eyeProxies(a);
function sensitive(p,d,eye,limit){const out=[];for(let i=0;i<p.length;i+=3){if(Math.hypot(...d.slice(i,i+3))<1e-5)continue;const a=eye.center.map((x,j)=>(p[i+j]-x)/eye.radius[j]),b=eye.radius.map((x,j)=>d[i+j]/x),bb=b.reduce((s,x)=>s+x*x,0),ab=a.reduce((s,x,j)=>s+x*b[j],0),t=bb?Math.max(0,Math.min(1,-ab/bb)):0;if(Math.hypot(...a.map((x,j)=>x+t*b[j]))<limit)out.push(i/3);}return out;}
const held=Array.from({length:20},(_,i)=>[(i+.5)/20,(i+.5)/20,0]);for(const w of [.125,.375,.625,.875])for(const u of [.25,.75])held.push([w,1-w,u]);
const results=[];
for(const [margin,limit] of [[.105,1],[.11,1],[.125,1],[.13,1],[.15,1],[.2,1],[.12,.9],[.12,.95],[.12,1.025],[.12,1.05],[.12,1.10]]){
 const rs=original.d.slice(0,2).map((d,k)=>repairFaceMorph(original.p,original.ix,d,{margin,locked:sensitive(original.p,d,proxies[k],limit)})),ds=[...rs.map(x=>x.delta.map(Math.fround)),repaired.d[2]],head={...original,d:ds},cert=certifyFaceMorphs(original.p,original.ix,ds);
 if(!cert.certified){results.push({margin,limit,cert});continue;}
 const rows=compareEye(original,head,eyes);let added=0,regressed=0;for(const eye of eyes)for(const w of held){const aa=surfacePairs(original,eye,w),bb=surfacePairs(head,eye,w);added+=[...bb.pairs].filter(k=>!aa.pairs.has(k)).length;regressed+=+(bb.pairs.size>aa.pairs.size);}
 results.push({margin,limit,cert,training:rows.reduce((s,x)=>s+x.newPairs,0),held:added,heldRegressed:regressed,retainedDisplacement:rs.map(x=>x.after.energy/x.before.energy)});
}
console.log(JSON.stringify(results,null,2));
