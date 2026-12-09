// node data/art-manifest/npc-lip-audit-m3t.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,transverse,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
import {jawTopology,fitJaw,jawCandidate} from './npc-jaw-hinge-m3q.mjs';
import {restoreJawArea} from './npc-jaw-area-m3q.mjs';
import {jawEdges,jawStrain,protectedJawDelta} from './npc-jaw-strain-m3q.mjs';
import {projectJawEdges,jawEdgeWitnesses} from './npc-jaw-edge-project-m3r.mjs';
import {diffuseCorner} from './npc-mouth-corner-diffuse-m3s.mjs';
import {lipFields,lipPose} from './npc-lip-controls-m3t.mjs';
import {selfContact} from './npc-jaw-self-contact-m3r.mjs';
import {mixAreaBounds} from './npc-lip-mix-bounds-m3t.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head.gltf'),0),b=readMesh(read('./hero-portable-head-repaired.gltf'),0),top=jawTopology(a),fit=fitJaw(top),edges=jawEdges(top);
const repair=h=>restoreJawArea(a,h,top,repairFaceMorph,{lockAnchors:true});
let q=repair(jawCandidate(b,top,fit,{strength:1,rings:6,neckRings:6}));
for(let i=0;i<3;i++)q=repair(projectJawEdges(q,top,edges.all,{cap:6,floor:.3,passes:30}));
let v=repair(diffuseCorner(q,top,jawEdgeWitnesses(q,top,edges.all),{rings:11,blend:1,power:1}).head);
for(let i=0;i<2;i++)v=repair(projectJawEdges(v,top,edges.all,{cap:2.5,floor:.15,passes:30}));
const sweep=[];
for(const amp of [.0005,.001,.0015,.002]){const f=lipFields(v,top,{upper:amp,lower:amp,rings:5});let bad=0,min=1,self=0;for(const jaw of [0,.5,1])for(const upper of [0,.5,1])for(const lower of [0,.5,1]){const h=lipPose(v,f.fields,jaw,upper,lower),cert=certifyFaceMorphs(a.p,a.ix,h.d);bad+=!cert.certified;min=Math.min(min,cert.min);self+=selfContact(h,top,transverse,1).pairs.size;}sweep.push({amp,poses:27,bad,min,self,bounds:mixAreaBounds(v,[...v.d,...f.fields])});}
const f=lipFields(v,top,{upper:.001,lower:.001,rings:5}),ed=read('./hero-portable-eyes.gltf'),eyes=ed.nodes.map(n=>prepareEye(readMesh(ed,n.mesh,n.translation)));
for(let i=0;i<2;i++)for(const g of f.controls[i]){const j=top.groups[g][0]*3+1;assert.ok(Math.abs(f.fields[i][j]-(i===0?.001:-.001))<1e-9);assert.equal(f.fields[1-i][j],0);}
const hold=Array.from({length:32},(_,i)=>[(i+.5)/32,((i*13)%32+.5)/32,((i*19)%32+.5)/32]);
let self=0,eyeAdded=0,eyeRemoved=0,max=0,protectedMax=0;
for(const [jaw,upper,lower] of hold){const h=lipPose(v,f.fields,jaw,upper,lower),base=lipPose(v,f.fields,jaw,0,0);self+=selfContact(h,top,transverse,1).pairs.size;max=Math.max(max,jawStrain(h,top,edges.all,1).max);protectedMax=Math.max(protectedMax,...Object.values(protectedJawDelta(base,h,top)));for(const e of eyes){const a=surfacePairs(base,e,[.37,.63,1]).pairs,b=surfacePairs(h,e,[.37,.63,1]).pairs;eyeAdded+=[...b].filter(x=>!a.has(x)).length;eyeRemoved+=[...a].filter(x=>!b.has(x)).length;}}
const bounds=mixAreaBounds(v,[...v.d,...f.fields]);assert.ok(bounds.certified&&self===0&&eyeAdded===0&&eyeRemoved===0&&protectedMax===0);
const strictPass=bounds.certified&&self===0&&eyeAdded===0&&max<=1&&jawStrain(v,top,edges.all,1).max<=1;
console.log(JSON.stringify({sweep,bounds,held:{poses:hold.length,self,eyeAdded,eyeRemoved,max,protectedMax},strictPass},null,2));if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
