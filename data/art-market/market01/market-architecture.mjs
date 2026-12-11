// Visual-only matched architecture study; node market-architecture.mjs.
function architectureLayouts(base,assets,lod){
 const closing=base.find(x=>x.id==="closing");if(!closing)throw Error("closing layout absent");
 const results=[];
 for(let variant of ["gable","open","lean"]){
  let v=JSON.parse(JSON.stringify(closing));v.id="closing-"+variant;v.architecture=variant;
  if(variant!=="gable"){const g=assets[variant],p=g.meshes[0].primitives[0],a=g.accessors[p.attributes.POSITION];v.placed[0]={...v.placed[0],asset:"market-stall-"+variant+"-lod"+lod+".gltf",bounds:{min:a.min,max:a.max},triangles:g.accessors[p.indices].count/3,primitives:g.meshes[0].primitives.length};}
  const table=v.placed.slice(1).filter(x=>x.position[1]===.9),floor=v.placed.slice(1).filter(x=>x.position[1]===0);
  let minimumRailGap=Infinity;
  for(let p of table){const {min,max}=p.bounds;if(min[0]<-1.18||max[0]>1.18||min[2]<-.559||max[2]>.559||Math.abs(min[1]-.9)>1e-6)throw Error("support");if(variant==="open"){let gap=min[2]-(-.47);if(gap<0)throw Error("rear rail clearance "+p.asset+" "+gap);minimumRailGap=Math.min(minimumRailGap,gap)}else if(max[1]>1.6)throw Error("overhead clearance")}
  if(variant==="open")for(let p of floor)if(p.bounds.min[0]<-.85||p.bounds.max[0]>.85)throw Error("side brace clearance");
  v.triangles=v.placed.reduce((s,p)=>s+p.triangles,0);v.primitives=v.placed.reduce((s,p)=>s+p.primitives,0);if(v.triangles>(lod?10000:42000))throw Error("budget");v.variantAudit={minimumRearRailGapMeters:variant==="open"?minimumRailGap:null,existingPropTransformsUnchanged:true,visualOnly:true};results.push(v);
 }return results;
}
import {readFileSync,writeFileSync} from 'node:fs';
for(const lod of [0,1]){const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));const v=architectureLayouts(read('market-layout-lod'+lod+'.json'),{open:read('market-stall-open-lod'+lod+'.gltf'),lean:read('market-stall-lean-lod'+lod+'.gltf')},lod);writeFileSync(new URL('market-architecture-lod'+lod+'.json',import.meta.url),JSON.stringify(v,null,2)+'\n');}
