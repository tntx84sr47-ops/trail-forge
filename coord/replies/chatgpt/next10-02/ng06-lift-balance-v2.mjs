// Offline stationary lift feasibility. Mass points are a heuristic, not dynamics.
export class LiftBalanceReview {
 constructor(T,j,root){this.T=T;this.j=j;this.root=root;this.saved=[];this.legs=[j.legL,j.legR];this.feet=this.legs.map(()=>new T.Vector3());this.soleQ=this.legs.map(()=>new T.Quaternion());this.v=new T.Vector3();this.q=new T.Quaternion();this.euler=new T.Euler(0,0,0,'ZXY');this.inv=new T.Matrix4();}
 release(){for(const s of this.saved){s.o.position.copy(s.p);s.o.quaternion.copy(s.q);}this.saved.length=0;}
 // Root-local sagittal projected mass proxy. Load is a dimensionless body-mass ratio.
 projection(load){const j=this.j;this.root.updateWorldMatrix(true,true);this.inv.copy(this.root.matrixWorld).invert();let sum=0;const point=(o,x,y,z,w)=>{this.v.set(x,y,z).applyMatrix4(o.matrixWorld).applyMatrix4(this.inv);sum+=w*this.v.z;};
 point(j.torso,0,.25,0,.45);point(j.head,0,.06,0,.08);point(j.torso,0,-.02,0,.10);
 for(const l of this.legs){point(l.hip,0,l.knee.position.y*.5,0,.10);point(l.knee,0,l.foot.position.y*.5,0,.05);point(l.foot,0,0,.06,.005);}
 for(const a of [j.armL,j.armR]){point(a.shoulder,0,a.elbow.position.y*.5,0,.018);point(a.elbow,0,-.15,0,.012);}
 point(j.torso,0,.18,.34,load);return sum/(1+load);}
 pose(depth,pitch,back){const j=this.j;j.body.position.y=this.baseY-depth;j.body.position.z=this.baseZ-back;j.torso.rotation.x=this.basePitch+pitch;j.body.updateWorldMatrix(true,false);
 for(let i=0;i<2;i++){const l=this.legs[i];this.v.copy(this.feet[i]);j.body.worldToLocal(this.v);this.v.sub(l.hip.position);const down=-this.v.y,x=this.v.x,z=this.v.z,A=-l.knee.position.y,B=-l.foot.position.y,d=Math.hypot(x,down,z);if(down<=0||d>=A+B-1e-6||d<=Math.abs(A-B)+1e-6)return false;const roll=Math.atan2(x,down),knee=Math.acos(Math.max(-1,Math.min(1,(d*d-A*A-B*B)/(2*A*B)))),hip=Math.atan2(-z,Math.hypot(down,x))-Math.atan2(B*Math.sin(knee),A+B*Math.cos(knee));if(knee>2.05||Math.abs(hip)>1.55||Math.abs(roll)>.45)return false;
 l.hip.quaternion.setFromEuler(this.euler.set(hip,0,roll,'ZXY'));l.knee.rotation.set(knee,0,0);l.foot.quaternion.copy(this.q.copy(l.hip.quaternion).multiply(l.knee.quaternion).invert()).multiply(this.soleQ[i]);}
 return true;}
 apply(safe,depth,pitch,load,goal,balance=true){this.release();const j=this.j;if(!safe||this.root.name!=='char-hero-adult'||!Number.isFinite(depth+pitch+load+goal)||depth<0||depth>.35||pitch<0||pitch>.85||load<0||load>.3||j.body.parent!==this.root||j.torso.parent!==j.body||!j.head||!this.legs.every(l=>l.hip.parent===j.body&&l.knee?.parent===l.hip&&l.foot?.parent===l.knee))return false;
 if(depth<1e-6&&pitch<1e-6)return false;
 const objects=[j.body,j.torso,...this.legs.flatMap(l=>[l.hip,l.knee,l.foot])];this.saved=objects.map(o=>({o,p:o.position.clone(),q:o.quaternion.clone()}));this.baseY=j.body.position.y;this.baseZ=j.body.position.z;this.basePitch=j.torso.rotation.x;
 this.root.updateWorldMatrix(true,true);for(let i=0;i<2;i++){const l=this.legs[i];l.foot.getWorldPosition(this.feet[i]);this.soleQ[i].copy(l.hip.quaternion).multiply(l.knee.quaternion).multiply(l.foot.quaternion);}
 // Retain the requested pitch, reduce depth only if the zero-shift pose exceeds joint limits.
 if(!this.pose(depth,pitch,0)){let lo=0,hi=depth;for(let i=0;i<14;i++){const mid=(lo+hi)/2;if(this.pose(mid,pitch,0))lo=mid;else hi=mid;}depth=lo;if(!this.pose(depth,pitch,0)){this.release();return false;}}
 if(balance){const initial=this.projection(load);let lo=0,hi=.20*Math.min(1,depth/.20),best=0,bestError=Math.abs(initial-goal);
 // Smooth continuous root of the chosen sagittal proxy, subject to joint bounds.
 if(initial>goal){for(let i=0;i<14;i++){const mid=(lo+hi)/2;if(!this.pose(depth,pitch,mid)){hi=mid;continue;}const value=this.projection(load),error=Math.abs(value-goal);if(error<bestError){best=mid;bestError=error;}if(value>goal)lo=mid;else hi=mid;}}
 if(!this.pose(depth,pitch,best)){this.release();return false;}}
 return true;}
}
