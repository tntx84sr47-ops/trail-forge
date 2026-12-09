// Causal bounded cadence/contact reference; no engine hooks. Gallop only, .85–1.15 speed range.
export function createCausalCadence({duration,initial=1,gain=2/3,tau=.18,epoch=1,anchor}){
 const ids=['FL','FR','HL','HR'],offset=[.64,.83,.16,0],duty=.34;
 if(![duration,initial,gain,tau].every(Number.isFinite)||duration<=0||initial<.85||initial>1.15||gain<0||gain>1||tau<=0||!Number.isSafeInteger(epoch)||typeof anchor!=='function')throw Error('invalid configuration');
 let time=0,phase=0,distance=0,speed=initial,events={},crossings=0;
 const cadence=v=>1+gain*(v-1);
 function makeEvent(k,cycle,p,d){const id=ids[k],v=anchor(id,p,d);if(!v||!Array.isArray(v.center)||!Array.isArray(v.normal)||v.center.length!==3||v.normal.length!==3||![...v.center,...v.normal].every(Number.isFinite)||v.normal[1]<=0)throw Error('invalid anchor');return Object.freeze({id:epoch+':'+id+':'+cycle,epoch,touchdown:(cycle+offset[k])*duration,liftoff:(cycle+offset[k]+duty)*duration,center:Object.freeze([...v.center]),normal:Object.freeze([...v.normal])});}
 for(let k=0;k<4;k++){const c=Math.floor(-offset[k]+1e-10),p=(c+offset[k])*duration;events[ids[k]]=makeEvent(k,c,p,p*initial/cadence(initial));}
 function snapshot(){return {time,phase,distance,speed,cadence:cadence(speed),epoch,events:{...events},crossings};}
 function advance(dt,command){
  if(!Number.isFinite(dt)||dt<0||dt>.25||!Number.isFinite(command)||command<.85||command>1.15)throw Error('unsupported locomotion input');
  if(dt===0)return snapshot();
  const integral=t=>command*t+(speed-command)*tau*(-Math.expm1(-t/tau)),phaseAt=t=>phase+(1-gain)*t+gain*integral(t),distanceAt=t=>distance+integral(t);
  const nextPhase=phaseAt(dt),nextDistance=distanceAt(dt),nextSpeed=command+(speed-command)*Math.exp(-dt/tau),next={...events};let count=0;
  for(let k=0;k<4;k++){const first=Math.floor(phase/duration-offset[k]+1e-10)+1,last=Math.floor(nextPhase/duration-offset[k]+1e-10);for(let c=first;c<=last;c++){const p=(c+offset[k])*duration;let lo=0,hi=dt;for(let n=0;n<48;n++){const m=(lo+hi)/2;if(phaseAt(m)<p)lo=m;else hi=m;}const t=(lo+hi)/2;next[ids[k]]=makeEvent(k,c,p,distanceAt(t));count++;}}
  time+=dt;phase=nextPhase;distance=nextDistance;speed=nextSpeed;events=next;crossings+=count;return snapshot();
 }
 return {advance,snapshot};
}
