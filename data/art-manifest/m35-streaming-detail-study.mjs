// V10.9 integration study only: bounded cached inputs, V10.7 selection, V10.8 fade.
// A revision must identify geometry, region profiles, seed, height and all exclusion masks.
import {createDetailChunkCache} from "./m35-detail-chunk-cache.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {prepareStableDetails,stableDetailFrame} from "./m35-stable-detail-lod.mjs";
import {lodTransitionFrame} from "./m35-lod-transition.mjs";
export function createStreamingDetailStudy(config={}){
 const {cacheOptions={},reserve=.2,triangleCaps=[5400,4200,2400],instanceCaps=[70,150,280],duration=.24}=config;
 if(!Number.isFinite(reserve)||reserve<0||reserve>=1||![triangleCaps,instanceCaps].every(a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isSafeInteger(v)&&v>=0)))throw Error("invalid stream budgets");
 const cache=createDetailChunkCache(cacheOptions);let previous=null,fade=null,revision=null;
 function step({camera,revision:nextRevision,sample,profile="wetland_margin",seed=42,density=.8,dt=1/60}){
  if(typeof sample!=="function")throw Error("invalid terrain provider");
  const data=cache.step(camera,nextRevision,b=>prepareStableDetails(scatterGroundDetails({...b,profile,seed,density}),sample));
  // Never preserve outgoing geometry across revisions, including new water/building masks.
  const reset=revision!==nextRevision;
  if(reset){previous=null;fade=null;revision=nextRevision;}
  const target=stableDetailFrame(data.items,camera,previous,{triangleCaps:triangleCaps.map(v=>Math.floor(v*(1-reserve))),instanceCaps:instanceCaps.map(v=>Math.floor(v*(1-reserve)))});
  fade=lodTransitionFrame(target,fade,{triangleCaps,instanceCaps,dt,duration});previous=target;
  return {revision,reset,target,fade,cache:{...data,items:undefined}};
 }
 return {step};
}
