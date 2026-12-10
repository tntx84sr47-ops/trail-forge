// V10.10 matched V10.9 walk/return/teleport path with incremental quotas.
// Counts only; no timing or native memory claims.
import {createIncrementalDetailStudy} from "./m35-incremental-detail-study.mjs";
export function runIncrementalTrace(){
 const path=[...Array.from({length:15},()=>[0,0]),...Array.from({length:101},(_,i)=>[i*.8,0]),...Array.from({length:100},(_,i)=>[(99-i)*.8,0]),...Array.from({length:15},()=>[0,0]),...Array.from({length:15},()=>[500,500])];
 const results=[];
 for(const quota of [8192,16384,32768]){
  const c=createIncrementalDetailStudy({maxSamples:quota,maxCompletions:192});
  let calls=0;const sample=(x,z)=>{calls++;const road=Math.abs(z-2)-.7;return {height:.08*Math.sin(x*.15)+.06*Math.cos(z*.2),blocked:road<=0,waterDepth:0,clearance:road};};
  const frames=[];
  function step(camera,revision){const before=calls,f=c.step({camera,revision,sample,density:.35,dt:1/30}),s=f.stats;
   if(calls-before!==s.samples||s.samples>quota||s.completed>192||s.residentChunks>40||s.residentCandidates>10000||f.fade.triangles.reduce((a,b)=>a+b,0)>12000)throw Error("quota violation");
   frames.push({camera,...s,selected:f.target.selected.length,draws:f.fade.draws.length,triangles:f.fade.triangles.reduce((a,b)=>a+b,0),reset:f.reset});return s;
  }
  for(let i=0;i<path.length;i++)step(path[i],i<231?"terrain-v1":"terrain-v2");
  const main=frames.slice();let settle=0;
  while(frames.at(-1).pending&&settle<500){step([500,500],"terrain-v2");settle++;}
  const sum=k=>main.reduce((s,f)=>s+f[k],0),peak=k=>Math.max(...main.map(f=>f[k]));
  results.push({quota,summary:{mainSteps:main.length,peakSamples:peak("samples"),totalSamples:sum("samples"),peakCompleted:peak("completed"),peakChunks:peak("residentChunks"),peakCandidates:peak("residentCandidates"),peakItems:peak("residentItems"),peakTriangles:peak("triangles"),meanSelected:sum("selected")/main.length,readySteps:main.filter(f=>!f.pending).length,zeroSampleSteps:main.filter(f=>!f.samples).length,finalPending:main.at(-1).pending,extraSettleSteps:settle,settled:frames.at(-1).pending===0,template:main.at(-1).template},frames});
 }
 return {results};
}
