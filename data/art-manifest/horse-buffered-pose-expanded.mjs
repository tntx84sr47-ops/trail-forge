// Experimental buffered off-grid feasible search, not production.
export function bufferedRenderExpanded(f,r,L,R,u,trunk,contact){
 const ids=['FL','FR','HL','HR'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),nom=contact.frame(f);
 if(!r.ok||!L.r.ok||!R.r.ok||!nom.ok)return r;
 const lnom=contact.frame(L.f),rnom=contact.frame(R.f);if(!lnom.ok||!rnom.ok)return r;
 const desired=mix(L.r.pose.rootTranslation,R.r.pose.rootTranslation,u),y=L.r.pose.rootY+(R.r.pose.rootY-L.r.pose.rootY)*u,tilt=L.r.pose.tiltDeg+(R.r.pose.tiltDeg-L.r.pose.tiltDeg)*u,candidates=[{pose:r.pose,targets:r.targets}];
 function add(T){for(const angle of [tilt,L.r.pose.tiltDeg,R.r.pose.tiltDeg,20,0]){const pose=trunk.solve(T,f.preferredY,{rootPreferenceY:y,maxTiltDeg:angle});if(pose.ok)candidates.push({pose,targets:T});}}
 add(r.targets);
 for(const method of ['absolute','correction'])for(const strength of [1,.75,.5,.25]){
 const T={};let safe=true;
 for(const id of ids){const old=r.targets[id],w=r.contacts[id].weight,n=old.normal;let center=old.center;
 if(w<1){
 const a=L.r.targets[id].center,b=R.r.targets[id].center;
 let target=method==='absolute'?mix(a,b,u):nom.targets[id].center.map((v,k)=>v+(1-u)*(a[k]-lnom.targets[id].center[k])+u*(b[k]-rnom.targets[id].center[k]));
 center=mix(old.center,target,strength);
 const ground=contact.toLocal(f.feet[id].ground,f.feet[id].raw.normal,f.root,f.yaw).center,clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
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
     const ground=contact.toLocal(f.feet[id].ground,f.feet[id].raw.normal,f.root,f.yaw).center,clear=x=>x.reduce((s,v,k)=>s+(v-ground[k])*n[k],0);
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

