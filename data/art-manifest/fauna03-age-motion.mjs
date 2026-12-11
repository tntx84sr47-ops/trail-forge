import {deerPose,deerSkin} from "./fauna02-deer-motion.mjs";
import {deerTerrainPose} from "./fauna02-deer-terrain.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
export const ageClips=Object.freeze({deer:["walk","trot","gallop","idle","alert","graze"],boar:["walk","trot","run","idle","alert","rooting"],raccoon:["walk","trot","run","idle","alert","sniff","inspect"]});
export function ageNormalizedMesh(mesh){
 const scale=mesh.ageProfile.scale,div=p=>p.map(x=>x/scale);
 return {...mesh,positions:div(mesh.positions),bones:mesh.bones.map(b=>({...b,pos:div(b.pos)})),legs:mesh.legs.map(l=>({...l,hip:div(l.hip),knee:div(l.knee),ankle:div(l.ankle)}))};
}
export function agePose(mesh,clip,phase,{normalized=null,worldZ=0,height=()=>0}={}){
 const scale=mesh.ageProfile.scale,shape=normalized??ageNormalizedMesh(mesh),fn={deer:["walk","trot","gallop"].includes(clip)?deerTerrainPose:deerPose,boar:boarPose,raccoon:raccoonPose}[mesh.kind];
 if(!fn||!ageClips[mesh.kind].includes(clip))throw Error("age clip");
 const b=fn(shape,clip,phase,{worldZ:worldZ/scale,height:(x,z)=>height(x*scale,z*scale)/scale}),periodFactor=mesh.stage==="juvenile"?.78:mesh.stage==="adultMale"?1.04:1,div=p=>p.map(x=>x*scale);
 if(mesh.kind==="boar"&&mesh.stage==="adultMale"&&clip==="rooting"){for(const name of ["neck","head"]){const i=mesh.bones.findIndex(b=>b.name===name);b.angles[i]*=.94;}}
 return {...b,period:b.period*periodFactor,speed:b.speed*scale/periodFactor,rootY:b.rootY*scale,worldZ,targets:b.targets.map(t=>({...t,position:div(t.position),solved:div(t.solved),error:t.error*scale,lift:t.lift*scale,...(t.worldZ!==undefined?{worldZ:t.worldZ*scale}:{}),...(t.contactY!==undefined?{contactY:t.contactY*scale}:{})})),clipMeta:{ageStage:mesh.stage,flatOnly:!["walk","trot","gallop","run"].includes(clip)}};
}
