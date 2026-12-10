// Three-axis analytic leg solve with explicit fixed world contacts; no simulation writes.
export function motionMath(){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/Math.max(len(a),1e-15)),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],qi=q=>[-q[0],-q[1],-q[2],q[3]],axis=(a,i)=>{let q=[0,0,0,Math.cos(a/2)];q[i]=Math.sin(a/2);return q;},rot=(q,v)=>{const t=mul(cross(q.slice(0,3),v),2);return add(v,add(mul(t,q[3]),cross(q.slice(0,3),t)));},align=(a,b)=>{a=unit(a);b=unit(b);const d=dot(a,b);if(d<-.999999){const q=unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]));return [...q,0];}return unit([...cross(a,b),1+d]);};
 return {add,sub,mul,dot,cross,len,unit,cl,qm,qi,axis,rot,align};
}
export function prepareMotionRig(mesh){
 const {sub,len}=motionMath();
 const soles=mesh.legs.map(l=>{const ids=new Set([l.hoof,...(l.digits??[])]),offsets=[];for(let j=0;j<mesh.positions.length/3;j++)if(mesh.joints.slice(j*4,j*4+4).some((b,k)=>ids.has(b)&&mesh.weights[j*4+k]>.5))offsets.push(sub(mesh.positions.slice(j*3,j*3+3),l.ankle));if(!offsets.length)throw Error("sole");return {offsets,L1:len(sub(l.knee,l.hip)),L2:len(sub(l.ankle,l.knee))};});
 return {mesh,soles,vertexScans:mesh.positions.length/3*mesh.legs.length,soleVertices:soles.reduce((s,x)=>s+x.offsets.length,0)};
}
export function solveMotion3D(mesh,plan,{height=()=>0,posture=1,rig=null}={}){
 const {add,sub,mul,dot,len,unit,cl,qm,qi,axis,rot,align}=motionMath(),{root,cfg,phase,contacts}=plan,sc=mesh.ageProfile?.scale??1,tau=2*Math.PI,sp=mesh.bones.findIndex(b=>b.name==="spine"),rootQ=axis(root.yaw,1),localQ=qi(rootQ),world=p=>add(rot(rootQ,p),[root.x,0,root.z]),local=p=>rot(localQ,sub(p,[root.x,0,root.z])),h=(x,z)=>{const v=height(x,z);if(!Number.isFinite(v))throw Error("terrain");return v;},floor=h(root.x,root.z);
 const slope=(p,q)=>{const a=world(p),b=world(q);return (h(a[0],a[2])-h(b[0],b[2]))/len(sub(p,q));};
 const pitch=cl(-Math.atan(slope([0,0,.2*sc],[0,0,-.2*sc]))*.30,-.09,.09)*posture,roll=cl(Math.atan(slope([.15*sc,0,0],[-.15*sc,0,0]))*.35-plan.curvature*plan.speed**2*.025,-.055,.055)*posture,twist=cl(plan.curvature*cfg.stride*.04,-.025,.025)*posture;
 const rotations=mesh.bones.map(()=>[0,0,0,1]),id=n=>mesh.bones.findIndex(b=>b.name===n);
 rotations[sp]=qm(axis(roll,2),axis(pitch,0));rotations[id("pelvis")]=axis(-twist,1);rotations[id("chest")]=axis(twist,1);
 rotations[id("neck")]=axis(-.025+.025*Math.sin(tau*phase),0);rotations[id("head")]=axis(.018*Math.cos(tau*phase)-pitch*.4,0);rotations[id("tail")]=axis(.08*Math.sin(tau*phase),0);
 if(id("tailMid")>=0){rotations[id("tailMid")]=axis(.07*Math.sin(tau*phase-.7),0);rotations[id("tailTip")]=axis(.08*Math.sin(tau*phase-1.4),0);}
 rotations[id("earL")]=axis(.04*Math.sin(2*tau*phase),0);rotations[id("earR")]=axis(.04*Math.cos(2*tau*phase),0);
 function fk(rootY){const tr=[];for(let i=0;i<mesh.bones.length;i++){const b=mesh.bones[i],p=b.parent;if(p<0)tr.push({p:[0,rootY,0],q:rotations[i]});else tr.push({p:add(tr[p].p,rot(tr[p].q,sub(b.pos,mesh.bones[p].pos))),q:qm(tr[p].q,rotations[i])});}return tr;}
 rig??=prepareMotionRig(mesh);if(rig.mesh!==mesh)throw Error("rig identity");let tr=fk(0),low=-Infinity,high=Infinity;
 const targets=contacts.map((c,i)=>{const l=mesh.legs[i],footYaw=c.yaw-root.yaw,footAxis=axis(footYaw,1),pos=local([c.world[0],0,c.world[1]]),d=.035*sc,footWorld=p=>world(add(pos,rot(footAxis,p))),sample=p=>{const q=footWorld(p);return h(q[0],q[2]);},fp=cl(-Math.atan((sample([0,0,d])-sample([0,0,-d]))/(2*d)),-.3,.3),fr=cl(Math.atan((sample([d,0,0])-sample([-d,0,0]))/(2*d)),-.3,.3),q=qm(footAxis,qm(axis(fr,2),axis(fp,0)));let y=-Infinity;
 for(const offset of rig.soles[i].offsets){const v=rot(q,offset),w=world(add(pos,v));y=Math.max(y,h(w[0],w[2])-v[1]);}
 if(!Number.isFinite(y))throw Error("sole");pos[1]=y+c.lift;const hip=tr[l.upper].p,L1=rig.soles[i].L1,L2=rig.soles[i].L2,horizontal=Math.hypot(pos[0]-hip[0],pos[2]-hip[2]),reach=L1+L2-.0005*sc;high=Math.min(high,pos[1]-hip[1]+Math.sqrt(Math.max(0,reach**2-horizontal**2)));low=Math.max(low,pos[1]-hip[1]+.22*(L1+L2));return {...c,position:pos,footQ:q,contactY:y,L1,L2};});
 let desired=floor-cfg.drop+cfg.bob*Math.cos(2*tau*phase);if(targets.every(t=>!t.stance))desired+=Math.min(...targets.map(t=>t.lift))*.5;
 const rootY=low<=high?cl(desired,low,high):high;tr=fk(rootY);
 for(const t of targets){const l=mesh.legs[t.leg],parent=tr[mesh.bones[l.upper].parent],A=tr[l.upper].p,delta=sub(t.position,A),d=len(delta),r=cl(d,Math.abs(t.L1-t.L2)+1e-7,t.L1+t.L2-1e-7),u=unit(delta),pole=rot(parent.q,mesh.kind==="armadillo"?[l.sign*0.65,0,l.type==="front"?1:-1]:[0,0,l.type==="front"?1:-1]),bend=unit(sub(pole,mul(u,dot(pole,u)))),along=(t.L1**2-t.L2**2+r*r)/(2*r),off=Math.sqrt(Math.max(0,t.L1**2-along**2)),B=add(A,add(mul(u,along),mul(bend,off))),C=add(A,mul(u,r)),upper=qm(align(rot(parent.q,sub(l.knee,l.hip)),sub(B,A)),parent.q),lower=qm(align(rot(upper,sub(l.ankle,l.knee)),sub(C,B)),upper);
 rotations[l.upper]=qm(qi(parent.q),upper);rotations[l.lower]=qm(qi(upper),lower);rotations[l.hoof]=qm(qi(lower),t.footQ);t.error=Math.abs(d-r);t.solved=C;
 if(mesh.kind==="raccoon"&&l.digits?.length&&!t.stance){const flex=cl(t.lift/Math.max(cfg.lift,1e-8),0,1);for(let k=0;k<l.digits.length;k++){const spread=(k-2)*.018*flex;rotations[l.digits[k]]=qm(axis(-(.14+.015*(2-Math.abs(k-2)))*flex,0),axis(spread,1));}}
 }
 return {rootY,rotations,targets,root,plan,pitch,roll,twist,reachable:low<=high&&targets.every(t=>t.error<1e-6),space:"root-local quaternion, external world heading"};
}
