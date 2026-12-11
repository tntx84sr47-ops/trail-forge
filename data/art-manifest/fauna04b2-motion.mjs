import {birdProfileB2} from "./fauna04b2-profiles.mjs";
import {birdPose04} from "./fauna04b-motion.mjs";
import {motionMath} from "./fauna03-motion-ik.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
export function birdPoseB2(mesh,clip,phase){
 const d=birdProfileB2(mesh.kind),M=motionMath(),{axis,qm,cl}=M,t=phase,tau=2*Math.PI,sm=x=>{x=cl(x,0,1);return x*x*(3-2*x);};
 if(clip==="display"&&mesh.kind!=="peacock")throw Error("display species");
 const display=clip==="display",p=birdPose04(mesh,display?"idle":clip,phase,d),q=p.rotations,id=n=>mesh.bones.findIndex(b=>b.name===n);
 if(mesh.kind==="crane"||mesh.kind==="flamingo"){q[id("neck")]=axis(-.37*p.flight+.018*Math.sin(tau*t),0);q[id("head")]=axis(.23*p.flight+.025*Math.sin(tau*t),0);}
 if(mesh.kind==="bird"){const f=p.unfold;q[id("tail")]=qm(q[id("tail")],axis(-0.16*(1-f),0));for(const w of mesh.wings){const a=.18*Math.sin(tau*t)*f;q[w.tip]=qm(q[w.tip],axis(w.sign*a,2));q[w.upper]=qm(axis(-w.sign*0.1*(1-f),1),q[w.upper]);}}
 const spread=display?sm(t/.24)*(1-sm((t-.76)/.24)):0;
 if(mesh.kind==="peacock"){for(const f of mesh.fan){const lift=.10+1.31*spread,angle=-f.u*(.055+1.08*spread),tremor=.018*spread*Math.sin(tau*t*5+f.u*2);q[f.joint]=qm(axis(angle+tremor,2),qm(axis(lift,0),axis(-f.u*.04*(1-spread),1)));}q[mesh.crestJoint]=axis(.075*Math.sin(tau*t)*spread,0);}
 const s=skinFaunaReaction(mesh,{rootY:0,rotations:q}),min=Math.min(...s.positions.filter((_,i)=>i%3===1));
 return {...p,clip,rotations:q,rootY:-min+p.altitude,period:display?4.8:p.period,loop:display?false:p.loop,spread};
}
