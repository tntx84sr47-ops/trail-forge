// Experimental one-tick delayed presentation, not engine integration. Inputs must already be available at wall time.
export function createBufferedPoseDriver({step,render,hz=120}){
 if(!Number.isSafeInteger(hz)||hz<=0||typeof step!=='function'||typeof render!=='function')throw Error('invalid driver');
 let i=0,left=step(0),right=left,last=-1,failed=false;
 // t is presentation time; caller must deliver all inputs up to wall time now.
 function sample(t,now=t+1/hz){
  if(failed)throw Error('driver invalidated');
  if(!Number.isFinite(t)||!Number.isFinite(now)||t<0||t<last||!Number.isSafeInteger(Math.ceil(t*hz))||now<t+1/hz-1e-12)throw Error('invalid or insufficiently buffered time');
  let n=Math.ceil(t*hz);
  if(n>0&&(n-1)/hz>=t)n--;
  if(n/hz<t)n++;
  if(n/hz>now||n-i>30)throw Error('future tick or catchup');
  try{
   while(i<n){left=right;right=step((i+1)/hz);i++;}
   last=t;
   const alpha=Math.max(0,Math.min(1,t*hz-(i-1)));
   return {result:t===i/hz?right:render(t,left,right,alpha),age:now-t,tick:i};
  }catch(e){failed=true;throw e;}
 }
 return {sample};
}
export function bufferedRender(f,r,L,R,u,trunk,contact){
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
 const chosen=candidates.reduce((p,q)=>dist(q.pose.rootTranslation,desired)<dist(p.pose.rootTranslation,desired)?q:p);
 return {...r,...chosen};
}
