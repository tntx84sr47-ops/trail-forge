import {buildSmall04} from "./fauna04b3-mesh.mjs";
import {smallPose04} from "./fauna04b3-motion.mjs";
import {motionMath,prepareMotionRig} from "./fauna03-motion-ik.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
export function auditTortoiseDome04(d){
 const M=d.motionMath(),rows=[];let checks=0;
 for(const tier of ["near","mid"]){const m=d.buildSmall04("gopher_tortoise",tier,{normalized:true}),rig=d.prepareMotionRig(m),sp=m.bones.findIndex(b=>b.name==="spine"),ids=[];for(let j=0;j<m.positions.length;j+=3){const [x,y,z]=m.positions.slice(j,j+3);if(z>-.155&&z<.14&&y>.25){if(m.joints[j/3*4]!==sp||m.weights[j/3*4]!==1)throw Error("dome weight");ids.push(j);}}if(ids.length!==28)throw Error("dome region count");let max=0;for(const [a,b] of [["stand","walk"],["walk","run"],["run","run"],["run","walk"],["walk","stand"]])for(let i=0;i<=48;i++){const q=d.smallPose04(m,a,b,-.5+i/12,{rig,curvature:.15}),s=d.skinFaunaReaction(m,q);for(const j of ids){const e=Math.abs(M.len(M.sub(s.positions.slice(j,j+3),s.positions.slice(ids[0],ids[0]+3)))-M.len(M.sub(m.positions.slice(j,j+3),m.positions.slice(ids[0],ids[0]+3))));max=Math.max(max,e);checks++;if(e>1e-9)throw Error("dome distance");}}rows.push({tier,vertices:ids.length,max});}
 return {checks,rows};
}
console.log(JSON.stringify(auditTortoiseDome04({buildSmall04,smallPose04,prepareMotionRig,motionMath,skinFaunaReaction}),null,2));
