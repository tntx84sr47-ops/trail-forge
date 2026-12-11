import {motionPlan} from "./fauna03-motion-plan.mjs";
import {motionMath,solveMotion3D,prepareMotionRig} from "./fauna03-motion-ik.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {buildAgeAnatomy} from "./fauna03-age-anatomy.mjs";
import {addAgeAntlers} from "./fauna03-age-antlers.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
export function auditSpatialMotion(d,kind){
 let checks=0,poses=0,crossingFrames=0,rows=[];const ok=(v,m)=>{checks++;if(!v)throw Error(m);},M=d.motionMath(),build={deer:d.buildDeer,boar:d.buildBoar,raccoon:d.buildRaccoon}[kind],fast=kind==="deer"?"gallop":"run",pairs=[["stand","walk"],["walk","trot"],["trot",fast],[fast,"sprint"],["sprint","sprint"],["sprint",fast],[fast,"trot"],["trot","walk"],["walk","stand"]];
 for(const tier of ["near","mid"])for(const stage of ["base","adultFemale","adultMale","juvenile"]){
 const source=build(tier),m=stage==="base"?source:d.addAgeAntlers(d.buildAgeAnatomy(source,stage)),rig=d.prepareMotionRig(m),parts=m.parts?m.parts.map(q=>({...m,indices:m.indices.slice(q.start*3,(q.start+q.count)*3)})):[m];let maxPen=0,maxFK=0,maxDrift=0,maxQ=0,maxDigit=0,maxRoll=0,maxTwist=0;
 for(const [from,to] of pairs)for(const curvature of [0,.25,-.25]){
 const height=curvature===0?()=>0:(x,z)=>.025*x+.035*z+.005*Math.sin(z*4);let prev=null;
 for(let i=0;i<=48;i++){
 const cycle=-.5+i/12,plan=d.motionPlan(m,from,to,cycle,{curvature}),p=d.solveMotion3D(m,plan,{height,rig}),s=d.skinFaunaReaction(m,p),q=M.axis(p.root.yaw,1);poses++;
 ok(p.reachable&&Number.isFinite(p.rootY),"reach "+kind+" "+tier+" "+stage+" "+from+" "+to);ok(plan.speed>=0&&(!prev||plan.time>prev.plan.time),"time");maxRoll=Math.max(maxRoll,Math.abs(p.roll));maxTwist=Math.max(maxTwist,Math.abs(p.twist));
 for(const rot of p.rotations){const err=Math.abs(M.len(rot)-1);maxQ=Math.max(maxQ,err);ok(err<1e-10,"quaternion");}
 for(let j=0;j<s.positions.length;j+=3){const v=M.rot(q,s.positions.slice(j,j+3));maxPen=Math.max(maxPen,height(v[0]+p.root.x,v[2]+p.root.z)-v[1]);}ok(maxPen<1e-7,"surface "+kind+" "+stage+" "+from+" "+to+" "+maxPen);
 for(const t of p.targets){const l=m.legs[t.leg],v=s.transforms[l.hoof].p,error=M.len(M.sub(v,t.position));maxFK=Math.max(maxFK,error,t.error);ok(error<1e-7&&t.error<1e-7,"FK");const w=M.rot(q,v);ok(Math.hypot(w[0]+p.root.x-t.world[0],w[2]+p.root.z-t.world[1])<1e-7,"world position");
 if(prev&&t.stance){const old=prev.p.targets[t.leg];if(old.stance&&old.step===t.step){const drift=Math.hypot(t.world[0]-old.world[0],t.world[1]-old.world[1]);maxDrift=Math.max(maxDrift,drift);ok(drift<1e-10,"stance");}}
 for(const j of l.digits??[]){const angle=2*Math.acos(Math.min(1,Math.abs(p.rotations[j][3])));maxDigit=Math.max(maxDigit,angle);ok(!t.stance||angle<1e-8,"stance digit");}}
 if(i%8===0){crossingFrames++;for(const part of parts)ok(d.deerCrossings(part,s.positions).length===0,"cross "+kind+" "+tier+" "+stage+" "+from+" "+to);}
 if((from==="stand"&&cycle<0)||(to==="stand"&&cycle>3)){ok(plan.speed===0&&p.targets.every(t=>t.stance&&t.lift===0),"stand");}
 prev={p,plan};
 }}
 rows.push({kind,tier,stage,maxPen,maxFK,maxDrift,maxQ,maxDigit,maxRoll,maxTwist,vertexScans:rig.vertexScans,soleVertices:rig.soleVertices});
 }return {checks,poses,crossingFrames,rows};
}
const kinds=process.argv.slice(2);for(const k of kinds.length?kinds:["deer","boar","raccoon"])console.log(JSON.stringify(auditSpatialMotion({motionPlan,motionMath,solveMotion3D,prepareMotionRig,skinFaunaReaction,buildDeer,buildBoar,buildRaccoon,buildAgeAnatomy,addAgeAntlers,deerCrossings},k),null,2));
