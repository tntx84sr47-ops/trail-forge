import {motionPlan} from "./fauna03-motion-plan.mjs";
import {motionMath,prepareMotionRig,solveMotion3D} from "./fauna03-motion-ik.mjs";
import {exportSpatialReview,spatialReviewTrack} from "./fauna03-motion-gltf.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
export function auditSpatialExport(d){
 let checks=0,poses=0,crossingFrames=0,rows=[];const ok=(v,m)=>{checks++;if(!v)throw Error(m);},M=d.motionMath(),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function decode(raw){const b=new Uint8Array(Math.floor(raw.length*3/4)-(raw.endsWith("==")?2:raw.endsWith("=")?1:0));for(let i=0,j=0;i<raw.length;i+=4){const A=abc.indexOf(raw[i]),B=abc.indexOf(raw[i+1]),C=abc.indexOf(raw[i+2]),D=abc.indexOf(raw[i+3]);b[j++]=A<<2|B>>4;if(C>=0)b[j++]=(B&15)<<4|C>>2;if(D>=0)b[j++]=(C&3)<<6|D;}return b;}
 for(const build of [d.buildDeer,d.buildBoar,d.buildRaccoon])for(const tier of ["near","mid"]){
 const m=build(tier),g=d.exportSpatialReview(m),raw=decode(g.buffers[0].uri.split(",")[1]),dv=new DataView(raw.buffer),rig=d.prepareMotionRig(m),worldNode=g.nodes.length-1,parts=m.parts?m.parts.map(q=>({...m,indices:m.indices.slice(q.start*3,(q.start+q.count)*3)})):[m];let maxVertex=0,maxHoof=0,maxPen=0,maxWorld=0;
 ok(raw.length===g.buffers[0].byteLength&&g.animations.length===9,"document");ok(g.scenes[0].nodes[0]===worldNode&&g.nodes[worldNode].children.join(",")==="0,1","world hierarchy");
 const cache=new Map(),read=i=>{if(cache.has(i))return cache.get(i);const a=g.accessors[i],b=g.bufferViews[a.bufferView],dim={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type],size=a.componentType===5126?4:2;ok(b.byteOffset%4===0&&b.byteLength===a.count*dim*size&&b.byteOffset+b.byteLength<=raw.length,"accessor");const v=Array.from({length:a.count*dim},(_,j)=>a.componentType===5126?dv.getFloat32(b.byteOffset+j*size,true):dv.getUint16(b.byteOffset+j*size,true));ok(v.every(Number.isFinite),"finite");cache.set(i,v);return v;};
 const p=g.meshes[0].primitives[0];ok(read(p.attributes.POSITION).every((v,i)=>v===Math.fround(m.positions[i])),"mesh");ok(read(p.indices).every((v,i)=>v===m.indices[i]),"indices");
 for(const clip of g.animations){const [from,to]=clip.name.split("_to_"),track=d.spatialReviewTrack(m,from,to,{rig}),times=read(clip.samplers[0].input),channels=clip.channels.map(ch=>({node:ch.target.node,path:ch.target.path,values:read(clip.samplers[ch.sampler].output)}));ok(times.length===track.frames.length,"keys");
 for(let i=0;i<times.length;i++){if(i)ok(times[i]>times[i-1],"time");ok(Math.abs(times[i]-track.frames[i].time)<1e-6,"decoded time");}
 for(const ch of channels){const dim=ch.path==="rotation"?4:3;ok(ch.values.length===times.length*dim,"channel length");if(dim===4)for(let i=0;i<times.length;i++)ok(Math.abs(M.len(ch.values.slice(i*4,i*4+4))-1)<1e-6,"quaternion");}
 for(let i=0;i<times.length-1;i+=Math.max(1,Math.floor((times.length-1)/48))){
 const target=(times[i]+times[i+1])/2,opts={curvature:.25,span:3},base=d.motionPlan(m,from,to,-.5,opts).time;let lo=track.frames[i].cycle,hi=track.frames[i+1].cycle;for(let k=0;k<28;k++){const c=(lo+hi)/2;if(d.motionPlan(m,from,to,c,opts).time-base<target)lo=c;else hi=c;}
 const ref=d.solveMotion3D(m,d.motionPlan(m,from,to,(lo+hi)/2,opts),{rig}),pose={rootY:0,rotations:m.bones.map(()=>[0,0,0,1])};let root=[0,0,0],yaw=[0,0,0,1];
 for(const ch of channels){const dim=ch.path==="rotation"?4:3,a=ch.values.slice(i*dim,(i+1)*dim),b=ch.values.slice((i+1)*dim,(i+2)*dim),v=dim===4?M.unit(M.add(a,M.mul(b,M.dot(a,b)<0?-1:1))):M.mul(M.add(a,b),.5);if(ch.node===worldNode){if(dim===4)yaw=v;else root=v;}else if(ch.path==="translation")pose.rootY=v[1];else pose.rotations[ch.node-1]=v;}
 const s=d.skinFaunaReaction(m,pose),v=d.skinFaunaReaction(m,ref),rq=M.axis(ref.root.yaw,1),rp=[ref.root.x,0,ref.root.z];maxWorld=Math.max(maxWorld,M.len(M.sub(root,rp)));poses++;
 for(let k=0;k<s.positions.length;k+=3){const a=M.add(M.rot(yaw,s.positions.slice(k,k+3)),root),b=M.add(M.rot(rq,v.positions.slice(k,k+3)),rp);maxVertex=Math.max(maxVertex,M.len(M.sub(a,b)));maxPen=Math.max(maxPen,-a[1]);}
 for(const l of m.legs){const a=M.add(M.rot(yaw,s.transforms[l.hoof].p),root),b=M.add(M.rot(rq,v.transforms[l.hoof].p),rp);maxHoof=Math.max(maxHoof,M.len(M.sub(a,b)));}
 if(i%8===0){crossingFrames++;for(const part of parts)ok(d.deerCrossings(part,s.positions).length===0,"decoded crossing");}
 }}
 ok(maxHoof<.01&&maxVertex<.02&&maxPen<.01&&maxWorld<.001,"decoded tolerances "+m.kind+" "+JSON.stringify({maxHoof,maxVertex,maxPen,maxWorld}));rows.push({kind:m.kind,tier,bytes:raw.length,maxHoof,maxVertex,maxPen,maxWorld});
 }return {checks,poses,crossingFrames,rows};
}
console.log(JSON.stringify(auditSpatialExport({motionPlan,motionMath,prepareMotionRig,solveMotion3D,exportSpatialReview,spatialReviewTrack,skinFaunaReaction,buildDeer,buildBoar,buildRaccoon,deerCrossings}),null,2));
