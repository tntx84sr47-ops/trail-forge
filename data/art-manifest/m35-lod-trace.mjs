// V10.7 repeatable camera traces; stateless comparator uses the same cache/budgets.
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {studyTerrain} from "./m35-terrain-fit-study.mjs";
import {prepareStableDetails,stableDetailFrame} from "./m35-stable-detail-lod.mjs";
export function runLodTrace(){
 const candidates=scatterGroundDetails({profile:"wetland_margin",minX:-10,minZ:-10,maxX:10,maxZ:10,seed:42,density:.8});
 const items=prepareStableDetails(candidates,studyTerrain),paths={
  boundary_jitter:Array.from({length:120},(_,i)=>[Math.sin(i*Math.PI/3)*.22,4.5+Math.cos(i*Math.PI/4)*.18]),
  walk_return:Array.from({length:121},(_,i)=>[-2+4*(1-Math.abs(i-60)/60),4.5]),
 };
 const result=[];
 for(const [name,path] of Object.entries(paths))for(const mode of ["stateless","stable"]){
  let prev=null,add=0,remove=0,switches=0,tierChanges=0,frames=[];
  for(const camera of path){
   const f=stableDetailFrame(items,camera,mode==="stable"?prev:null),old=new Map((prev?.selected??[]).map(p=>[p.id,p])),next=new Map(f.selected.map(p=>[p.id,p]));
   if(prev){for(const [id,p] of next){if(!old.has(id))add++;else if(p.actualTier!==old.get(id).actualTier)switches++;}
    for(const id of old.keys())if(!next.has(id))remove++;
    for(const id of Object.keys(f.states))if(f.states[id]!==prev.states[id])tierChanges++;
   }
   frames.push({count:f.selected.length,triangles:f.triangles.reduce((a,b)=>a+b,0),tierCounts:f.counts});prev=f;
  }
  result.push({name,mode,frames,add,remove,switches,tierChanges});
 }
 return {candidates:candidates.length,cached:items.length,result};
}
