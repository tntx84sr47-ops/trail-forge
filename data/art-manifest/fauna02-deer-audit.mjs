import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose,deerSkin} from "./fauna02-deer-motion.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
import {exportDeer} from "./fauna02-deer-gltf.mjs";
export function auditDeer(build,pose,skin,crossings,exporter){
 let checks=0;const assert=(x,m)=>{checks++;if(!x)throw Error(m)};const report=[];const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 for(const tier of ["near","mid"]){
 const m=build(tier),g=exporter(m,pose),N=m.positions.length/3,edge=new Map();assert(N===m.normals.length/3&&m.joints.length===N*4&&m.weights.length===N*4,"attribute sizes");assert(m.indices.length/3<=1500,"triangle budget");assert(JSON.stringify(m)===JSON.stringify(build(tier)),"deterministic");
 for(let i=0;i<N;i++){assert(m.positions.slice(i*3,i*3+3).every(Number.isFinite),"finite");assert(Math.abs(Math.hypot(...m.normals.slice(i*3,i*3+3))-1)<1e-7,"normal");const w=m.weights.slice(i*4,i*4+4);assert(w.every(x=>x>=0&&x<=1)&&Math.abs(w.reduce((s,x)=>s+x,0)-1)<1e-8,"weights");assert(m.joints.slice(i*4,i*4+4).every(x=>Number.isInteger(x)&&x>=0&&x<m.bones.length),"joints");}
 for(let i=0;i<m.indices.length;i+=3)for(let j=0;j<3;j++){const a=m.indices[i+j],b=m.indices[i+(j+1)%3];assert(a!==b&&a>=0&&b>=0&&a<N&&b<N,"index");const k=Math.min(a,b)+":"+Math.max(a,b),e=edge.get(k)??[0,0];e[0]++;e[1]+=a<b?1:-1;edge.set(k,e);}
 for(const e of edge.values())assert(e[0]===2&&e[1]===0,"closed oriented manifold");assert(N-edge.size+m.indices.length/3===2,"Euler");assert(crossings(m,m.positions).length===0,"bind crossings");
 const base64=g.buffers[0].uri.split(",")[1],bytes=[];for(let i=0;i<base64.length;i+=4){let a=alphabet.indexOf(base64[i]),b=alphabet.indexOf(base64[i+1]),c=alphabet.indexOf(base64[i+2]),d=alphabet.indexOf(base64[i+3]);bytes.push(a*4+(b>>4));if(c>=0)bytes.push(((b&15)<<4)|(c>>2));if(d>=0)bytes.push(((c&3)<<6)|d);}
 assert(bytes.length===g.buffers[0].byteLength,"buffer length");const dv=new DataView(Uint8Array.from(bytes).buffer);
 function read(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],d={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type],step=a.componentType===5126?4:2;assert(v.byteOffset%4===0&&v.byteOffset+v.byteLength<=bytes.length&&v.byteLength===a.count*d*step,"accessor bounds");return Array.from({length:a.count*d},(_,j)=>a.componentType===5126?dv.getFloat32(v.byteOffset+j*4,true):dv.getUint16(v.byteOffset+j*2,true));}
 const p=g.meshes[0].primitives[0];for(const [k,src] of Object.entries({POSITION:m.positions,NORMAL:m.normals,COLOR_0:m.colors,JOINTS_0:m.joints,WEIGHTS_0:m.weights})){const data=read(p.attributes[k]);for(let i=0;i<src.length;i++)assert(data[i]===(k==="JOINTS_0"?src[i]:Math.fround(src[i])),"binary "+k);}
 const ib=read(g.skins[0].inverseBindMatrices);for(let i=0;i<m.bones.length;i++)for(let q=0;q<3;q++)assert(ib[i*16+12+q]===Math.fround(-m.bones[i].pos[q]),"bind translation");
 const rows=[];for(const a of g.animations){const clip=a.name,period=a.extras.period,sampleCount=a.extras.sampleCount,channels=a.channels.map(c=>({node:c.target.node,path:c.target.path,data:read(a.samplers[c.sampler].output),times:read(a.samplers[c.sampler].input)}));let maxReach=0,maxFK=0,maxDecoded=0,minFloor=0,maxCross=0,probes=0,stanceDrift=0;
 for(let i=0;i<=240;i++){const ph=i/240,t=pose(m,clip,ph),s=skin(m,t);for(const x of t.targets){maxReach=Math.max(maxReach,x.error);const fp=s.transforms[m.legs[x.leg].hoof].p;maxFK=Math.max(maxFK,Math.hypot(...fp.map((v,j)=>v-x.position[j])));}
 for(let j=1;j<s.positions.length;j+=3)minFloor=Math.min(minFloor,s.positions[j]);}
 for(let i=0;i<48;i++){const ph=i/48;maxCross=Math.max(maxCross,crossings(m,skin(m,pose(m,clip,ph)).positions).length);probes++;}
 // Actual decoded glTF samples and normalized shortest-path quaternion interpolation, evaluated at key midpoints.
 for(let k=0;k<sampleCount-1;k++){const ph=(k+.5)/(sampleCount-1),ref=pose(m,clip,ph),angles=m.bones.map(()=>0);let rootY=0;for(const c of channels){assert(c.times[k+1]>c.times[k],"time monotonic");if(c.path==="translation"){rootY=(c.data[k*3+1]+c.data[(k+1)*3+1])*.5;}else{const u=c.data.slice(k*4,k*4+4),v=c.data.slice((k+1)*4,(k+2)*4);assert(Math.abs(Math.hypot(...u)-1)<1e-6,"quaternion");const sign=u.reduce((s,x,j)=>s+x*v[j],0)<0?-1:1;const w=u.map((x,j)=>(x+v[j]*sign)*.5);angles[c.node-1]=2*Math.atan2(w[0],w[3]);}}
 const s=skin(m,{...ref,angles,rootY});for(const x of ref.targets){const fp=s.transforms[m.legs[x.leg].hoof].p;maxDecoded=Math.max(maxDecoded,Math.hypot(...fp.map((v,j)=>v-x.position[j])));if(x.stance)stanceDrift=Math.max(stanceDrift,Math.abs(fp[2]-x.position[2]));}}
 assert(maxReach<1e-8&&maxFK<1e-8,"analytic IK");assert(minFloor>-.000001,"analytic ground");assert(maxCross===0,"sampled strict crossing");assert(maxDecoded<.007,"baked midpoint error");
 rows.push({clip,period,analyticPoses:241,crossingProbes:probes,maxCross,maxReach,maxFK,minFloor,maxDecoded,stanceDrift,keyframes:sampleCount});}
 report.push({tier,vertices:N,triangles:m.indices.length/3,bones:m.bones.length,bytes:bytes.length,rows});}
 return {checks,report};
}
console.log(JSON.stringify(auditDeer(buildDeer,deerPose,deerSkin,deerCrossings,exportDeer),null,2));
