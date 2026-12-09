import {faunaLodAdvice,faunaPaletteKey} from "./fauna03-lod-policy.mjs";
// Source-measured counts; no assumption that GPU batches skinned instances.
export const fauna03Cost=Object.freeze({
 deer:Object.freeze({near:[1408,1366],mid:[1216,1199],far:[596,300]}),
 boar:Object.freeze({near:[1108,1124],mid:[1004,1045],far:[652,332]}),
 raccoon:Object.freeze({near:[1236,1225],mid:[1044,1026],far:[678,341]})
});
export function estimateFaunaScene(animals,{allNear=false}={}){
 const keys=new Set(),counts={near:0,mid:0,far:0,hidden:0},cache=new Set();let triangles=0,vertices=0,poseSamplesPerSecond=0,textureBytes=0,visibleInstances=0;
 for(const a of animals){const advice=faunaLodAdvice(a),tier=allNear&&a.visible!==false?"near":advice.tier;counts[tier]++;if(tier==="hidden")continue;visibleInstances++;
 const cost=fauna03Cost[a.kind][tier];triangles+=cost[0];vertices+=cost[1];const palette=faunaPaletteKey(a.kind,a.id,tier);
 if(!keys.has(palette.key)){keys.add(palette.key);textureBytes+=tier==="far"?0:3*4*(tier==="near"?1024:512)**2;}
 const hz=allNear?60:advice.poseHz;poseSamplesPerSecond+=hz;if(tier==="far")cache.add([a.kind,a.clip,hz].join(":"));
 }
 return {counts,triangles,vertices,visibleInstances,paletteKeys:keys.size,textureBytes,poseSamplesPerSecond,farCacheTables:cache.size,notes:"Calculated stream counts, hypothetical 3 RGBA8 maps per shared palette, no mips; pose rate is requested per-instance cadence not measured CPU; no draw-call savings assumed."};
}
export function faunaSceneFixture(){
 const a=[];for(const kind of ["deer","boar","raccoon"])for(let i=0;i<30;i++)a.push({kind,id:i,previous:"mid",pixels:i<3?150:i<9?75:i<20?35:16,clip:i%2?"walk":"trot",flat:true,visible:true});
 return a;
}
