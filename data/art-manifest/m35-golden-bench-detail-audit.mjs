// V11b.2 actual exported bench spots, not authored checkpoint centers.
// Diagnostic only: roads are not in this export; do not authorize runtime placement.
import {createGoldenRefinedMasks} from "./m35-golden-refined-masks.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {prepareStableDetails,stableDetailFrame} from "./m35-stable-detail-lod.mjs";
export function auditBenchDetail(g,bytes,map,{name,density=.2}={}){
 if(!Array.isArray(g.bench?.spots))throw Error("missing exported bench spots");
 const provider=createGoldenRefinedMasks(g,bytes,map),results=[];
 for(const spot of g.bench.spots.filter(s=>!name||s.name===name)){
  const profile=({"golden-camp":"pine_flatwoods","golden-river":"wetland_margin","golden-market":"hammock"})[spot.name];
  if(!profile||![spot.px,spot.pz,spot.gy,spot.heading].every(Number.isFinite))throw Error("invalid bench spot");
  const x=spot.px,z=spot.pz,candidates=scatterGroundDetails({profile,minX:x-18,minZ:z-18,maxX:x+18,maxZ:z+18,density,seed:42});
  const items=prepareStableDetails(candidates,provider.sample),f=stableDetailFrame(items,[x,z],null,{triangleCaps:[4320,3360,1920],instanceCaps:[56,120,224]});
  const sample=provider.sample(x,z);
  results.push({name:spot.name,position:[x,z],heading:spot.heading,exportHeight:spot.gy,sampledHeight:sample.height,blocked:sample.blocked,candidates:candidates.length,prepared:items.length,selected:f.selected.length,counts:f.counts,triangles:f.triangles,placements:f.selected});
 }
 if(!results.length)throw Error("unknown bench spot");
 return {diagnosticOnly:true,density,results};
}
