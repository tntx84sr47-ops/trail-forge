// V10.9 synthetic long-distance study. Counts are not device memory or timings.
import {createStreamingDetailStudy} from "./m35-streaming-detail-study.mjs";
export function runStreamingTrace(){
 const c=createStreamingDetailStudy({cacheOptions:{chunkSize:8,radius:18,maxChunks:40,maxItems:10000,maxBuilds:2}});
 let sampled=0;const sample=(x,z)=>{sampled++;const road=Math.abs(z-2)-.7;return {height:.08*Math.sin(x*.15)+.06*Math.cos(z*.2),blocked:road<=0,waterDepth:0,clearance:road};};
 const path=[...Array.from({length:15},()=>[0,0]),...Array.from({length:101},(_,i)=>[i*.8,0]),...Array.from({length:100},(_,i)=>[(99-i)*.8,0]),...Array.from({length:15},()=>[0,0]),...Array.from({length:15},()=>[500,500])];
 const frames=[];
 for(let i=0;i<path.length;i++){
  const before=sampled,f=c.step({camera:path[i],revision:i<231?"terrain-v1":"terrain-v2",sample,density:.35,dt:1/30});
  frames.push({camera:path[i],...f.cache.stats,pending:f.cache.pending,truncated:f.cache.truncated,active:f.cache.loaded.length,selected:f.target.selected.length,draws:f.fade.draws.length,triangles:f.fade.triangles.reduce((a,b)=>a+b,0),sampleCalls:sampled-before,reset:f.reset});
 }
 return {frames,summary:{frames:frames.length,builds:frames.reduce((a,f)=>a+f.built,0),hits:frames.reduce((a,f)=>a+f.hits,0),evictions:frames.reduce((a,f)=>a+f.evicted,0),invalidations:frames.reduce((a,f)=>a+f.invalidated,0),peakChunks:Math.max(...frames.map(f=>f.residentChunks)),peakItems:Math.max(...frames.map(f=>f.residentItems)),peakTriangles:Math.max(...frames.map(f=>f.triangles)),peakBuildCalls:Math.max(...frames.map(f=>f.built)),peakSamples:Math.max(...frames.map(f=>f.sampleCalls)),sampleCalls:sampled,settledFrames:frames.filter(f=>f.pending===0).length,zeroBuildFrames:frames.filter(f=>!f.built).length}};
}
