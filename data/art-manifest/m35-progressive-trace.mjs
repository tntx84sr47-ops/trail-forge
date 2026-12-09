// V10.11 matched route and stationary tail, counts only.
import {createProgressiveDetailStudy} from "./m35-progressive-detail-study.mjs";
import {createIncrementalDetailStudy} from "./m35-incremental-detail-study.mjs";
export function runProgressiveTrace(){
 const path=[...Array.from({length:15},()=>[0,0]),...Array.from({length:101},(_,i)=>[i*.8,0]),...Array.from({length:100},(_,i)=>[(99-i)*.8,0]),...Array.from({length:15},()=>[0,0]),...Array.from({length:15},()=>[500,500])],results=[];
 for(const mode of ["baseline","progressive","directional"]){
  const config={maxSamples:16384,maxCompletions:192},c=mode==="baseline"?createIncrementalDetailStudy(config):createProgressiveDetailStudy({...config,lookahead:mode==="directional"?6:0});
  let calls=0;const sample=(x,z)=>{calls++;const road=Math.abs(z-2)-.7;return {height:.08*Math.sin(x*.15)+.06*Math.cos(z*.2),blocked:road<=0,waterDepth:0,clearance:road};};
  const frames=[];
  function step(camera,revision){const before=calls,f=c.step({camera,revision,sample,density:.35,dt:1/30}),s=f.stats,triangles=f.fade.triangles.reduce((a,b)=>a+b,0);
   if(calls-before!==s.samples||s.samples>16384||s.completed>192||s.residentChunks>40||s.residentCandidates>10000||triangles>12000)throw Error("quota");
   frames.push({camera,samples:s.samples,active:s.active,coarseReady:s.coarseReady??s.ready,fullReady:s.fullReady??s.ready,pending:s.pending,selected:f.target.selected.length,nearHigh:f.target.selected.filter(p=>p.desiredTier===0&&p.actualTier===0).length,draws:f.fade.draws.length,triangles,hardCuts:f.fade.stats.hardCuts,coarseOnly:s.coarseOnly??0,residentItems:s.residentItems});
  }
  for(let i=0;i<path.length;i++)step(path[i],i<231?"terrain-v1":"terrain-v2");
  const main=frames.slice();let settle=0;while(frames.at(-1).pending&&settle<500){step([500,500],"terrain-v2");settle++;}
  const sum=k=>main.reduce((s,f)=>s+f[k],0),peak=k=>Math.max(...main.map(f=>f[k]));
  results.push({mode,summary:{steps:main.length,peakSamples:peak("samples"),totalSamples:sum("samples"),meanSelected:sum("selected")/main.length,meanNearHigh:sum("nearHigh")/main.length,allCoarseSteps:main.filter(f=>f.active===f.coarseReady).length,allFullSteps:main.filter(f=>!f.pending).length,meanCoarseReadyFraction:main.reduce((s,f)=>s+f.coarseReady/f.active,0)/main.length,peakCoarseOnly:peak("coarseOnly"),peakTriangles:peak("triangles"),hardCuts:sum("hardCuts"),extraSettle: settle,settled:!frames.at(-1).pending},frames});
 }
 return {results};
}
