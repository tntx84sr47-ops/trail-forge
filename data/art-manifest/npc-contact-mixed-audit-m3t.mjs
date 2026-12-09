// node data/art-manifest/npc-contact-mixed-audit-m3t.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse} from './npc-eye-surface-m3l.mjs';
import {repairFaceMorph} from './npc-facial-repair.mjs';
import {jawTopology,fitJaw,jawCandidate} from './npc-jaw-hinge-m3q.mjs';
import {restoreJawArea} from './npc-jaw-area-m3q.mjs';
import {jawEdges} from './npc-jaw-strain-m3q.mjs';
import {projectJawEdges} from './npc-jaw-edge-project-m3r.mjs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {attributeContacts} from './npc-contact-attribution-m3t.mjs';
const read=f=>readMesh(JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8')),0);
const a=read('./hero-portable-head.gltf'),b=read('./hero-portable-head-repaired.gltf');
const top=jawTopology(a),fit=fitJaw(top),edges=jawEdges(top);
let q=restoreJawArea(a,jawCandidate(b,top,fit,{strength:1,rings:6,neckRings:6}),top,repairFaceMorph,{lockAnchors:true});
for(let i=0;i<3;i++){q=projectJawEdges(q,top,edges.all,{cap:6,floor:.3,passes:30});q=restoreJawArea(a,q,top,repairFaceMorph,{lockAnchors:true});}
assert.deepEqual(q.p,b.p);assert.deepEqual(q.ix,b.ix);assert.deepEqual(q.d.slice(0,2),b.d.slice(0,2));
const weights=[[.125,.875,.625],[.875,.125,.625],[.375,.625,.875],[.625,.375,.875],[.875,.875,.9375],[.9375,.5,.9375],[.5,.9375,.9375],[.25,.75,.96875],[.75,.25,.96875]];
const rows=weights.map(w=>{
 const before=scanContactCoverage(b,w,triangleContact,transverse),after=scanContactCoverage(q,w,triangleContact,transverse);
 const newPairs=[...after.pairs].filter(([k])=>!before.pairs.has(k)).length;
 const changed=[...after.pairs].filter(([k,v])=>before.pairs.has(k)&&before.pairs.get(k)!==v).length;
 const attribution=attributeContacts(q,w,scanContactCoverage,triangleContact,transverse);
 return {w,before:before.counts,after:after.counts,newPairs,changed,attribution};
});
const totals=rows.reduce((s,x)=>({before:s.before+x.before.transverse,after:s.after+x.after.transverse,newPairs:s.newPairs+x.newPairs,lidOnly:s.lidOnly+x.attribution.counts.lidOnly,jawOnly:s.jawOnly+x.attribution.counts.jawOnly,both:s.both+x.attribution.counts.both,combinedOnly:s.combinedOnly+x.attribution.counts.combinedOnly}),{before:0,after:0,newPairs:0,lidOnly:0,jawOnly:0,both:0,combinedOnly:0});
const strictPass=rows.every(x=>x.newPairs===0&&x.changed===0&&Object.values(x.after).every(v=>v===0));
console.log(JSON.stringify({rows,totals,strictPass,limitations:'Nine discrete held-out combinations; channel ablation is not continuous collision detection or a causal tissue model.'},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
