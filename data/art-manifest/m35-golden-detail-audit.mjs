// V11a real-export checkpoint placement audit, no native scene assembly.
import {createGoldenDetailProvider} from "./m35-golden-detail-provider.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {prepareStableDetails,stableDetailFrame} from "./m35-stable-detail-lod.mjs";
const profiles={camp:"pine_flatwoods",river:"wetland_margin",market:"hammock"};
export function auditGoldenDetails(meta,bytes){
 const p=createGoldenDetailProvider(meta,bytes),results=[];
 for(const cp of meta.checkpoints){
  const candidates=scatterGroundDetails({profile:profiles[cp.id],minX:cp.x-18,minZ:cp.z-18,maxX:cp.x+18,maxZ:cp.z+18,density:.35,seed:42});
  let calls=0;const items=prepareStableDetails(candidates,(x,z)=>{calls++;return p.sample(x,z);});
  const f=stableDetailFrame(items,[cp.x,cp.z],null,{triangleCaps:[4320,3360,1920],instanceCaps:[56,120,224]});
  results.push({id:cp.id,camera:[cp.x,cp.z],height:p.height(cp.x,cp.z),checkpointBlocked:p.sample(cp.x,cp.z).blocked,profile:profiles[cp.id],candidates:candidates.length,prepared:items.length,sampleCalls:calls,selected:f.selected.length,triangles:f.triangles,counts:f.counts,minimumClearance:f.selected.length?Math.min(...f.selected.map(v=>p.sample(v.position[0],v.position[2]).clearance-v.radius)):null,placements:f.selected});
 }
 return {format:"m35-golden-detail-audit/1",diagnosticOnly:true,results};
}
