// Offline feasibility only: planned same-prop transition. No action authority.
export class WoodGripLockReview {
 constructor(T,j,root){this.T=T;this.j=j;this.socket=root.getObjectByName('hero-held-tool');this.off=root.getObjectByName('offhand');this.restP=this.socket.position.clone();this.restQ=this.socket.quaternion.clone();this.owned=false;this.w=0;this.direction=false;this.elapsed=0;this.startWeight=0;this.v=Array.from({length:12},()=>new T.Vector3());this.m=new T.Matrix4();this.inv=new T.Matrix4();this.local=new T.Matrix4();this.q=new T.Quaternion();this.baseQ=new T.Quaternion();this.p=new T.Vector3();this.scale=new T.Vector3();this.entryP=new T.Vector3();this.entryQ=new T.Quaternion();this.startP=new T.Vector3();this.startQ=new T.Quaternion();this.propP=new T.Vector3();this.propQ=new T.Quaternion();this.endP=new T.Vector3(0,.32,.29);this.endQ=new T.Quaternion();this.grips=[new T.Vector3(-.18,-.14,-.02),new T.Vector3(.18,-.14,-.02)];this.legacyGrip=new T.Vector3(0,this.restP.y,0).sub(this.restP).applyQuaternion(this.restQ.clone().invert());this.rightMarker=this.legacyGrip.clone();this.palm=new T.Vector3();this.offset=new T.Vector3();this.goal=new T.Vector3();}
 release(){if(this.owned){this.socket.position.copy(this.restP);this.socket.quaternion.copy(this.restQ);this.owned=false;}}
 reset(){this.release();this.w=0;this.direction=false;this.elapsed=0;this.startWeight=0;}
 arm(a,side,target,weight){const [,dir,pole,u,v,x,y,z,elbow]=this.v;const A=-a.elbow.position.y,B=-this.restP.y;dir.copy(target).sub(a.shoulder.position);const d=dir.length();if(d<1e-5||d>=A+B-.005||d<=Math.abs(A-B)+.005)return false;dir.multiplyScalar(1/d);pole.set(side*.40,-1,-.20).addScaledVector(dir,-pole.dot(dir)).normalize();const along=(A*A-B*B+d*d)/(2*d),height=Math.sqrt(Math.max(0,A*A-along*along));elbow.copy(dir).multiplyScalar(along).addScaledVector(pole,height);u.copy(elbow).normalize();v.copy(target).sub(a.shoulder.position).sub(elbow).normalize();x.crossVectors(u,v).negate().normalize();y.copy(u).negate();z.crossVectors(x,y).normalize();this.q.setFromRotationMatrix(this.m.makeBasis(x,y,z));a.shoulder.quaternion.slerp(this.q,weight);const bend=-Math.acos(Math.max(-1,Math.min(1,u.dot(v))));a.elbow.rotation.x+=(bend-a.elbow.rotation.x)*weight;return true;}
 apply(dt,safe,kind,requested=true){this.release();const s=this.socket,j=this.j;if(!safe||kind!=='wood'||!s||!this.off||!s.children.length||this.off.children.length||!Number.isFinite(dt)||dt<=0||dt>.1||s.parent!==j.armR.elbow||j.armL.shoulder.parent!==j.torso||j.armR.shoulder.parent!==j.torso){this.reset();return false;}
 // Capture the unmodified socket in torso coordinates every frame. During
 // planned release blend toward the live baseline, not a stale world pose.
 j.torso.updateWorldMatrix(true,true);this.inv.copy(j.torso.matrixWorld).invert();this.local.multiplyMatrices(this.inv,s.matrixWorld).decompose(this.startP,this.startQ,this.scale);
 if(requested!==this.direction){this.entryP.copy(this.w>0?this.propP:this.startP);this.entryQ.copy(this.w>0?this.propQ:this.startQ);this.startWeight=this.w;this.elapsed=0;this.direction=requested;}
 if(!requested&&this.w===0)return false;
 this.elapsed=Math.min(.65,this.elapsed+dt);const u=this.elapsed/.65,e=u*u*(3-2*u);
 this.w=this.startWeight+((requested?1:0)-this.startWeight)*e;if(this.w===0)return false;
 const t=this.w;this.propP.copy(this.entryP).lerp(requested?this.endP:this.startP,e);this.propQ.copy(this.entryQ).slerp(requested?this.endQ:this.startQ,e);this.propP.z+=.10*Math.sin(Math.PI*e);
 // Each hand pursues its marker in the very same interpolated prop frame.
 // Unreachable intermediate markers do not overwrite that arm's FK.
 // Preserve actual right palm alignment to a migrating marker; legacy marker is outside the wood surface.
 this.rightMarker.copy(this.legacyGrip).lerp(this.grips[1],t);
 this.goal.copy(this.rightMarker).applyQuaternion(this.propQ).add(this.propP);this.arm(j.armR,1,this.goal,t);
 j.torso.updateWorldMatrix(true,true);this.inv.copy(j.torso.matrixWorld).invert();this.palm.set(0,this.restP.y,0).applyMatrix4(j.armR.elbow.matrixWorld).applyMatrix4(this.inv);
 // Bounded correction only near the actual wood surface; avoid pulling the prop into the body.
 const gap=Math.abs(Math.hypot(this.rightMarker.y+.14,this.rightMarker.z-.05)-.0675);
 const w=Math.max(0,1-gap/.025);this.offset.copy(this.palm).sub(this.goal);const length=this.offset.length();if(length>1e-8)this.propP.addScaledVector(this.offset,Math.min(1,.015/length)*w);
 this.goal.copy(this.grips[0]).applyQuaternion(this.propQ).add(this.propP);this.arm(j.armL,-1,this.goal,t);
 j.torso.updateWorldMatrix(true,true);this.m.compose(this.propP,this.propQ,this.scale.set(1,1,1)).premultiply(j.torso.matrixWorld);this.inv.copy(j.armR.elbow.matrixWorld).invert();this.local.multiplyMatrices(this.inv,this.m).decompose(this.p,this.q,this.scale);s.position.copy(this.p);s.quaternion.copy(this.q);this.owned=true;return true;}
}
