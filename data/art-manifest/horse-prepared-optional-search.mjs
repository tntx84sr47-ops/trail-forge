// M33-A exact lazy reuse of immutable local ground transforms. Candidate order and scoring unchanged.
// Experimental causal pose candidate search. NOT production or physical dynamics.
export function createCausalPosePrepared(trunk,contact,{transfer=true}={}){
 const ids=['FL','FR','HL','HR'],d2=(a,b)=>a.reduce((s,x,i)=>s+(x-b[i])**2,0);let transforms=0,prev=null,vel=[0,0,0],time=null,prevCorrection=null,epoch=null;
 function select(frame,result,t){
  if(!Number.isFinite(t)||(time!==null&&t<=time))throw Error('nonmonotonic time');
  if(!result.ok){prev=null;prevCorrection=null;vel=[0,0,0];time=t;return result;}
  const base=result.pose,nom=contact.frame(frame);
  if(!nom.ok)throw Error('nominal contact unavailable');
  const corrections=targets=>Object.fromEntries(ids.map(id=>[id,targets[id].center.map((x,i)=>x-nom.targets[id].center[i])]));
  if(!prev||epoch!==frame.epoch){prev=base;prevCorrection=corrections(result.targets);vel=[0,0,0];time=t;epoch=frame.epoch;return result;}
  const dt=t-time,pred=prev.rootTranslation.map((v,i)=>v+vel[i]*dt),targets=result.targets,candidates=[{pose:base,targets}];
  const grounds=new Map();function groundFor(id){if(!grounds.has(id)){grounds.set(id,contact.toLocal(frame.feet[id].ground,frame.feet[id].raw.normal,frame.root,frame.yaw).center);transforms++;}return grounds.get(id);}
  function add(T,biases,tilts){for(const bias of biases)for(const tilt of tilts){const p=trunk.solve(T,frame.preferredY,{rootPreferenceY:bias,maxTiltDeg:tilt});if(p.ok)candidates.push({pose:p,targets:T});}}
  add(targets,[prev.rootY,pred[1],frame.preferredY-.24,frame.preferredY-.12,frame.preferredY,frame.preferredY+.06],[20,prev.tiltDeg,0]);
  if(transfer)for(const strength of [.5,1])for(const group of [ids,['FL','FR'],['HL','HR']]){
   const T={};let safe=true,changed=false;
   for(const id of ids){const old=targets[id],w=result.contacts[id].weight,n=old.normal;let center=old.center;if(w<1&&group.includes(id)){
    const want=nom.targets[id].center.map((x,k)=>x+prevCorrection[id][k]*(1-w));
    center=old.center.map((x,k)=>x+strength*(want[k]-x));
    const ground=groundFor(id),clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
    if(d2(center,nom.targets[id].center)>.2**2+1e-9||clear(center)<Math.min(clear(old.center),.025)-1e-9){safe=false;break;}changed||=d2(center,old.center)>1e-12;
   }T[id]={...old,center};}
   if(safe&&changed)add(T,[prev.rootY,pred[1],frame.preferredY-.12],[20,prev.tiltDeg,0]);
  }

  if(Math.min(...candidates.map(c=>d2(c.pose.rootTranslation,prev.rootTranslation)))>(3*dt)**2){
   for(const group of [ids,['FL','FR'],['HL','HR'],...ids.map(id=>[id])])for(const shift of [-.12,-.06,.06,.12])for(const lower of [0,.06]){
    const T={};let safe=true,changed=false;
    for(const id of ids){const old=targets[id],w=result.contacts[id].weight,n=old.normal;let center=old.center;
     if(w<1&&group.includes(id)){
      const ground=groundFor(id);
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
 return {select,stats:()=>({transforms})};
}


// Experimental buffered off-grid feasible search, not production.
export function bufferedRenderPrepared(f,r,L,R,u,trunk,contact){
 const ids=['FL','FR','HL','HR'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),nom=contact.frame(f);
 if(!r.ok||!L.r.ok||!R.r.ok||!nom.ok)return r;
 const lnom=contact.frame(L.f),rnom=contact.frame(R.f);if(!lnom.ok||!rnom.ok)return r;
 const desired=mix(L.r.pose.rootTranslation,R.r.pose.rootTranslation,u),y=L.r.pose.rootY+(R.r.pose.rootY-L.r.pose.rootY)*u,tilt=L.r.pose.tiltDeg+(R.r.pose.tiltDeg-L.r.pose.tiltDeg)*u,candidates=[{pose:r.pose,targets:r.targets}];
 const grounds=new Map();function groundFor(id){if(!grounds.has(id))grounds.set(id,contact.toLocal(f.feet[id].ground,f.feet[id].raw.normal,f.root,f.yaw).center);return grounds.get(id);}
 function add(T){for(const angle of [tilt,L.r.pose.tiltDeg,R.r.pose.tiltDeg,20,0]){const pose=trunk.solve(T,f.preferredY,{rootPreferenceY:y,maxTiltDeg:angle});if(pose.ok)candidates.push({pose,targets:T});}}
 add(r.targets);
 for(const method of ['absolute','correction'])for(const strength of [1,.75,.5,.25]){
 const T={};let safe=true;
 for(const id of ids){const old=r.targets[id],w=r.contacts[id].weight,n=old.normal;let center=old.center;
 if(w<1){
 const a=L.r.targets[id].center,b=R.r.targets[id].center;
 let target=method==='absolute'?mix(a,b,u):nom.targets[id].center.map((v,k)=>v+(1-u)*(a[k]-lnom.targets[id].center[k])+u*(b[k]-rnom.targets[id].center[k]));
 center=mix(old.center,target,strength);
 const ground=groundFor(id),clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
 if(dist(center,nom.targets[id].center)>.2+1e-9||clear(center)<Math.min(clear(old.center),.025)-1e-9){safe=false;break;}
 }T[id]={...old,center};}
 if(safe)add(T);
 }

 // Expand only when the bracketed root cannot be reproduced within 3mm.
 if(Math.min(...candidates.map(c=>dist(c.pose.rootTranslation,desired)))>.003){
  for(const group of [ids,['FL','FR'],['HL','HR'],...ids.map(id=>[id])])for(const shift of [-.16,-.08,-.04,.04,.08,.16])for(const lower of [0,.04,.08]){
   const T={};let safe=true,changed=false;
   for(const id of ids){const old=r.targets[id],w=r.contacts[id].weight,n=old.normal;let center=old.center;
    if(w<1&&group.includes(id)){
     const ground=groundFor(id),clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
     const dx=shift*(1-w),dy=Math.min(lower*(1-w),Math.max(0,clear(old.center)-.025))/n[1];
     center=old.center.map((v,k)=>v+(k===0?dx:k===1?-dx*n[0]/n[1]-dy:0));
     if(dist(center,nom.targets[id].center)>.2+1e-9||clear(center)<Math.min(clear(old.center),.025)-1e-9){safe=false;break;}
     changed||=dist(center,old.center)>1e-8;
    }T[id]={...old,center};
   }if(safe&&changed)add(T);
  }
 }
 const chosen=candidates.reduce((p,q)=>dist(q.pose.rootTranslation,desired)<dist(p.pose.rootTranslation,desired)?q:p);
 return {...r,...chosen};
}

