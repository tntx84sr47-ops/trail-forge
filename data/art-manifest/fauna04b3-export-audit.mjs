import {smallPlan04} from "./fauna04b3-plan.mjs";
import {smallPose04} from "./fauna04b3-motion.mjs";
import {motionMath,prepareMotionRig,solveMotion3D} from "./fauna03-motion-ik.mjs";
import {exportSmall04,smallTrack04,makeSmallAtlas04,smallKinds04} from "./fauna04b3-gltf.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
import {buildSmall04} from "./fauna04b3-mesh.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
export function auditSmallExport04(d,kind){
 let checks=0,poses=0,crossingFrames=0,rows=[];const ok=(v,m)=>{checks++;if(!v)throw Error(m);},M=d.motionMath(),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function decode(raw){const b=new Uint8Array(Math.floor(raw.length*3/4)-(raw.endsWith("==")?2:raw.endsWith("=")?1:0));for(let i=0,j=0;i<raw.length;i+=4){const A=abc.indexOf(raw[i]),B=abc.indexOf(raw[i+1]),C=abc.indexOf(raw[i+2]),D=abc.indexOf(raw[i+3]);b[j++]=A<<2|B>>4;if(C>=0)b[j++]=(B&15)<<4|C>>2;if(D>=0)b[j++]=(C&3)<<6|D;}return b;}
 for(const tier of ["near","mid"]){
 const source=d.buildSmall04(kind,tier),atlas=d.makeSmallAtlas04(kind,tier),m=atlas.mesh,g=d.exportSmall04(kind,tier,{atlas}),raw=decode(g.buffers[0].uri.split(",")[1]),dv=new DataView(raw.buffer),norm=d.buildSmall04(kind,tier,{normalized:true}),rig=d.prepareMotionRig(norm),sc=source.scale,worldNode=g.nodes.length-1,parts=[source];let maxVertex=0,maxHoof=0,maxPen=0,maxWorld=0;
 ok(raw.length===g.buffers[0].byteLength&&g.animations.length===5&&g.images.length===3&&g.samplers[0].minFilter===9729,"document");ok(g.scenes[0].nodes[0]===worldNode&&g.nodes[worldNode].children.join(",")==="0,1","world hierarchy");
 const cache=new Map(),read=i=>{if(cache.has(i))return cache.get(i);const a=g.accessors[i],b=g.bufferViews[a.bufferView],dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],size=a.componentType===5126?4:2;ok(b.byteOffset%4===0&&b.byteLength===a.count*dim*size&&b.byteOffset+b.byteLength<=raw.length,"accessor");const v=Array.from({length:a.count*dim},(_,j)=>a.componentType===5126?dv.getFloat32(b.byteOffset+j*size,true):dv.getUint16(b.byteOffset+j*size,true));ok(v.every(Number.isFinite),"finite");cache.set(i,v);return v;};
 const p=g.meshes[0].primitives[0];ok(read(p.attributes.POSITION).every((v,i)=>v===Math.fround(m.positions[i])),"mesh");ok(read(p.indices).every((v,i)=>v===m.indices[i]),"indices");for(const [key,k] of [["NORMAL","normals"],["JOINTS_0","joints"],["WEIGHTS_0","weights"],["TEXCOORD_0","uv"],["TANGENT","tangents"]])ok(read(p.attributes[key]).every((v,i)=>v===Math.fround(m[k][i])),"attribute "+key);ok(atlas.overlapPixels===0&&m.indices.every((v,i)=>m.sourceVertices[v]===source.indices[i]),"atlas geometry parity");
 for(const clip of g.animations){const [from,to]=clip.name.split("_to_"),track=d.smallTrack04(m,from,to,{rig}),times=read(clip.samplers[0].input),channels=clip.channels.map(ch=>({node:ch.target.node,path:ch.target.path,values:read(clip.samplers[ch.sampler].output)}));ok(times.length===track.frames.length,"keys");
 for(let i=0;i<times.length;i++){if(i)ok(times[i]>times[i-1],"time");ok(Math.abs(times[i]-track.frames[i].time)<1e-6,"decoded time");}
 for(const ch of channels){const dim=ch.path==="rotation"?4:3;ok(ch.values.length===times.length*dim,"channel length");if(dim===4)for(let i=0;i<times.length;i++)ok(Math.abs(M.len(ch.values.slice(i*4,i*4+4))-1)<1e-6,"quaternion");}
 for(let i=0;i<times.length-1;i++){
 const target=(times[i]+times[i+1])/2,opts={curvature:.15,span:3},base=d.smallPlan04(norm,from,to,-.5,opts).time;let lo=track.frames[i].cycle,hi=track.frames[i+1].cycle;for(let k=0;k<28;k++){const c=(lo+hi)/2;if(d.smallPlan04(norm,from,to,c,opts).time-base<target)lo=c;else hi=c;}
 const ref=d.smallPose04(norm,from,to,(lo+hi)/2,{...opts,rig});ref.rootY*=sc;ref.root={...ref.root,x:ref.root.x*sc,z:ref.root.z*sc};const pose={rootY:0,rotations:m.bones.map(()=>[0,0,0,1])};let root=[0,0,0],yaw=[0,0,0,1];
 for(const ch of channels){const dim=ch.path==="rotation"?4:3,a=ch.values.slice(i*dim,(i+1)*dim),b=ch.values.slice((i+1)*dim,(i+2)*dim),v=dim===4?M.unit(M.add(a,M.mul(b,M.dot(a,b)<0?-1:1))):M.mul(M.add(a,b),.5);if(ch.node===worldNode){if(dim===4)yaw=v;else root=v;}else if(ch.path==="translation")pose.rootY=v[1];else pose.rotations[ch.node-1]=v;}
 const s=d.skinFaunaReaction(m,pose),v=d.skinFaunaReaction(m,ref),rq=M.axis(ref.root.yaw,1),rp=[ref.root.x,0,ref.root.z];maxWorld=Math.max(maxWorld,M.len(M.sub(root,rp)));poses++;
 for(let k=0;k<s.positions.length;k+=3){const a=M.add(M.rot(yaw,s.positions.slice(k,k+3)),root),b=M.add(M.rot(rq,v.positions.slice(k,k+3)),rp);maxVertex=Math.max(maxVertex,M.len(M.sub(a,b)));maxPen=Math.max(maxPen,-a[1]);}
 for(const l of m.legs){const a=M.add(M.rot(yaw,s.transforms[l.hoof].p),root),b=M.add(M.rot(rq,v.transforms[l.hoof].p),rp);maxHoof=Math.max(maxHoof,M.len(M.sub(a,b)));}
 if(i%8===0){crossingFrames++;const pos=source.positions.slice();for(let j=0;j<m.sourceVertices.length;j++)pos.splice(m.sourceVertices[j]*3,3,...s.positions.slice(j*3,j*3+3));for(const part of parts)ok(d.deerCrossings(part,pos).length===0,"decoded crossing");}
 }}
 ok(maxHoof<.008&&maxVertex<.012&&maxPen<.003&&maxWorld<.001,"decoded tolerances "+m.kind+" "+JSON.stringify({maxHoof,maxVertex,maxPen,maxWorld}));rows.push({kind:m.kind,tier,bytes:raw.length,maxHoof,maxVertex,maxPen,maxWorld});
 }return {checks,poses,crossingFrames,rows};
}
const kinds=process.argv.slice(2);for(const k of kinds.length?kinds:smallKinds04)console.log(JSON.stringify(auditSmallExport04({smallPlan04,smallPose04,motionMath,prepareMotionRig,exportSmall04,smallTrack04,makeSmallAtlas04,skinFaunaReaction,buildSmall04,deerCrossings},k),null,2));
