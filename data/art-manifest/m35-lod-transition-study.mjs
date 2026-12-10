// V10.8 matched synthetic walk trace. No timing or GPU measurements.
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {studyTerrain} from "./m35-terrain-fit-study.mjs";
import {prepareStableDetails,stableDetailFrame} from "./m35-stable-detail-lod.mjs";
import {lodTransitionFrame} from "./m35-lod-transition.mjs";
export function runTransitionStudy(){
 const items=prepareStableDetails(scatterGroundDetails({profile:"wetland_margin",minX:-10,minZ:-10,maxX:10,maxZ:10,seed:42,density:.8}),studyTerrain);
 const triangleCaps=[5400,4200,2400],instanceCaps=[70,150,280],path=Array.from({length:241},(_,i)=>[-2+4*(1-Math.abs(i-120)/120),4.5]);
 const result=[];
 for(const reserve of [0,.15,.25]){
  let prev=null,fade=null;const frames=[];
  for(const camera of path){
   const target=stableDetailFrame(items,camera,prev,{triangleCaps:triangleCaps.map(v=>Math.floor(v*(1-reserve))),instanceCaps:instanceCaps.map(v=>Math.floor(v*(1-reserve)))});
   fade=lodTransitionFrame(target,fade,{triangleCaps,instanceCaps,dt:1/60,duration:.24});
   frames.push({target:target.selected.length,draws:fade.draws.length,triangles:fade.triangles.reduce((a,b)=>a+b,0),counts:fade.counts,stats:fade.stats});
   prev=target;
  }
  result.push({reserve,frames,summary:{peakTriangles:Math.max(...frames.map(f=>f.triangles)),peakDraws:Math.max(...frames.map(f=>f.draws)),meanTarget:frames.reduce((s,f)=>s+f.target,0)/frames.length,peakActive:Math.max(...frames.map(f=>f.stats.active)),...Object.fromEntries(["started","reversed","retargeted","hardCuts"].map(k=>[k,frames.reduce((s,f)=>s+f.stats[k],0)]))}});
 }
 return {items:items.length,framesPerMode:path.length,triangleCaps,instanceCaps,result};
}
