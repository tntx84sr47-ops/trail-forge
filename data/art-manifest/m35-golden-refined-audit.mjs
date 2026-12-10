// V11b matched checkpoint/stand-back diagnostic. Does not assemble native scene.
import {createGoldenDetailProvider} from "./m35-golden-detail-provider.mjs";
import {createGoldenRefinedMasks} from "./m35-golden-refined-masks.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {prepareStableDetails,stableDetailFrame} from "./m35-stable-detail-lod.mjs";
export function auditRefinedGoldenMasks(g,bytes,map,{checkpoint=null,backs=[0,6],density=.35}={}){
 const old=createGoldenDetailProvider(g,bytes),next=createGoldenRefinedMasks(g,bytes,map),rows=[];
 for(const cp of g.checkpoints.filter(p=>checkpoint===null||p.id===checkpoint))for(const back of backs){
  const camera=[cp.x-Math.sin(cp.heading)*back,cp.z-Math.cos(cp.heading)*back],profile={camp:"pine_flatwoods",river:"wetland_margin",market:"hammock"}[cp.id];
  const [x,z]=camera,candidates=scatterGroundDetails({profile,minX:x-18,minZ:z-18,maxX:x+18,maxZ:z+18,density,seed:42});
  for(const [mode,p] of [["old",old],["refined",next]]){
   const items=prepareStableDetails(candidates,p.sample),f=stableDetailFrame(items,camera,null,{triangleCaps:[4320,3360,1920],instanceCaps:[56,120,224]});
   rows.push({id:cp.id,back,mode,camera,blocked:p.sample(x,z).blocked,candidates:candidates.length,prepared:items.length,selected:f.selected.length,counts:f.counts,triangles:f.triangles,placements:f.selected});
  }
 }
 return {wetCells:next.wetCells,rows};
}
