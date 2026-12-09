import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose} from "./fauna02-deer-motion.mjs";
import {deerRunConfig,deerTerrainPose} from "./fauna02-deer-terrain.mjs";
import {deerTransition} from "./fauna02-deer-transition.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
export const deerDeltaClips=["gallop","walk_to_trot","trot_to_gallop","gallop_to_trot","trot_to_walk"];
export function deerPortablePose(mesh,clip,phase){
 const p=Math.max(0,Math.min(1,phase));if(clip==="gallop"){const a=deerTerrainPose(mesh,clip,p);return {...a,clipMeta:{loop:true}};}
 const pair={walk_to_trot:["walk","trot"],trot_to_gallop:["trot","gallop"],gallop_to_trot:["gallop","trot"],trot_to_walk:["trot","walk"]}[clip];
 if(!pair)return deerPose(mesh,clip,phase);
 const span=3,a=deerRunConfig(pair[0]),b=deerRunConfig(pair[1]),period=(span/2+1)*(a.period+b.period),time=u=>{if(u<=0)return a.period*(u+1);if(u>=span)return a.period+span*(a.period+b.period)/2+(u-span)*b.period;const x=u/span;return a.period*(u+1)+(b.period-a.period)*span*(x*x*x-.5*x*x*x*x);};
 let lo=-1,hi=span+1;for(let j=0;j<42;j++){const u=(lo+hi)/2;if(time(u)<period*p)lo=u;else hi=u;}const cycle=p===0?-1:p===1?span+1:(lo+hi)/2;
 const pose=deerTransition(mesh,pair[0],pair[1],cycle,{span});return {...pose,clip,period,clipMeta:{loop:false,from:pair[0],to:pair[1],distance:(span/2+1)*(a.stride+b.stride),preRollCycles:1,postRollCycles:1,timeMapping:"integrated-period",inPlace:true}};
}
export const makeDeerMotionGltf=(tier,options={})=>exportDeer(buildDeer(tier),deerPortablePose,{...options,clips:deerDeltaClips});
