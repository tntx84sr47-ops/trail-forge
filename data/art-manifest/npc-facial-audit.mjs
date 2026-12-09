// node data/art-manifest/npc-facial-audit.mjs [--export]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {heroGltfBuilder,weldedNormals,auditPortableGltf} from './hero-portable-export.mjs';
import {npcPortraitProfiles,decodePortrait,buildNpcPortrait} from './npc-portable-identity.mjs';
import {npcAgeProfiles,ageIdentityPoint,agePortraitColor} from './npc-portable-age.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {bakeRepairedPortrait,eyeProxies,eyeSensitiveVertices} from './npc-facial-bake.mjs';
const source=JSON.parse(readFileSync(new URL('./hero-portable-head.gltf',import.meta.url),'utf8'));
const heads=[['hero',source],...npcPortraitProfiles.map(v=>[v.id,buildNpcPortrait(source,v,heroGltfBuilder,weldedNormals)]),...npcAgeProfiles.map(v=>[v.id,buildNpcPortrait(source,v,heroGltfBuilder,weldedNormals,{point:ageIdentityPoint,color:agePortraitColor})])];
const metrics=[],outputs=[],eyes=eyeProxies(source);
for(const [id,head] of heads){
 const out=bakeRepairedPortrait(head,source),a=auditPortableGltf(out.doc),r=decodePortrait(head),q=decodePortrait(out.doc),prim=head.meshes[0].primitives[0],target=out.doc.meshes[0].primitives[0],p=r(prim.attributes.POSITION),d=prim.targets.map(t=>r(t.POSITION)),e=target.targets.map(t=>q(t.POSITION)),n=target.targets.map(t=>q(t.NORMAL));
 const cert=certifyFaceMorphs(p,r(prim.indices),e);
 assert.ok(cert.certified&&cert.min>=.10&&n.every(x=>x.length===p.length&&x.every(Number.isFinite)));
 const rest=q(target.attributes.POSITION);assert.ok(p.every((x,i)=>x===rest[i]));
 const stats={id,badBefore:out.repairs.reduce((s,x)=>s+x.before.bad,0),badAfter:out.repairs.reduce((s,x)=>s+x.after.bad,0),minProjectedArea:cert.min,overlap:cert.overlap,minEnergyRatio:Math.min(...out.repairs.map(x=>x.after.energy/x.before.energy)),minPeakRatio:Math.min(...out.repairs.map(x=>x.after.peak/x.before.peak)),maxLocalCorrection:Math.max(...out.repairs.map(x=>x.after.maxChange)),addedBytes:out.doc.buffers[0].byteLength-head.buffers[0].byteLength,locked:0,proxyBefore:0,proxyAfter:0,proxyRegressions:0};
 for(let k=0;k<2;k++){
  const eye=eyes[k],locked=eyeSensitiveVertices(p,d[k],eye);stats.locked+=locked.length;for(const i of locked)for(let j=0;j<3;j++)assert.ok(Math.abs(d[k][i*3+j]-e[k][i*3+j])<1e-8);
  for(let w=0;w<=20;w++){let before=0,after=0;for(let i=0;i<p.length;i+=3){if(Math.hypot(...d[k].slice(i,i+3))<1e-5)continue;const radius=v=>Math.hypot(...eye.center.map((x,j)=>(p[i+j]+w/20*v[i+j]-x)/eye.radius[j]));before+=+(radius(d[k])<.95);after+=+(radius(e[k])<.95);}stats.proxyBefore+=before;stats.proxyAfter+=after;stats.proxyRegressions+=+(after>before);}
 }
 assert.ok(stats.badAfter===0&&stats.minEnergyRatio>.95&&stats.minPeakRatio>.95&&stats.proxyRegressions===0);
 metrics.push(stats);outputs.push({id,doc:out.doc});
}
if(process.argv.includes('--export')){const dir=new URL('./npc-repaired-generated/',import.meta.url);mkdirSync(dir,{recursive:true});for(const v of outputs)writeFileSync(new URL(v.id+'.gltf',dir),JSON.stringify(v.doc));}
console.log(JSON.stringify(metrics,null,2));
