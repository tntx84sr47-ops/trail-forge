import {buildBird04,birdProfile} from "./fauna04b-mesh.mjs";
import {birdPose04} from "./fauna04b-motion.mjs";
import {birdCoat04} from "./fauna04b-coat.mjs";
import {motionMath} from "./fauna03-motion-ik.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
import {coatBase64,coatPng} from "./fauna02-deer-coat-gltf.mjs";
import {faunaCharts} from "./fauna03-charts.mjs";
import {packFaunaCharts} from "./fauna03-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
export const birdKinds04=Object.freeze(["ibis","heron","pelican","osprey","spoonbill"]);
export const birdClips04=Object.freeze(["idle","walk","perch","takeoff","flap","glide","land"]);
export function makeBirdAtlas04(kind,tier,{seed=71}={}){
 if(!Number.isInteger(seed))throw Error("seed");const m=buildBird04(kind,tier),charts=faunaCharts(m),pack=packFaunaCharts(charts,tier==="near"?1024:512,tier==="near"?8:4);
 return bakeFaunaCharts(m,charts,pack,birdCoat04(m),{variant:"default",seed});
}
export function birdTrack04(mesh,clip,{fps=60,poseFn=birdPose04}={}){
 if(!Number.isInteger(fps)||fps<30||fps>120)throw Error("fps");const p=poseFn(mesh,clip,0),N=Math.ceil(p.period*fps);
 return {clip,period:p.period,loop:p.loop,frames:Array.from({length:N+1},(_,i)=>({...poseFn(mesh,clip,i/N),time:p.period*i/N}))};
}
export function exportBird04(kind,tier,{fps=60,seed=71,atlas=null,deflate,sourceMesh=null,poseFn=birdPose04,clips=birdClips04,sampleRateFor=null}={}){
 const source=sourceMesh??buildBird04(kind,tier),a=atlas??makeBirdAtlas04(kind,tier,{seed}),m=a.mesh;if(m.kind!==kind||m.tier!==tier||a.seed!==seed)throw Error("atlas identity");
 const g=exportDeer(m,()=>{throw Error("legacy pose")},{clips:[]}),raw=g.buffers[0].uri.split(",")[1],abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",bytes=[];
 for(let i=0;i<raw.length;i+=4){const A=abc.indexOf(raw[i]),B=abc.indexOf(raw[i+1]),C=abc.indexOf(raw[i+2]),D=abc.indexOf(raw[i+3]);bytes.push(A<<2|B>>4);if(C>=0)bytes.push((B&15)<<4|C>>2);if(D>=0)bytes.push((C&3)<<6|D);}
 function add(values,type,range=false){while(bytes.length%4)bytes.push(0);const off=bytes.length,dim={SCALAR:1,VEC3:3,VEC4:4}[type],buf=new ArrayBuffer(values.length*4),v=new DataView(buf);for(let i=0;i<values.length;i++)v.setFloat32(i*4,values[i],true);for(const x of new Uint8Array(buf))bytes.push(x);g.bufferViews.push({buffer:0,byteOffset:off,byteLength:buf.byteLength});const ac={bufferView:g.bufferViews.length-1,componentType:5126,count:values.length/dim,type};if(range){ac.min=[Math.fround(Math.min(...values))];ac.max=[Math.fround(Math.max(...values))];}g.accessors.push(ac);return g.accessors.length-1;}
 const M=motionMath(),continuous=qs=>{let prev=null;return qs.flatMap(q=>{if(prev&&M.dot(q,prev)<0)q=q.map(x=>-x);prev=q;return q;});};
 for(const clip of clips){const sampleRate=sampleRateFor?sampleRateFor(clip,fps):kind==="osprey"&&["takeoff","flap","land"].includes(clip)?Math.max(fps,120):fps,t=birdTrack04(source,clip,{fps:sampleRate,poseFn}),f=t.frames,input=add(f.map(x=>x.time),"SCALAR",true),samplers=[],channels=[],channel=(node,path,values,type)=>{samplers.push({input,output:add(values,type),interpolation:"LINEAR"});channels.push({sampler:samplers.length-1,target:{node,path}});};
 channel(1,"translation",f.flatMap(p=>[0,p.rootY,0]),"VEC3");
 for(let i=0;i<source.bones.length;i++){const qs=f.map(p=>p.rotations[i]);if(qs.every(q=>q[3]===1&&q.slice(0,3).every(x=>x===0)))continue;channel(i+1,"rotation",continuous(qs),"VEC4");}
 g.animations.push({name:clip,samplers,channels,extras:{period:t.period,loop:t.loop,sampleRate,visualOnly:true,verticalClearanceEnvelope:true}});
 }
 g.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+coatBase64(Uint8Array.from(bytes))};
 g.asset.generator="Trail Frontier FAUNA-04B";g.nodes[0].name=kind+"_"+tier;
 g.images=[a.baseColor,a.normal,a.orm].map((rgb,i)=>({name:["baseColor_sRGB","normal_linear","roughness_linear"][i],uri:"data:image/png;base64,"+coatBase64(coatPng(rgb,a.size,a.size,deflate))}));
 g.samplers=[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}];g.textures=g.images.map((_,source)=>({source,sampler:0}));
 g.materials=[{name:kind+" layered feather candidate",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.75}}];
 g.extras={kind,tier,seed,atlasSize:a.size,chartPadding:a.pad,triangles:source.indices.length/3,componentPolicy:source.componentPolicy,mipmapPolicy:"linear-no-mip",runtimeIntegrated:false,reviewOnly:true,limitations:"seated component shells; no flight physics or horizontal root motion; perch gesture not grip; walk in place"};
 return g;
}
