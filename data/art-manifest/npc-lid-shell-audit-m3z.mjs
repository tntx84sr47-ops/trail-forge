// node data/art-manifest/npc-lid-shell-audit-m3z.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {lidTopology} from './npc-lid-articulation-m3n.mjs';
import {adjacentAudit} from './npc-adjacent-fold-audit-m3x.mjs';
import {gazeEye} from './npc-gaze-replay-m3o.mjs';
import {lidShell} from './npc-lid-shell-m3z.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const head=readMesh(read('./hero-portable-head.gltf'),0),top=lidTopology(head),doc=read('./hero-portable-eyes.gltf');
const eyeData=n=>({eye:readMesh(doc,n.mesh,n.translation),landmarks:top.pairs[n.translation[0]>0?0:1].map(([u,l])=>[top.p[u],top.p[l]])});
const n=doc.nodes[1],{eye,landmarks}=eyeData(n);
const radiusSearch=[];
for(const radiusScale of [.7,.75,.8,.84,.88,.92,1]){
 let hits=0,cases=0;
 for(const blink of [0,.5,1]){
  const s=lidShell(eye,n.translation,landmarks,{blink,radiusScale});
  for(const g of [[0,0],[-15,0],[15,0],[0,10],[0,-10]]){
   const v=prepareEye(gazeEye(eye,n.translation,...g));
   for(const m of [s.upper,s.lower]){hits+=surfacePairs(m,v,[]).pairs.size;cases++;}
  }
 }
 radiusSearch.push({radiusScale,hits,cases});
}
const stats={cases:0,hits:0,shellPairHits:0,meshChecks:0,topologyFailures:0,folds:0,thicknessMin:Infinity,thicknessMax:0,minGap:Infinity,maxGapClosed:0,depthErrors:[]};
for(const n of doc.nodes){
 const {eye,landmarks}=eyeData(n);
 const views=[[-11,7],[11,-7],[-6,-9],[6,9],[0,13],[0,-13]].map(g=>prepareEye(gazeEye(eye,n.translation,...g)));
 for(const blink of [.13,.37,.64,.89,1]){
  const s=lidShell(eye,n.translation,landmarks,{blink,radiusScale:.8});
  for(const m of [s.upper,s.lower]){
   const a=adjacentAudit(m,[]);stats.meshChecks++;
   stats.topologyFailures+=+(a.boundary!==0||a.orientation.length!==0||a.nonmanifold.length!==0||a.degenerate.length!==0);
   stats.folds+=a.folded.size;
   assert.equal(m.p.length/3,350);assert.equal(m.ix.length/3,696);
   for(let j=0;j<m.layerSize;j++){const t=m.p[(j+m.layerSize)*3+2]-m.p[j*3+2];stats.thicknessMin=Math.min(stats.thicknessMin,t);stats.thicknessMax=Math.max(stats.thicknessMax,t);}
   for(const v of views){stats.cases++;stats.hits+=surfacePairs(m,v,[]).pairs.size;}
  }
  stats.shellPairHits+=surfacePairs(s.upper,prepareEye(s.lower),[]).pairs.size;
  for(let i=0;i<=24;i++){const j=i*7*3,g=s.upper.p[j+1]-s.lower.p[j+1];stats.minGap=Math.min(stats.minGap,g);if(blink===1)stats.maxGapClosed=Math.max(stats.maxGapClosed,g);}
 }
 const s=lidShell(eye,n.translation,landmarks,{blink:0,radiusScale:.8});
 for(const [u,l] of landmarks)for(const [v,m] of [[u,s.upper],[l,s.lower]]){
  let best=Infinity,delta=0;
  for(let i=0;i<=24;i++){const j=(m.layerSize+i*7)*3,x=m.p[j];if(Math.abs(x-v[0])<best){best=Math.abs(x-v[0]);delta=m.p[j+2]-v[2];}}
  stats.depthErrors.push(delta*1000);
 }
}
const proxyPass=stats.hits===0&&stats.shellPairHits===0&&stats.topologyFailures===0&&stats.folds===0;
// The shell has no shared seam with the face and retains a nonzero closed gap.
const strictPass=false;
console.log(JSON.stringify({radiusSearch,stats,proxyPass,strictPass,blockers:['No face seam integration','Nonzero closure gap','Landmark depth mismatch','No native or continuous-time validation']},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
