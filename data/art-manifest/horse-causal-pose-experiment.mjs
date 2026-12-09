// Experimental causal pose candidate search. NOT production or physical dynamics.
export function createCausalPose(trunk,contact,{transfer=true}={}){
 const ids=['FL','FR','HL','HR'],d2=(a,b)=>a.reduce((s,x,i)=>s+(x-b[i])**2,0);let prev=null,vel=[0,0,0],time=null,prevCorrection=null,epoch=null;
 function select(frame,result,t){
  if(!Number.isFinite(t)||(time!==null&&t<=time))throw Error('nonmonotonic time');
  if(!result.ok){prev=null;prevCorrection=null;vel=[0,0,0];time=t;return result;}
  const base=result.pose,nom=contact.frame(frame);
  if(!nom.ok)throw Error('nominal contact unavailable');
  const corrections=targets=>Object.fromEntries(ids.map(id=>[id,targets[id].center.map((x,i)=>x-nom.targets[id].center[i])]));
  if(!prev||epoch!==frame.epoch){prev=base;prevCorrection=corrections(result.targets);vel=[0,0,0];time=t;epoch=frame.epoch;return result;}
  const dt=t-time,pred=prev.rootTranslation.map((v,i)=>v+vel[i]*dt),targets=result.targets,candidates=[{pose:base,targets}];
  function add(T,biases,tilts){for(const bias of biases)for(const tilt of tilts){const p=trunk.solve(T,frame.preferredY,{rootPreferenceY:bias,maxTiltDeg:tilt});if(p.ok)candidates.push({pose:p,targets:T});}}
  add(targets,[prev.rootY,pred[1],frame.preferredY-.24,frame.preferredY-.12,frame.preferredY,frame.preferredY+.06],[20,prev.tiltDeg,0]);
  if(transfer)for(const strength of [.5,1])for(const group of [ids,['FL','FR'],['HL','HR']]){
   const T={};let safe=true,changed=false;
   for(const id of ids){const old=targets[id],w=result.contacts[id].weight,n=old.normal;let center=old.center;if(w<1&&group.includes(id)){
    const want=nom.targets[id].center.map((x,k)=>x+prevCorrection[id][k]*(1-w));
    center=old.center.map((x,k)=>x+strength*(want[k]-x));
    const ground=contact.toLocal(frame.feet[id].ground,frame.feet[id].raw.normal,frame.root,frame.yaw).center,clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
    if(d2(center,nom.targets[id].center)>.2**2+1e-9||clear(center)<Math.min(clear(old.center),.025)-1e-9){safe=false;break;}changed||=d2(center,old.center)>1e-12;
   }T[id]={...old,center};}
   if(safe&&changed)add(T,[prev.rootY,pred[1],frame.preferredY-.12],[20,prev.tiltDeg,0]);
  }
  const score=c=>.8*d2(c.pose.rootTranslation,prev.rootTranslation)+.12*d2(c.pose.rootTranslation,pred)+.04*d2(c.pose.rootTranslation,base.rootTranslation)+.0001*(c.pose.tiltDeg-prev.tiltDeg)**2+.06*ids.reduce((s,id)=>s+d2(c.targets[id].center,targets[id].center),0);
  const chosen=candidates.reduce((p,q)=>score(q)<score(p)?q:p),pose=chosen.pose;
  vel=pose.rootTranslation.map((v,i)=>(v-prev.rootTranslation[i])/dt);prev=pose;prevCorrection=corrections(chosen.targets);time=t;
  return {...result,pose,targets:chosen.targets};
 }
 return {select};
}
