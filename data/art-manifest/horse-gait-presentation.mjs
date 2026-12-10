// M33-B reference only: supplied authoritative speed, fixed tick, local sole/root blend. Not contact IK or full skeleton animation.
export function createGaitPresentation({clips,sample,idle,hz=120,blendSeconds=.32,dwellSeconds=.12,phaseSamples=48}){
 const names=['Idle','Walk','Trot','Canter','Gallop'],ids=['FL','FR','HL','HR'],validPose=p=>p&&Number.isFinite(p.rootY)&&Array.isArray(p.points)&&p.points.length===4&&p.points.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)),copy=p=>({rootY:p.rootY,points:p.points.map(v=>[...v])}),mix=(a,b,u)=>({rootY:a.rootY+(b.rootY-a.rootY)*u,points:a.points.map((v,k)=>v.map((x,j)=>x+(b.points[k][j]-x)*u))}),cost=(a,b)=>a.points.reduce((s,v,k)=>s+v.reduce((q,x,j)=>q+(x-b.points[k][j])**2,0),0)+.5*(a.rootY-b.rootY)**2,smooth=u=>u*u*u*(10-15*u+6*u*u);
 if(!Number.isSafeInteger(hz)||hz<30||hz>240||!Number.isFinite(blendSeconds)||blendSeconds<=0||!Number.isFinite(dwellSeconds)||dwellSeconds<0||!Number.isSafeInteger(phaseSamples)||phaseSamples<8||phaseSamples>128||typeof sample!=='function'||!validPose(idle))throw Error('invalid gait config');
 for(let i=1;i<names.length;i++){const c=clips?.[names[i]];if(!c||!Number.isFinite(c.speed)||c.speed<=0||!Number.isFinite(c.duration)||c.duration<=0||(i>1&&c.speed<=clips[names[i-1]].speed))throw Error('invalid clip metadata');}
 const staticPose=copy(idle),clipData=Object.fromEntries(names.slice(1).map(n=>[n,{speed:clips[n].speed,duration:clips[n].duration}]));
 const boundaries=[{up:.12,down:.045},...names.slice(1,-1).map((n,i)=>{const a=clipData[n].speed,b=clipData[names[i+2]].speed,m=(a+b)/2,w=.12*(b-a);return {up:m+w,down:m-w};})];
 const get=(index,phase)=>{const p=index===0?staticPose:sample(names[index],phase*clipData[names[index]].duration);if(!validPose(p))throw Error('invalid sampled pose');return p;};
 const grid=names.map((n,i)=>i===0?[{phase:0,pose:staticPose}]:Array.from({length:phaseSamples},(_,k)=>({phase:k/phaseSamples,pose:copy(get(i,k/phaseSamples))})));
 let tick=0,current=0,phase=0,transition=null,held=0,transitions=0,pose=copy(staticPose),lastStart=null;
 const wrap=x=>x-Math.floor(x),cadence=(i,speed)=>i===0?0:Math.min(1.35,Math.max(0,speed/clipData[names[i]].speed))/clipData[names[i]].duration;
 const advance=(i,p,speed)=>wrap(p+cadence(i,speed)/hz);
 function snapshot(){return {tick,time:tick/hz,gait:names[current],phase,transition:transition?{from:names[transition.from],to:names[transition.to],fromPhase:phase,toPhase:transition.phase,alpha:smooth(Math.min(1,transition.elapsed/transition.duration))}:null,pose:copy(pose),transitions,lastStart:lastStart?{...lastStart}:null};}
 function step(speed){
  if(!Number.isFinite(speed)||speed<0||speed>clipData.Gallop.speed*1.35)throw Error('unsupported forward speed');
  tick++;phase=advance(current,phase,speed);
  if(transition){
   transition.phase=advance(transition.to,transition.phase,speed);transition.elapsed++;
   const u=Math.min(1,transition.elapsed/transition.duration);
   pose=mix(get(current,phase),get(transition.to,transition.phase),smooth(u));
   if(u===1){current=transition.to;phase=transition.phase;transition=null;held=0;}
  }else{
   pose=copy(get(current,phase));held++;
   const next=current<4&&speed>=boundaries[current].up?current+1:current>0&&speed<=boundaries[current-1].down?current-1:current;
   if(next!==current&&held>=Math.ceil(dwellSeconds*hz)){
    const best=grid[next].reduce((a,b)=>cost(pose,b.pose)<cost(pose,a.pose)?b:a);
    transition={from:current,to:next,phase:best.phase,elapsed:0,duration:Math.max(1,Math.ceil(blendSeconds*hz))};transitions++;
    lastStart={tick,from:names[current],to:names[next],matchedCost:cost(pose,best.pose),zeroCost:cost(pose,grid[next][0].pose)};
   }
  }
  return snapshot();
 }
 return {step,snapshot,boundaries:boundaries.map(b=>({...b}))};
}
