import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose} from "./fauna02-deer-motion.mjs";
export function exportDeer(mesh,poseFn,{fps=60,clips=["walk","trot","idle","alert","graze"]}={}){
 if(!Number.isInteger(fps)||fps<30||fps>120)throw Error("fps 30..120");
 const bytes=[],views=[],accessors=[];
 function add(values,type,component,target,range=false){while(bytes.length%4)bytes.push(0);const off=bytes.length,dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type],size=component===5126?4:2;const b=new ArrayBuffer(values.length*size),d=new DataView(b);
 for(let i=0;i<values.length;i++)if(component===5126)d.setFloat32(i*size,values[i],true);else d.setUint16(i*size,values[i],true);for(const x of new Uint8Array(b))bytes.push(x);
 const view={buffer:0,byteOffset:off,byteLength:b.byteLength};if(target)view.target=target;views.push(view);const a={bufferView:views.length-1,componentType:component,count:values.length/dim,type};if(range){a.min=Array(dim).fill(Infinity);a.max=Array(dim).fill(-Infinity);for(let i=0;i<values.length;i++){let q=i%dim,v=component===5126?Math.fround(values[i]):values[i];a.min[q]=Math.min(a.min[q],v);a.max[q]=Math.max(a.max[q],v);}}
 accessors.push(a);return accessors.length-1;}
 const attributes={POSITION:add(mesh.positions,"VEC3",5126,34962,true),NORMAL:add(mesh.normals,"VEC3",5126,34962),COLOR_0:add(mesh.colors,"VEC3",5126,34962),JOINTS_0:add(mesh.joints,"VEC4",5123,34962),WEIGHTS_0:add(mesh.weights,"VEC4",5126,34962)};
 if(mesh.uv){if(mesh.uv.length!==mesh.positions.length/3*2||mesh.tangents?.length!==mesh.positions.length/3*4)throw Error("UV/tangent size");attributes.TEXCOORD_0=add(mesh.uv,"VEC2",5126,34962);attributes.TANGENT=add(mesh.tangents,"VEC4",5126,34962);}
 const indices=add(mesh.indices,"SCALAR",5123,34963),nodes=[{name:"deer_"+mesh.tier,mesh:0,skin:0}];
 mesh.bones.forEach(b=>{const p=b.parent<0?[0,0,0]:mesh.bones[b.parent].pos;nodes.push({name:b.name,translation:b.pos.map((x,j)=>x-p[j])});});mesh.bones.forEach((b,i)=>{if(b.parent>=0)(nodes[b.parent+1].children??=[]).push(i+1);});
 const ibm=mesh.bones.flatMap(b=>[1,0,0,0,0,1,0,0,0,0,1,0,-b.pos[0],-b.pos[1],-b.pos[2],1]);const inverseBindMatrices=add(ibm,"MAT4",5126);
 const animations=[];for(const clip of clips){
 const period=poseFn(mesh,clip,0).period,N=Math.ceil(period*fps),poses=Array.from({length:N+1},(_,i)=>poseFn(mesh,clip,i/N)),times=Array.from({length:N+1},(_,i)=>period*i/N),input=add(times,"SCALAR",5126,undefined,true),samplers=[],channels=[];
 function channel(node,path,values,type){const output=add(values,type,5126);samplers.push({input,output,interpolation:"LINEAR"});channels.push({sampler:samplers.length-1,target:{node,path}});}
 channel(1,"translation",poses.flatMap(p=>[0,p.rootY,0]),"VEC3");
 for(let i=0;i<mesh.bones.length;i++){if(poses.every(p=>Math.abs(p.angles[i])<1e-12))continue;let prev=null;const data=[];for(const p of poses){const a=p.angles[i]/2;let q=[Math.sin(a),0,0,Math.cos(a)];if(prev&&q.reduce((s,x,j)=>s+x*prev[j],0)<0)q=q.map(x=>-x);data.push(...q);prev=q;}channel(i+1,"rotation",data,"VEC4");}
 animations.push({name:clip,samplers,channels,extras:{inPlace:true,period,speed:poses[0].speed,sampleCount:N+1,...(poses[0].clipMeta??{})}});
 }
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let base64="";for(let i=0;i<bytes.length;i+=3){const x=bytes[i],y=bytes[i+1]??0,z=bytes[i+2]??0;base64+=alphabet[x>>2]+alphabet[((x&3)<<4)|(y>>4)]+(i+1<bytes.length?alphabet[((y&15)<<2)|(z>>6)]:"=")+(i+2<bytes.length?alphabet[z&63]:"=");}
 return {asset:{version:"2.0",generator:"Trail Frontier FAUNA-02"},scene:0,scenes:[{nodes:[0,1]}],nodes,meshes:[{primitives:[{attributes,indices,material:0,mode:4}]}],materials:[{name:"deer linear coat pigment",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.86}}],skins:[{inverseBindMatrices,skeleton:1,joints:mesh.bones.map((_,i)=>i+1)}],animations,buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+base64}],bufferViews:views,accessors,extras:{kind:"deer",tier:mesh.tier,source:"original procedural connected anatomy; no textures or runtime hooks"}};
}
export const makeDeerGltf=(tier,options)=>exportDeer(buildDeer(tier),deerPose,options);
