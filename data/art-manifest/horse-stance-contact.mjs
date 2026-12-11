// M3.3 time-continuous world-space hoof anchor reference. No gameplay authority.
function contactModule(){
 const ids=['FL','FR','HL','HR'],valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),len=v=>Math.hypot(...v),sub=(a,b)=>a.map((x,i)=>x-b[i]),mix=(a,b,w)=>a.map((x,i)=>x+(b[i]-x)*w),unit=v=>v.map(x=>x/len(v)),clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*v*(v*(v*6-15)+10);};
 const normal=v=>valid(v)&&len(v)>1e-8&&v[1]>0;
 // All centers are world-space sole centers in metres. Time and contact
 // event timestamps are seconds on the same monotonic animation clock.
 // Events are supplied by the caller, never inferred from rendering frames.
 function evaluate({time,epoch,raw,event=null},{acquire=.05,release=.075,maxCorrection=.24}={}){
  if(!Number.isFinite(time)||!Number.isSafeInteger(epoch)||![acquire,release,maxCorrection].every(Number.isFinite)||acquire<=0||release<=0||maxCorrection<=0)throw Error('invalid contact clock or configuration');
  if(!raw||!valid(raw.center)||!normal(raw.normal))return {ok:false,reason:'invalid raw sole'};
  const free={ok:true,center:[...raw.center],normal:unit(raw.normal),weight:0,contactId:null,stage:'free'};
  if(!event)return free;
  if(event.epoch!==epoch)return {ok:false,reason:'stale contact epoch'};
  if(typeof event.id!=='string'||!event.id||!Number.isFinite(event.touchdown)||!Number.isFinite(event.liftoff)||event.liftoff<=event.touchdown||!valid(event.center)||!normal(event.normal))return {ok:false,reason:'invalid contact event'};
  if(time<event.touchdown||time>=event.liftoff+release)return free;
  const duration=event.liftoff-event.touchdown,window=Math.min(acquire,duration*.5);
  const w=time<event.liftoff?smooth((time-event.touchdown)/window):1-smooth((time-event.liftoff)/release);
  const center=mix(raw.center,event.center,w),n=unit(mix(unit(raw.normal),unit(event.normal),w));
  // Reject rather than silently clamp an unreachable locked target.
  if(len(sub(center,raw.center))>maxCorrection+1e-10)return {ok:false,reason:'contact correction limit',contactId:event.id};
  return {ok:true,center,normal:n,weight:w,contactId:event.id,stage:time>=event.liftoff?'release':w>=1?'locked':'acquire'};
 }
 function toLocal(center,normal,root,yaw){
  if(!valid(center)||!valid(normal)||!valid(root)||!Number.isFinite(yaw))throw Error('invalid world transform');
  const c=Math.cos(yaw),s=Math.sin(yaw),rotate=([x,y,z])=>[c*x-s*z,y,s*x+c*z];
  return {center:rotate(sub(center,root)),normal:rotate(normal)};
 }
 function frame({time,epoch,root,yaw,feet},options){
  const targets={},contacts={};
  for(const id of ids){
   if(!feet?.[id])return {ok:false,reason:'missing foot',leg:id};
   const a=evaluate({time,epoch,...feet[id]},options);
   if(!a.ok)return {ok:false,reason:a.reason,leg:id};
   contacts[id]=a;targets[id]=toLocal(a.center,a.normal,root,yaw);
  }
  return {ok:true,targets,contacts};
 }
 return {evaluate,frame,toLocal};
}
export const createHoofContactReference=contactModule;
