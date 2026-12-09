// Experimental causal pose candidate search. NOT production or physical dynamics.
export function createCausalPoseExpanded(trunk,contact,{transfer=true}={}){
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

  if(Math.min(...candidates.map(c=>d2(c.pose.rootTranslation,prev.rootTranslation)))>(3*dt)**2){
   for(const group of [ids,['FL','FR'],['HL','HR'],...ids.map(id=>[id])])for(const shift of [-.12,-.06,.06,.12])for(const lower of [0,.06]){
    const T={};let safe=true,changed=false;
    for(const id of ids){const old=targets[id],w=result.contacts[id].weight,n=old.normal;let center=old.center;
     if(w<1&&group.includes(id)){
      const ground=contact.toLocal(frame.feet[id].ground,frame.feet[id].raw.normal,frame.root,frame.yaw).center;
      const clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
      const dx=shift*(1-w),dy=Math.min(lower*(1-w),Math.max(0,clear(old.center)-.025))/n[1];
      center=old.center.map((x,k)=>x+(k===0?dx:k===1?-dx*n[0]/n[1]-dy:0));
      if(d2(center,nom.targets[id].center)>.2**2+1e-9||clear(center)<Math.min(clear(old.center),.025)-1e-9){safe=false;break;}
      changed||=d2(center,old.center)>1e-12;
     }T[id]={...old,center};
    }
    if(safe&&changed)add(T,[prev.rootY,pred[1]],[20,prev.tiltDeg,0]);
   }
  }
  const score=c=>.8*d2(c.pose.rootTranslation,prev.rootTranslation)+.12*d2(c.pose.rootTranslation,pred)+.04*d2(c.pose.rootTranslation,base.rootTranslation)+.0001*(c.pose.tiltDeg-prev.tiltDeg)**2+.06*ids.reduce((s,id)=>s+d2(c.targets[id].center,targets[id].center),0);
  const chosen=candidates.reduce((p,q)=>{const dp=d2(p.pose.rootTranslation,prev.rootTranslation),dq=d2(q.pose.rootTranslation,prev.rootTranslation),cap=(3*dt)**2;if(dp>cap||dq>cap)return dq<dp?q:p;return score(q)<score(p)?q:p;}),pose=chosen.pose;
  vel=pose.rootTranslation.map((v,i)=>(v-prev.rootTranslation[i])/dt);prev=pose;prevCorrection=corrections(chosen.targets);time=t;
  return {...result,pose,targets:chosen.targets};
 }
 return {select};
}

export function reSolveRender(f,r,last,trunk,contact){
 const ids=['FL','FR','HL','HR'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),nom=contact.frame(f),oldNom=contact.frame(last.f);
 if(!r.ok||!last.r.ok||!nom.ok||!oldNom.ok)return r;
 const candidates=[{pose:r.pose,targets:r.targets}],targetSets=[r.targets];
 for(const alpha of [.5,1]){const T={};let safe=true;
 for(const id of ids){const old=r.targets[id],w=r.contacts[id].weight,n=old.normal;let center=old.center;
 if(w<1&&f.feet[id].event.id===last.f.feet[id].event.id){
 const correction=last.r.targets[id].center.map((x,k)=>x-oldNom.targets[id].center[k]);
 const oldFree=1-last.r.contacts[id].weight;
 const target=nom.targets[id].center.map((x,k)=>x+correction[k]*(1-w)/Math.max(.25,oldFree));
 center=old.center.map((x,k)=>x+alpha*(target[k]-x));
 const ground=contact.toLocal(f.feet[id].ground,f.feet[id].raw.normal,f.root,f.yaw).center,clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
 if(dist(center,nom.targets[id].center)>.2+1e-9||clear(center)<Math.min(clear(old.center),.025)-1e-9){safe=false;break;}
 }T[id]={...old,center};}if(safe)targetSets.push(T);}
 for(const T of targetSets)for(const tilt of [last.r.pose.tiltDeg,20,0]){const pose=trunk.solve(T,f.preferredY,{rootPreferenceY:last.r.pose.rootY,maxTiltDeg:tilt});if(pose.ok)candidates.push({pose,targets:T});}
 const chosen=candidates.reduce((p,q)=>dist(q.pose.rootTranslation,last.r.pose.rootTranslation)<dist(p.pose.rootTranslation,last.r.pose.rootTranslation)?q:p);
 return {...r,...chosen};
}
