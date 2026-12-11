import {buildSmall04} from "./fauna04b3-mesh.mjs";
import {smallGait04,smallPlan04} from "./fauna04b3-plan.mjs";
import {smallPose04} from "./fauna04b3-motion.mjs";
import {smallCoat04} from "./fauna04b3-coat.mjs";
import {smallProfile04} from "./fauna04b3-profiles.mjs";
import {prepareMotionRig} from "./fauna03-motion-ik.mjs";
import {exportWildReview} from "./fauna04a-gltf.mjs";
import {coatBase64,coatPng} from "./fauna02-deer-coat-gltf.mjs";
import {faunaCharts} from "./fauna03-charts.mjs";
import {packFaunaCharts} from "./fauna03-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
export const smallKinds04=Object.freeze(["armadillo","opossum","iguana","anolis_green","anolis_brown","gecko","skink","gopher_tortoise"]);
export function smallPairs04(){return [["stand","walk"],["walk","run"],["run","run"],["run","walk"],["walk","stand"]];}
export function smallTrack04(mesh,from,to,{fps=60,curvature=.15}={}){
 if(!Number.isInteger(fps)||fps<30||fps>120)throw Error("fps");
 const source=buildSmall04(mesh.kind,mesh.tier,{normalized:true}),rig=prepareMotionRig(source),sc=smallProfile04(mesh.kind).scale,start=-.5,end=3.5,span=3,opts={curvature},a=smallPlan04(source,from,to,start,opts),b=smallPlan04(source,from,to,end,opts),duration=b.time-a.time,N=Math.ceil(duration*fps),A=smallGait04(mesh.kind,from),B=smallGait04(mesh.kind,to),integral=u=>u<=0?0:u>=span?u-span/2:span*((u/span)**3-.5*(u/span)**4),clock=u=>A.period*u+(B.period-A.period)*integral(u),frames=[];
 for(let i=0;i<=N;i++){const time=duration*i/N,want=a.time+time;let lo=start,hi=end;for(let k=0;k<40;k++){const mid=(lo+hi)/2;if(clock(mid)<want)lo=mid;else hi=mid;}const cycle=i===0?start:i===N?end:(lo+hi)/2,p=smallPose04(source,from,to,cycle,{curvature,rig});if(!p.reachable)throw Error("reach");frames.push({time,cycle,rootY:p.rootY*sc,root:[p.root.x*sc,0,p.root.z*sc],heading:p.root.yaw,rotations:p.rotations,contacts:p.targets.map(t=>({leg:t.leg,stance:t.stance,world:t.world.map(v=>v*sc),lift:t.lift*sc}))});}
 return {from,to,curvature,span,fps,duration,frames};
}
export function makeSmallAtlas04(kind,tier,{seed=53}={}){
 const m=buildSmall04(kind,tier),charts=faunaCharts(m),pack=packFaunaCharts(charts,tier==="near"?1024:512,tier==="near"?8:4);
 return bakeFaunaCharts(m,charts,pack,(p,v,s)=>smallCoat04(kind,p,v,s),{variant:"default",seed});
}
export function exportSmall04(kind,tier,{fps=60,seed=53,atlas=null,deflate}={}){
 const a=atlas??makeSmallAtlas04(kind,tier,{seed});if(a.mesh.kind!==kind||a.mesh.tier!==tier||a.seed!==seed)throw Error("atlas");
 const g=exportWildReview(a.mesh,{fps,curvature:.15,pairFn:smallPairs04,trackFn:smallTrack04});
 g.images=[a.baseColor,a.normal,a.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,a.size,a.size,deflate))}));
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:kind+" surface candidate",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.85}}];
 g.asset.generator="Trail Frontier FAUNA-04B.3";g.extras={...g.extras,seed,atlasSize:a.size,scale:smallProfile04(kind).scale,mipmapPolicy:"linear no-mip",runtimeIntegrated:false,limitations:kind==="gopher_tortoise"?"rigid dorsal shell region, conservative walking/fast-walk review; no retraction or gameplay authority":kind==="gecko"||kind==="skink"?"conservative ground gait, no climbing or gameplay authority":"conservative authored gait, surface armor relief and static dewlap, no gameplay authority"};
 return g;
}
