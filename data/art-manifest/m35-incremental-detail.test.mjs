import test from "node:test";
import assert from "node:assert/strict";
import {createFitTemplates,incrementalFitCandidate} from "./m35-incremental-fit.mjs";
import {createIncrementalDetailStudy} from "./m35-incremental-detail-study.mjs";
import {prepareStableDetails} from "./m35-stable-detail-lod.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
const terrain=(x,z)=>({height:.08*Math.sin(x*.15)+.06*Math.cos(z*.2),blocked:Math.abs(z-2)<.7,waterDepth:0,clearance:Math.abs(z-2)-.7});
const cmp=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
test("incremental variants match V10.7 exactly on five profiles and negative coordinates",()=>{
 const templates=createFitTemplates();let oldCalls=0,newCalls=0;
 for(const profile of ["hammock","pine_flatwoods","wetland_margin","limestone_ridge","coastal_dune"]){
  const raw=scatterGroundDetails({profile,minX:-3,minZ:-2,maxX:3,maxZ:4,seed:42,density:.7});
  const before=prepareStableDetails(raw,(x,z)=>{oldCalls++;return terrain(x,z);}),after=[];
  for(const p of raw){const g=incrementalFitCandidate(p,templates);let n=g.next();while(!n.done){newCalls++;n=g.next(terrain(n.value.x,n.value.z));}if(n.value)after.push(n.value);}
  assert.deepEqual(after.sort(cmp),before.sort(cmp));
 }
 assert.ok(newCalls<oldCalls);assert.ok(templates.stats().resident<=64);assert.ok(templates.stats().hits>0);
});
test("strict sample/completion quotas, progressive readiness and stationary convergence",()=>{
 const c=createIncrementalDetailStudy({chunkSize:2,radius:2,maxChunks:12,maxSamples:100,maxCompletions:4,maxNewChunks:2,maxCandidates:1000});
 let f,calls=0;for(let i=0;i<500;i++){let before=calls;f=c.step({camera:[0,0],revision:"a",density:.15,sample:(x,z)=>{calls++;return terrain(x,z);}});
 assert.equal(f.stats.samples,calls-before);assert.ok(f.stats.samples<=100&&f.stats.completed<=4&&f.stats.admissions<=2);assert.ok(f.stats.residentChunks<=12&&f.stats.residentCandidates<=1000);assert.ok(f.fade.triangles.reduce((a,b)=>a+b,0)<=12000);if(!f.stats.pending)break;}
 assert.equal(f.stats.pending,0);assert.ok(f.target.selected.length>0);
 f=c.step({camera:[0,0],revision:"a",density:.15,sample:terrain});assert.equal(f.stats.samples,0);
});
test("revision and density change cancel unfinished jobs and fade tails",()=>{
 const c=createIncrementalDetailStudy({chunkSize:2,radius:1,maxChunks:4,maxSamples:3,maxCompletions:1});
 let f=c.step({camera:[0,0],revision:"a",density:1,sample:terrain});assert.ok(f.stats.partial>0);
 f=c.step({camera:[0,0],revision:"b",density:1,sample:()=>({height:0,blocked:true,waterDepth:1,clearance:0})});assert.equal(f.reset,true);assert.equal(f.fade.draws.length,0);assert.ok(f.stats.invalidated>0);
 f=c.step({camera:[0,0],revision:"b",density:0,sample:terrain});assert.equal(f.reset,true);assert.equal(f.stats.residentCandidates,0);assert.equal(f.fade.draws.length,0);
});
test("moving camera and teleport respect residency, work quotas and unique targets",()=>{
 const c=createIncrementalDetailStudy({chunkSize:2,radius:3,maxChunks:12,maxSamples:150,maxCompletions:5,maxNewChunks:1,maxCandidates:250,templateLimit:8});
 let evictions=0;
 for(let i=0;i<80;i++){
  const f=c.step({camera:[i<40?i*.6:300+(i-40)*.6,0],revision:"a",density:.3,sample:terrain});
  assert.ok(f.stats.samples<=150&&f.stats.completed<=5&&f.stats.admissions<=1);
  assert.ok(f.stats.residentChunks<=12&&f.stats.residentCandidates<=250&&f.stats.template.resident<=8);
  assert.equal(new Set(f.target.selected.map(v=>v.id)).size,f.target.selected.length);
  evictions+=f.stats.evictions;
 }
 assert.ok(evictions>0);
});
