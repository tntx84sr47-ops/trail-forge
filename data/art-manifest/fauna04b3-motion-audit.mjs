import {buildSmall04} from "./fauna04b3-mesh.mjs";
import {smallPose04} from "./fauna04b3-motion.mjs";
import {motionMath,prepareMotionRig} from "./fauna03-motion-ik.mjs";
import {skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
export function auditSmallMotion04(d,kinds=["armadillo","opossum","iguana","anolis_green","anolis_brown","gecko","skink","gopher_tortoise"]){
 const M=d.motionMath(),rows=[];let checks=0,poses=0,frames=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
 for(const kind of kinds)for(const tier of ["near","mid"]){
 const m=d.buildSmall04(kind,tier,{normalized:true}),scaled=d.buildSmall04(kind,tier),rig=d.prepareMotionRig(m),edges=new Map(),V=m.positions.length/3,T=m.indices.length/3;let pen=0,fk=0,drift=0;
 ok(T<=1500&&V-2===T/2,"budget Euler");ok(m.indices.every((v,i)=>v===scaled.indices[i]),"scale topology");ok(m.positions.every((v,i)=>v*scaled.scale===scaled.positions[i]),"scale positions");ok(d.deerCrossings(m,m.positions).length===0,"bind crossing");
 for(let i=0;i<V;i++){ok(Math.abs(M.len(m.normals.slice(i*3,i*3+3))-1)<1e-8,"normal");ok(Math.abs(m.weights.slice(i*4,i*4+4).reduce((s,v)=>s+v,0)-1)<1e-8,"weights");ok(m.joints.slice(i*4,i*4+4).every(j=>Number.isInteger(j)&&j>=0&&j<m.bones.length),"joint");}
 for(let i=0;i<m.indices.length;i+=3)for(let j=0;j<3;j++){const a=m.indices[i+j],b=m.indices[i+(j+1)%3],k=Math.min(a,b)+":"+Math.max(a,b),e=edges.get(k)??[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e);}for(const e of edges.values())ok(e[0]===2&&e[1]===0,"manifold");ok(V-edges.size+T===2,"Euler");
 for(const [from,to] of [["stand","walk"],["walk","run"],["run","run"],["run","walk"],["walk","stand"]])for(const curvature of [0,.15,-.15]){
 const height=curvature===0?()=>0:(x,z)=>.009*x+.012*z+.001*Math.sin(z*4);let prev=null;
 for(let i=0;i<=48;i++){const p=d.smallPose04(m,from,to,-.5+i/12,{curvature,height,rig}),s=d.skinFaunaReaction(m,p),q=M.axis(p.root.yaw,1);poses++;ok(p.reachable,"reach");for(const rot of p.rotations)ok(Math.abs(M.len(rot)-1)<1e-9,"quaternion");
 for(let j=0;j<s.positions.length;j+=3){const v=M.rot(q,s.positions.slice(j,j+3));pen=Math.max(pen,height(v[0]+p.root.x,v[2]+p.root.z)-v[1]);}ok(pen<1e-8,"surface");
 for(const t of p.targets){const e=M.len(M.sub(s.transforms[m.legs[t.leg].hoof].p,t.position));fk=Math.max(fk,e);ok(e<1e-8,"FK");const old=prev?.targets[t.leg];if(t.stance&&old?.stance&&t.step===old.step){const n=M.len(M.sub(t.world,old.world));drift=Math.max(drift,n);ok(n<1e-10,"stance drift");}}
 if(i%3===0){frames++;ok(d.deerCrossings(m,s.positions).length===0,"crossing");}prev=p;
 }}
 rows.push({kind,tier,tri:T,scale:scaled.scale,pen,fk,drift});
 }return {checks,poses,frames,rows};
}
console.log(JSON.stringify(auditSmallMotion04({buildSmall04,smallPose04,prepareMotionRig,motionMath,skinFaunaReaction,deerCrossings}),null,2));
