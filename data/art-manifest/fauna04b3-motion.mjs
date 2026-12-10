import {motionMath,solveMotion3D} from "./fauna03-motion-ik.mjs";
import {smallPlan04} from "./fauna04b3-plan.mjs";
export function smallPose04(mesh,from,to,cycle,{curvature=.15,height=()=>0,rig=null}={}){
 if(!mesh.normalized)throw Error("normalized source required");
 const M=motionMath(),plan=smallPlan04(mesh,from,to,cycle,{curvature}),p=solveMotion3D(mesh,plan,{height,rig});
 const amplitude=mesh.kind==="gopher_tortoise"?.006:mesh.kind==="armadillo"?.018:mesh.kind==="opossum"?.048:.065,phase=plan.phase*Math.PI*2,move=Math.min(1,plan.speed/.08);
 for(const [k,name] of ["tail","tailMid","tailTip"].entries()){const j=mesh.bones.findIndex(b=>b.name===name);if(mesh.kind==='skink')p.rotations[j]=M.axis([.08,.07,.08][k]*.45*Math.sin(phase-k*.7),0);p.rotations[j]=M.qm(M.axis(amplitude*move*Math.sin(phase-k*.75),1),p.rotations[j]);}
 return p;
}
