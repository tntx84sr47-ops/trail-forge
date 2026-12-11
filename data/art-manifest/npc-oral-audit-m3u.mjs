// node data/art-manifest/npc-oral-audit-m3u.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse} from './npc-eye-surface-m3l.mjs';
import {repairFaceMorph} from './npc-facial-repair.mjs';
import {jawTopology,fitJaw,jawCandidate,rotateJaw} from './npc-jaw-hinge-m3q.mjs';
import {restoreJawArea} from './npc-jaw-area-m3q.mjs';
import {jawEdges} from './npc-jaw-strain-m3q.mjs';
import {projectJawEdges,jawEdgeWitnesses} from './npc-jaw-edge-project-m3r.mjs';
import {diffuseCorner} from './npc-mouth-corner-diffuse-m3s.mjs';
import {oralKit,oralPose} from './npc-oral-kit-m3u.mjs';
import {oralTopology,oralContacts} from './npc-oral-contact-m3u.mjs';
import {oralFit} from './npc-oral-fit-m3u.mjs';
import {oralExposure} from './npc-oral-exposure-m3u.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head.gltf'),0),b=readMesh(read('./hero-portable-head-repaired.gltf'),0),top=jawTopology(a),fit=fitJaw(top),edges=jawEdges(top);
const repair=h=>restoreJawArea(a,h,top,repairFaceMorph,{lockAnchors:true});
let q=repair(jawCandidate(b,top,fit,{strength:1,rings:6,neckRings:6}));for(let i=0;i<3;i++)q=repair(projectJawEdges(q,top,edges.all,{cap:6,floor:.3,passes:30}));
let v=repair(diffuseCorner(q,top,jawEdgeWitnesses(q,top,edges.all),{rings:11,blend:1,power:1}).head);for(let i=0;i<2;i++)v=repair(projectJawEdges(v,top,edges.all,{cap:2.5,floor:.15,passes:30}));
const study=(parts,weights,lift=0)=>oralFit(v,parts,fit,rotateJaw,oralPose,oralContacts,transverse,weights,lift);
const weights=[0,.25,.5,.75,1],sweep=[];
for(const scale of [1,.9])for(const depthOffset of [-.008,-.004,0,.004]){const settings={scale,depthOffset},rows=study(oralKit(settings),weights);sweep.push({settings,rows});}
const parts=oralKit({scale:1,depthOffset:-.008}),topology=parts.map(oralTopology);
assert.equal(parts.length,29);assert.ok(topology.every(x=>x.open===0&&x.nonmanifold===0&&x.windingErrors===0&&x.minArea>0&&x.volume>0));
const held=Array.from({length:8},(_,i)=>(i+.5)/8),extra=[0,1].flatMap(lift=>study(parts,held,lift).map(x=>({...x,lift})));
const exposure=oralExposure(v,parts.filter(p=>p.kind==='tongue'||p.name.endsWith('_1')),fit,rotateJaw,oralPose,eyeVisibility);
const contacts=[...study(parts,weights),...extra],contactPass=contacts.every(x=>x.headPairs===0&&x.internalPairs===0);
// Conservative study requirement: no visible front parts at neutral, some at full open.
const exposurePass=exposure[0].visible===0&&exposure.at(-1).visible>0;
const strictPass=contactPass&&exposurePass;
console.log(JSON.stringify({topology,sweep,extra,exposure,contactPass,exposurePass,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
