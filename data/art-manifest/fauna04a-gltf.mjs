import {wildPlan,wildGait} from "./fauna04a-motion-plan.mjs";
import {motionMath,prepareMotionRig,solveMotion3D} from "./fauna03-motion-ik.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
import {coatBase64,coatPng} from "./fauna02-deer-coat-gltf.mjs";
import {buildFauna04} from "./fauna04a-mesh.mjs";
import {wildCoat} from "./fauna04a-coat.mjs";
import {faunaCharts} from "./fauna03-charts.mjs";
import {packFaunaCharts} from "./fauna03-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
export function wildPairs(kind){
 const g=kind==="rabbit"?["stand","walk","hop","bound"]:["stand","walk","trot","run"];
 return [[g[0],g[1]],[g[1],g[2]],[g[2],g[3]],[g[3],g[3]],[g[3],g[2]],[g[2],g[1]],[g[1],g[0]]];
}
export function wildReviewTrack(mesh,from,to,{fps=60,curvature=.18,span=3,height=()=>0,rig=prepareMotionRig(mesh)}={}){
 if(!Number.isInteger(fps)||fps<30||fps>120)throw Error("fps");
 const start=-.5,end=span+.5,options={curvature,span},a=wildPlan(mesh,from,to,start,options),b=wildPlan(mesh,from,to,end,options),duration=b.time-a.time,N=Math.ceil(duration*fps),frames=[],A=wildGait(mesh.kind,from),B=wildGait(mesh.kind,to),cad=mesh.stage==="juvenile"?.78:mesh.stage==="adultMale"?1.04:1,integral=u=>u<=0?0:u>=span?u-span/2:span*((u/span)**3-.5*(u/span)**4),clock=u=>cad*(A.period*u+(B.period-A.period)*integral(u));
 for(let i=0;i<=N;i++){const time=duration*i/N,want=a.time+time;let lo=start,hi=end;for(let j=0;j<40;j++){const mid=(lo+hi)/2;if(clock(mid)<want)lo=mid;else hi=mid;}
 const cycle=i===0?start:i===N?end:(lo+hi)/2,plan=wildPlan(mesh,from,to,cycle,options),p=solveMotion3D(mesh,plan,{rig,height});
 if(!p.reachable)throw Error("unreachable review pose");
 frames.push({time,cycle,rootY:p.rootY,rotations:p.rotations,root:[p.root.x,0,p.root.z],heading:p.root.yaw,contacts:p.targets.map(t=>({leg:t.leg,stance:t.stance,world:t.world,lift:t.lift}))});}
 return {from,to,curvature,span,fps,duration,frames};
}
export function exportWildReview(mesh,{fps=60,curvature=.18,pairFn=wildPairs,trackFn=wildReviewTrack}={}){
 // Reuse existing validated stream layout for geometry/skin only, then append quaternion animation channels.
 const g=exportDeer(mesh,()=>{throw Error("unexpected legacy pose")},{clips:[]}),raw=g.buffers[0].uri.split(",")[1],abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",bytes=[];
 for(let i=0;i<raw.length;i+=4){const a=abc.indexOf(raw[i]),b=abc.indexOf(raw[i+1]),c=abc.indexOf(raw[i+2]),d=abc.indexOf(raw[i+3]);bytes.push(a<<2|b>>4);if(c>=0)bytes.push((b&15)<<4|c>>2);if(d>=0)bytes.push((c&3)<<6|d);}
 function add(values,type,range=false){while(bytes.length%4)bytes.push(0);const offset=bytes.length,dim={SCALAR:1,VEC3:3,VEC4:4}[type],buf=new ArrayBuffer(values.length*4),d=new DataView(buf);for(let i=0;i<values.length;i++)d.setFloat32(i*4,values[i],true);for(const x of new Uint8Array(buf))bytes.push(x);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:buf.byteLength});const a={bufferView:g.bufferViews.length-1,componentType:5126,count:values.length/dim,type};if(range){a.min=[Math.fround(Math.min(...values))];a.max=[Math.fround(Math.max(...values))];}g.accessors.push(a);return g.accessors.length-1;}
 const worldNode=g.nodes.length;g.nodes.push({name:"review_world_trajectory",children:[0,1]});g.scenes[0].nodes=[worldNode];
 const rig=prepareMotionRig(mesh),M=motionMath(),continuous=qs=>{let prev=null;return qs.flatMap(q=>{if(prev&&M.dot(q,prev)<0)q=q.map(x=>-x);prev=q;return q;});};
 for(const [from,to] of pairFn(mesh.kind)){const track=trackFn(mesh,from,to,{fps,curvature,rig}),f=track.frames,input=add(f.map(p=>p.time),"SCALAR",true),samplers=[],channels=[];
 const channel=(node,path,data,type)=>{samplers.push({input,output:add(data,type),interpolation:"LINEAR"});channels.push({sampler:samplers.length-1,target:{node,path}});};
 channel(worldNode,"translation",f.flatMap(p=>p.root),"VEC3");channel(worldNode,"rotation",continuous(f.map(p=>M.axis(p.heading,1))),"VEC4");channel(1,"translation",f.flatMap(p=>[0,p.rootY,0]),"VEC3");
 for(let i=0;i<mesh.bones.length;i++){const qs=f.map(p=>p.rotations[i]);if(qs.every(q=>Math.abs(q[3]-1)<1e-12&&q.slice(0,3).every(x=>Math.abs(x)<1e-12)))continue;channel(i+1,"rotation",continuous(qs),"VEC4");}
 g.animations.push({name:from+"_to_"+to,samplers,channels,extras:{duration:track.duration,curvature,span:track.span,loop:false,reviewOnly:true,worldTrajectory:true}});
 }
 g.asset.generator="Trail Frontier FAUNA-04A";g.nodes[0].name=mesh.kind+"_"+mesh.tier;g.materials[0].name="source vertex pigment review only";g.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+coatBase64(Uint8Array.from(bytes))};
 g.extras={kind:mesh.kind,tier:mesh.tier,stage:mesh.stage??"base",source:"species-specific spatial quaternion motion, authored world trajectory; review only",curvature,fps,reviewOnly:true};
 return g;
}

export const wildVariants=Object.freeze({wolf:["gray","sable","black"],fox:["red","cross","silver"],rabbit:["agouti","sandy","dark"]});
export function makeWildAtlas(kind,tier,{variant=wildVariants[kind]?.[0],seed=41}={}){
 const m=buildFauna04(kind,tier);if(!wildVariants[kind].includes(variant)||!Number.isInteger(seed))throw Error("palette");
 const charts=faunaCharts(m),pack=packFaunaCharts(charts,tier==="near"?1024:512,tier==="near"?8:4);
 return bakeFaunaCharts(m,charts,pack,(p,v,s)=>wildCoat(kind,p,v,s),{variant,seed});
}
export function exportWildFauna(kind,tier,{variant=wildVariants[kind]?.[0],seed=41,fps=60,deflate,atlas=null}={}){
 const a=atlas??makeWildAtlas(kind,tier,{variant,seed});if(a.mesh.kind!==kind||a.mesh.tier!==tier||a.variant!==variant||a.seed!==seed)throw Error("atlas identity");
 const g=exportWildReview(a.mesh,{fps});
 g.images=[a.baseColor,a.normal,a.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,a.size,a.size,deflate))}));
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:kind+" "+variant,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.85}}];
 g.extras={...g.extras,variant,seed,atlasSize:a.size,chartPadding:a.pad,mipmapPolicy:"linear no-mip; native material review pending",runtimeIntegrated:false};
 return g;
}
