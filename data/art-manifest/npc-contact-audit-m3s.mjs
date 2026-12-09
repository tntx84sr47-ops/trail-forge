// node data/art-manifest/npc-contact-audit-m3s.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {readMesh,transverse} from './npc-eye-surface-m3l.mjs';
const A=[[0,0,0],[2,0,0],[0,2,0]];
const fixtures=[
 ['inside',[[.2,.2,0],[.8,.2,0],[.2,.8,0]],'coplanar-area'],
 ['identical',A,'coplanar-area'],
 ['away',[[2,2,0],[3,2,0],[2,3,0]],'none'],
 ['edge',[[0,0,0],[2,0,0],[1,-1,0]],'coplanar-boundary'],
 ['vertex',[[2,0,0],[3,0,0],[2,-1,0]],'coplanar-boundary'],
 ['parallel gap',[[0,0,.01],[2,0,.01],[0,2,.01]],'none'],
 ['crossing',[[.5,.5,-1],[.5,.5,1],[1,.5,0]],'noncoplanar-contact'],
 ['noncoplanar vertex',[[0,0,0],[-1,0,1],[0,-1,1]],'noncoplanar-contact'],
 ['noncoplanar miss',[[3,3,-1],[3,3,1],[4,3,0]],'none'],
 ['degenerate',[[0,0,0],[1,0,0],[2,0,0]],'degenerate']
];
let assertions=0;
for(const [id,b,expected] of fixtures)for(const swap of [false,true])for(const rev of [false,true])for(const shift of [0,100]){
 const tr=t=>(rev?t.slice().reverse():t).map(p=>p.map(v=>v+shift));
 assert.equal(triangleContact(tr(swap?b:A),tr(swap?A:b)),expected,id);assertions++;
}
const read=f=>readMesh(JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8')),0);
const a=read('./hero-portable-head.gltf'),b=read('./hero-portable-head-repaired.gltf');
assert.deepEqual(a.p,b.p);assert.deepEqual(a.ix,b.ix);
const rows=[];
for(const weights of [[0,0,0],[0,0,.5],[0,0,1],[1,1,1]]){
 const x=scanContactCoverage(a,weights,triangleContact,transverse),y=scanContactCoverage(b,weights,triangleContact,transverse);
 const added=[...y.pairs].filter(([k,v])=>!x.pairs.has(k)&&v!=='degeneratePairs');
 const changed=[...y.pairs].filter(([k,v])=>x.pairs.has(k)&&x.pairs.get(k)!==v);
 const degenerate=y.counts.degeneratePairs;
 rows.push({weights,before:x.counts,after:y.counts,tested:[x.tested,y.tested],added:added.length,changed:changed.length,degenerate,addedWitnesses:added.slice(0,8)});
}
const strictPass=rows.every(row=>row.added===0&&row.changed===0&&row.degenerate===0);
console.log(JSON.stringify({assertions,triangles:a.ix.length/3,rows,strictPass,limitations:'Four discrete weights; nonadjacent pairs only; tolerance-based, not continuous collision certification.'},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
