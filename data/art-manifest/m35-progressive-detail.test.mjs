import test from "node:test";
import assert from "node:assert/strict";
import {createFitTemplates,incrementalFitCandidate} from "./m35-incremental-fit.mjs";
import {createProgressiveDetailStudy} from "./m35-progressive-detail-study.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
const terrain=(x,z)=>({height:.08*Math.sin(x*.15)+.06*Math.cos(z*.2),blocked:Math.abs(z-2)<=.7,waterDepth:0,clearance:Math.abs(z-2)-.7});
function finish(p,t,tiers){const g=incrementalFitCandidate(p,t,{tiers});let n=g.next();while(!n.done)n=g.next(terrain(n.value.x,n.value.z));return n.value;}
test("split passes preserve exact variants and exclusions",()=>{
 const t=createFitTemplates();
 for(const profile of ["hammock","pine_flatwoods","wetland_margin","limestone_ridge","coastal_dune"]){
  for(const p of scatterGroundDetails({profile,minX:-2,minZ:-2,maxX:2,maxZ:3,density:.35})){
   const full=finish(p,t,[0,1,2]),a=finish(p,t,[2]),b=finish(p,t,[1,0]);
   assert.deepEqual(full?.variants??[null,null,null],[b?.variants[0]??null,b?.variants[1]??null,a?.variants[2]??null]);
  }
 }
 assert.throws(()=>incrementalFitCandidate({id:"bad"},t,{tiers:[2,2]}).next());
});
test("strict budgets, partial progress, eventual coarse and full readiness",()=>{
 const c=createProgressiveDetailStudy({maxSamples:2048,maxCompletions:32,maxChunks:8,maxCandidates:1000});let f,sawCoarse=false,sawUpgrade=false,previous=new Map();
 for(let i=0;i<400;i++){
  let calls=0;f=c.step({camera:[0,0],revision:"a",density:.04,sample:(x,z)=>{calls++;return terrain(x,z)}});
  assert.equal(calls,f.stats.samples);assert.ok(calls<=2048&&f.stats.completed<=32&&f.stats.admissions<=2);
  assert.ok(f.stats.residentChunks<=8&&f.stats.residentCandidates<=1000&&f.fade.triangles.reduce((a,b)=>a+b,0)<=12000);
  assert.ok(f.stats.fullReady<=f.stats.coarseReady);assert.equal(new Set(f.target.selected.map(p=>p.id)).size,f.target.selected.length);
  sawCoarse ||= f.stats.coarseOnly>0;for(const p of f.target.selected){if(previous.has(p.id)&&p.actualTier<previous.get(p.id))sawUpgrade=true;previous.set(p.id,p.actualTier);}
  if(!f.stats.pending&&i>24)break;
 }
 assert.ok(sawCoarse);assert.ok(sawUpgrade);assert.equal(f.stats.pending,0);
});
test("revision resets prepared geometry and fade tails",()=>{
 const c=createProgressiveDetailStudy({maxSamples:4096,maxChunks:8});
 let f;for(let i=0;i<12;i++)f=c.step({camera:[0,0],revision:"dry",density:.1,sample:terrain});
 assert.ok(f.target.selected.length>0);
 f=c.step({camera:[300,300],revision:"wet",density:.1,sample:()=>({height:0,blocked:true,waterDepth:1,clearance:0})});
 assert.equal(f.reset,true);assert.equal(f.target.selected.length,0);assert.equal(f.fade.draws.length,0);
});
