// M33-B experimental event lifecycle; retains anchors through acquire/release. Not a proven transition IK solution.
export function createGaitContactLifecycle({hz=120,acquire=.05,release=.075,epoch=1,anchor,initial}){
 const ids=['FL','FR','HL','HR'],patterns={Walk:{offset:[.25,.75,0,.5],duty:.65},Trot:{offset:[0,.5,.5,0],duty:.48},Canter:{offset:[.52,.72,.15,0],duty:.43},Gallop:{offset:[.64,.83,.16,0],duty:.34}},wrap=x=>x-Math.floor(x),valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(!Number.isSafeInteger(hz)||hz<30||hz>240||!Number.isFinite(acquire)||acquire<=0||!Number.isFinite(release)||release<=0||!Number.isSafeInteger(epoch)||typeof anchor!=='function')throw Error('invalid contact lifecycle config');
 const open=Number.MAX_SAFE_INTEGER;let tick=0,events={},serial=0,started=0,released=0;
 function start(id,time,input){const v=anchor(id,input);if(!v||!valid(v.center)||!valid(v.normal)||v.normal[1]<=0||Math.hypot(...v.normal)<1e-8)throw Error('invalid anchor');started++;return Object.freeze({id:epoch+':'+id+':'+(++serial),epoch,touchdown:time,liftoff:open,center:Object.freeze([...v.center]),normal:Object.freeze([...v.normal])});}
 for(const id of ids)events[id]=start(id,-acquire,initial);
 function snapshot(){return {tick,time:tick/hz,epoch,events:{...events},started,released};}
 function step(g,input){
  if(!g||g.tick!==tick+1||!Number.isFinite(g.phase)||g.phase<0||g.phase>=1)throw Error('invalid gait tick');
  const trans=g.transition,useTarget=trans&&trans.alpha>=.5,name=useTarget?trans.to:g.gait,phase=useTarget?trans.toPhase:g.phase,pattern=patterns[name];
  if(name!=='Idle'&&!pattern||!Number.isFinite(phase)||phase<0||phase>=1)throw Error('invalid gait phase');
  tick++;const time=tick/hz;
  for(let k=0;k<4;k++){const id=ids[k],want=name==='Idle'||wrap(phase-pattern.offset[k])<pattern.duty;let e=events[id];
   if(e&&e.liftoff!==open&&time>=e.liftoff+release){events[id]=null;e=null;}
   if(!e){if(want)events[id]=start(id,time,input);continue;}
   if(!want&&e.liftoff===open&&time>=e.touchdown+acquire){events[id]=Object.freeze({...e,liftoff:time});released++;}
  }
  return snapshot();
 }
 return {step,snapshot,options:{acquire,release}};
}
