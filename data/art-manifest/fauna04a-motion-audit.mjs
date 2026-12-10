import {buildFauna04} from "./fauna04a-mesh.mjs";
import {wildPlan} from "./fauna04a-motion-plan.mjs";
import {motionMath,prepareMotionRig,solveMotion3D} from "./fauna03-motion-ik.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
export function auditWildMotion(d){
 const M=d.motionMath();let checks=0,poses=0,crossingFrames=0;const rows=[],ok=(v,m)=>{checks++;if(!v)throw Error(m);};
 for(const kind of ["wolf","fox","rabbit"])for(const tier of ["near","mid"]){const m=d.buildFauna04(kind,tier),rig=d.prepareMotionRig(m),V=m.positions.length/3,T=m.indices.length/3,edges=new Map(),g=kind==="rabbit"?["stand","walk","hop","bound"]:["stand","walk","trot","run"],pairs=[[g[0],g[1]],[g[1],g[2]],[g[2],g[3]],[g[3],g[3]],[g[3],g[2]],[g[2],g[1]],[g[1],g[0]]];let maxPen=0,maxFK=0,maxDrift=0,maxCross=0,bad=[];
 ok(T<=1500,"budget");for(let i=0;i<V;i++){ok(Math.abs(M.len(m.normals.slice(i*3,i*3+3))-1)<1e-8,"normal");ok(Math.abs(m.weights.slice(i*4,i*4+4).reduce((s,x)=>s+x,0)-1)<1e-8,"weights");}
 for(let i=0;i<m.indices.length;i+=3)for(let j=0;j<3;j++){const a=m.indices[i+j],b=m.indices[i+(j+1)%3],k=Math.min(a,b)+":"+Math.max(a,b),e=edges.get(k)??[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e);}for(const e of edges.values())ok(e[0]===2&&e[1]===0,"manifold");ok(V-edges.size+T===2,"Euler");ok(d.deerCrossings(m,m.positions).length===0,"bind crossing");
 for(const [from,to] of pairs)for(const curvature of [0,.18,-.18]){const height=curvature===0?()=>0:(x,z)=>.014*x+.020*z+.002*Math.sin(4*z);let prev=null,localCross=0,localPen=0,localBad=0;
 for(let i=0;i<=72;i++){const plan=d.wildPlan(m,from,to,-.5+i/18,{curvature}),p=d.solveMotion3D(m,plan,{rig,height}),s=d.skinFaunaReaction(m,p),q=M.axis(p.root.yaw,1);poses++;if(!p.reachable)localBad++;
 for(const a of p.rotations)ok(Math.abs(M.len(a)-1)<1e-10,"quaternion");
 for(let j=0;j<s.positions.length;j+=3){const w=M.rot(q,s.positions.slice(j,j+3));localPen=Math.max(localPen,height(w[0]+p.root.x,w[2]+p.root.z)-w[1]);}
 for(const t of p.targets){const error=M.len(M.sub(s.transforms[m.legs[t.leg].hoof].p,t.position));maxFK=Math.max(maxFK,error);ok(error<1e-7,"FK");const old=prev?.targets[t.leg];if(t.stance&&old?.stance&&old.step===t.step){const e=M.len(M.sub(t.world,old.world));maxDrift=Math.max(maxDrift,e);ok(e<1e-10,"anchor");}}
 if(i%3===0){crossingFrames++;localCross=Math.max(localCross,d.deerCrossings(m,s.positions).length);}prev=p;}
 maxPen=Math.max(maxPen,localPen);maxCross=Math.max(maxCross,localCross);if(localBad||localCross||localPen>1e-7)bad.push({from,to,curvature,localBad,localCross,localPen});
 }
 rows.push({kind,tier,V,T,bones:m.bones.length,maxPen,maxFK,maxDrift,maxCross,bad});
 }return {checks,poses,crossingFrames,rows};
}
const result=auditWildMotion({buildFauna04,wildPlan,motionMath,prepareMotionRig,solveMotion3D,skinFaunaReaction,deerCrossings});console.log(JSON.stringify(result,null,2));if(result.rows.some(r=>r.bad.length))throw Error("motion gate failed");
