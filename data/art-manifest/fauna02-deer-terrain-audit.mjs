import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose,deerSkin} from "./fauna02-deer-motion.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
import {deerTerrainPose,deerRunConfig} from "./fauna02-deer-terrain.mjs";
import {deerTransition} from "./fauna02-deer-transition.mjs";
import {deerPortablePose,makeDeerMotionGltf} from "./fauna02-deer-motion-gltf.mjs";
export function auditTerrain({buildDeer,deerPose,deerSkin,deerCrossings,deerTerrainPose,deerTransition,deerRunConfig,deerPortablePose,makeDeerMotionGltf}){
 let checks=0;const assert=(x,m)=>{checks++;if(!x)throw Error(m);};
 const heights={flat:(x,z)=>0,up:(x,z)=>.18*z,down:(x,z)=>-.18*z,rolling:(x,z)=>.055*Math.sin(4*z)+.02*Math.cos(7*z),cross:(x,z)=>.10*z+.08*x},pairs=[["walk","trot"],["trot","gallop"],["gallop","trot"],["trot","walk"]];
 const out={poses:0,crossProbes:0,maxCross:0,penetration:0,sole:0,drift:0,fk:0,baselinePenetration:0,baselineSole:0,air:0,transitionCross:0,transitionPen:0,transitionDrift:0,transitionFK:0,splice:0,decoded:[]};
 function clearance(m,s,h,wz,leg){let min=Infinity;for(let j=0;j<m.positions.length/3;j++){if(leg!==undefined&&(m.joints[j*4]!==m.legs[leg].hoof||m.weights[j*4]<.999999))continue;const [x,y,z]=s.positions.slice(j*3,j*3+3);min=Math.min(min,y-h(x,z+wz));}return min;}
 function verify(m,p,h,prev,crossProbe,transition){out.poses++;assert(p.reachable,"reach");const s=deerSkin(m,p),pen=Math.max(0,-clearance(m,s,h,p.worldZ));assert(pen<1e-7,"ground penetration");const pk=transition?"transitionPen":"penetration",fk=transition?"transitionFK":"fk",dk=transition?"transitionDrift":"drift",ck=transition?"transitionCross":"maxCross";out[pk]=Math.max(out[pk],pen);
 for(const t of p.targets){const fp=s.transforms[m.legs[t.leg].hoof].p,err=Math.hypot(...fp.map((x,i)=>x-t.position[i]));assert(err<1e-7,"FK");out[fk]=Math.max(out[fk],err);if(t.stance){const sole=Math.abs(clearance(m,s,h,p.worldZ,t.leg));assert(sole<1e-7,"sole contact");out.sole=Math.max(out.sole,sole);if(prev?.targets[t.leg].stance&&(!transition||p.contacts[t.leg].step===prev.contacts[t.leg].step)){const drift=Math.abs(t.worldZ-prev.targets[t.leg].worldZ);assert(drift<1e-7,"stance slide");out[dk]=Math.max(out[dk],drift);}}}
 if(crossProbe){out.crossProbes++;const n=deerCrossings(m,s.positions).length;assert(n===0,"sampled crossing");out[ck]=Math.max(out[ck],n);}
 }
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 for(const tier of ["near","mid"]){const m=buildDeer(tier);
 for(const [name,h] of Object.entries(heights))for(const gait of ["walk","trot","gallop"]){const c=deerRunConfig(gait);let prev=null;for(let i=0;i<=192;i++){const u=i/96,p=deerTerrainPose(m,gait,u,{worldZ:u*c.stride,height:h});verify(m,p,h,prev,i%8===0,false);if(gait==="gallop"&&name==="flat"&&tier==="near"&&i<96&&p.airborne)out.air++;prev=p;
 if(gait!=="gallop"&&name!=="flat"){const old=deerPose(m,gait,u);old.rootY+=h(0,p.worldZ);const s=deerSkin(m,old);out.baselinePenetration=Math.max(out.baselinePenetration,-clearance(m,s,h,p.worldZ));for(const t of old.targets)if(t.stance)out.baselineSole=Math.max(out.baselineSole,Math.abs(clearance(m,s,h,p.worldZ,t.leg)));}
 }}
 for(const [from,to] of pairs)for(const h of [heights.flat,heights.up,heights.rolling]){let prev=null;for(let i=0;i<=360;i++){const u=-.5+4*i/360,p=deerTransition(m,from,to,u,{height:h});verify(m,p,h,prev,i%12===0,true);prev=p;}}
 const g=makeDeerMotionGltf(tier),b64=g.buffers[0].uri.split(",")[1],bytes=[];for(let i=0;i<b64.length;i+=4){const a=alphabet.indexOf(b64[i]),b=alphabet.indexOf(b64[i+1]),c=alphabet.indexOf(b64[i+2]),d=alphabet.indexOf(b64[i+3]);bytes.push(a*4+(b>>4));if(c>=0)bytes.push(((b&15)<<4)|(c>>2));if(d>=0)bytes.push(((c&3)<<6)|d);}
 assert(bytes.length===g.buffers[0].byteLength,"buffer length");const dv=new DataView(Uint8Array.from(bytes).buffer);
 function read(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],d={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type];assert(a.componentType===5126&&v.byteOffset%4===0&&v.byteOffset+v.byteLength<=bytes.length&&v.byteLength===a.count*d*4,"motion accessor");return Array.from({length:a.count*d},(_,j)=>dv.getFloat32(v.byteOffset+j*4,true));}
 for(const a of g.animations){let max=0,stance=0,pen=0;const ch=a.channels.map(c=>({node:c.target.node,path:c.target.path,values:read(a.samplers[c.sampler].output),times:read(a.samplers[c.sampler].input)})),n=a.extras.sampleCount;for(const c of ch){assert(c.times.length===n,"sample count");for(let i=1;i<n;i++)assert(c.times[i]>c.times[i-1],"time monotonic");}
 for(let i=0;i<n-1;i++){const phase=(i+.5)/(n-1),p=deerPortablePose(m,a.name,phase),angles=m.bones.map(()=>0);let rootY=0;for(const c of ch){const v=c.values;if(c.path==="translation")rootY=(v[i*3+1]+v[(i+1)*3+1])/2;else{const u=v.slice(i*4,i*4+4),w=v.slice((i+1)*4,(i+2)*4);assert(Math.abs(Math.hypot(...u)-1)<1e-6,"quaternion");const sign=u.reduce((s,x,j)=>s+x*w[j],0)<0?-1:1;angles[c.node-1]=2*Math.atan2(u[0]+sign*w[0],u[3]+sign*w[3]);}}
 const s=deerSkin(m,{...p,rootY,angles});pen=Math.max(pen,-clearance(m,s,heights.flat,0));for(const t of p.targets){const fp=s.transforms[m.legs[t.leg].hoof].p,d=Math.hypot(...fp.map((v,j)=>v-t.position[j]));max=Math.max(max,d);if(t.stance)stance=Math.max(stance,Math.abs(fp[2]-t.position[2]));}}
 if(!a.extras.loop){for(const phase of [0,1]){const p=deerPortablePose(m,a.name,phase),q=deerTerrainPose(m,phase===0?p.from:p.to,p.cycle,{worldZ:p.worldZ});for(const t of p.targets){const err=Math.hypot(...t.position.map((v,j)=>v-q.targets[t.leg].position[j]));assert(err<1e-8,"steady splice");out.splice=Math.max(out.splice,err);}assert(Math.max(...p.angles.map((v,j)=>Math.abs(v-q.angles[j])))<1e-8&&Math.abs(p.rootY-q.rootY)<1e-8,"splice pose");}}
 assert(max<.009,"decoded hoof deviation");assert(pen<.009,"decoded penetration");out.decoded.push({tier,clip:a.name,max,stance,pen,keys:n});}
 }
 assert(out.air>0,"gallop aerial phase");return {checks,...out};
}
console.log(JSON.stringify(auditTerrain({buildDeer,deerPose,deerSkin,deerCrossings,deerTerrainPose,deerTransition,deerRunConfig,deerPortablePose,makeDeerMotionGltf}),null,2));
