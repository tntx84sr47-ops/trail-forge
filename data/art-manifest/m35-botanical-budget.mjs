// V10.12-ART: static close-camera geometry upgrade proposal; no runtime LOD.
// Preserve all base placements. Only upgrade within an explicit extra triangle cap.
import {buildUnderstory} from "./m35-woodland-understory.mjs";
import {botanicalMesh} from "./m35-botanical.mjs";
import {compositionTerrain} from "./m35-woodland-composition.mjs";
export function planBotanicalUpgrades(seed=42,camera=[-1.22,-.52],extraCap=2400,windStrength=.7){
 if(!Array.isArray(camera)||camera.length!==2||!camera.every(Number.isFinite)||!Number.isSafeInteger(extraCap)||extraCap<0||!Number.isFinite(windStrength)||windStrength<0||windStrength>1)throw Error("invalid botanical budget");
 const base=buildUnderstory(seed),upgrades=[],ranked=base.objects.filter(o=>["grass","fern"].includes(o.kind)).map(o=>({...o,distance:Math.hypot(o.x-camera[0],o.z-camera[1])})).sort((a,b)=>a.distance-b.distance||a.id-b.id);
 let extra=0;
 for(const o of ranked){
  if(o.distance>1.5)continue;
  for(const lod of o.distance<.85?[0,1]:[1]){
   const m=botanicalMesh(o.kind,o.meshSeed,lod),triangles=m.indices.length/3,delta=triangles-o.triangles;
   const radius=(m.radius+(o.kind==="grass"?.045:.028)*windStrength)*o.scale;
   if(delta<0||extra+delta>extraCap||compositionTerrain(o.x,o.z).clearance<radius)continue;
   if(base.base.objects.some(s=>s.kind==="stone"&&Math.hypot(s.x-o.x,s.z-o.z)<s.radius+radius*.55))continue;
   upgrades.push({id:o.id,kind:o.kind,lod,distance:o.distance,triangles,delta,radius});extra+=delta;break;
  }
 }
 return {seed,camera,extraCap,windStrength,upgrades,extra,baseTriangles:base.totalTriangles,totalTriangles:base.totalTriangles+extra,objects:base.base.objects.length+base.objects.length};
}
