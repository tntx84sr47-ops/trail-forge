// M33-A optional budget + exact height memo. Never cache an interrupted candidate. Not for mandatory recovery.
function budgetMemoTrunkModule(){
 const ids=['FL','FR','HL','HR'],up=[0,1,0],down=[0,-1,0],I=[0,0,0,1],rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a)),valid=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite),inv=q=>[-q[0],-q[1],-q[2],q[3]];
 const qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))],rot=(q,v)=>qm(qm(q,[...v,0]),inv(q)).slice(0,3);
 function fromTo(a,b){a=unit(a);b=unit(b);const d=dot(a,b);if(d<-.999999999)return [...unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:up)),0];return unit([...cross(a,b),1+d]);}
 const angle=q=>2*Math.acos(clamp(Math.abs(q[3]),0,1))/rad;
 function create(legs,{maxCalls=128,maxLegAttempts=1536}={}){
  if(![maxCalls,maxLegAttempts].every(v=>Number.isSafeInteger(v)&&v>0))throw Error('invalid budget');
  let startCalls=0,startLegs=0,blocked=0,framesLimited=0,limited=false,peakCalls=0,peakLegs=0;
  function deny(){blocked++;if(!limited){framesLimited++;limited=true;}return {ok:false,reason:'optional search budget exhausted'};}

  if(!Array.isArray(legs)||legs.length!==4||ids.some(id=>legs.filter(l=>l.id===id).length!==1)||legs.some(l=>!valid(l.hip)||!valid(l.sole)||!Number.isFinite(l.u)||!Number.isFinite(l.l)||l.u<=0||l.l<=0))throw Error('invalid portable rig');
  const contexts=new Map(),tilts=new Map(),metrics={calls:0,geometryBuilds:0,geometryHits:0,tiltBuilds:0,tiltHits:0,heightAttempts:0,heightBuilds:0,heightHits:0,legAttempts:0};
  function begin(){peakCalls=Math.max(peakCalls,metrics.calls-startCalls);peakLegs=Math.max(peakLegs,metrics.legAttempts-startLegs);startCalls=metrics.calls;startLegs=metrics.legAttempts;limited=false;contexts.clear();tilts.clear();}
  function stats(){return {...metrics,blocked,framesLimited,peakCalls:Math.max(peakCalls,metrics.calls-startCalls),peakLegs:Math.max(peakLegs,metrics.legAttempts-startLegs)};}
  // Visual pilot limits, not veterinary anatomical measurements. Trunk pivots near
  // the centre of the body, not at the ground-origin skeleton root.
  function solve(feet,preferredY,{maxTiltDeg=20,maxSlopeDeg=32,maxCorrection=.28,maxHipDeg=72,maxKneeDeg=115,maxAnkleDeg=100,pivot=[0,1.25,0],rootPreferenceY=preferredY}={}){
   const ranges=[[maxTiltDeg,0,40],[maxSlopeDeg,0,60],[maxCorrection,0,1],[maxHipDeg,1,179],[maxKneeDeg,1,179],[maxAnkleDeg,1,179]];
   if(!Number.isFinite(preferredY)||!Number.isFinite(rootPreferenceY)||!valid(pivot)||ranges.some(([x,a,b])=>!Number.isFinite(x)||x<a||x>b))throw Error('invalid pose limits');
   if(metrics.calls-startCalls>=maxCalls||metrics.legAttempts-startLegs>=maxLegAttempts)return deny();
   metrics.calls++;
   // Preserve validation order and avoid invalid values aliasing serialized keys.
   for(const leg of legs){const f=feet?.[leg.id];if(!f||!valid(f.center)||!valid(f.normal)||len(f.normal)<1e-8)return {ok:false,reason:'invalid target',leg:leg.id};if(unit(f.normal)[1]<Math.cos(maxSlopeDeg*rad)-1e-10)return {ok:false,reason:'slope limit',leg:leg.id};}
   const key=JSON.stringify([maxSlopeDeg,...legs.map(l=>[feet?.[l.id]?.center,feet?.[l.id]?.normal])]);
   let geometry=contexts.get(key);
   if(!geometry){metrics.geometryBuilds++;const targets=[];let sum=[0,0,0];
   for(const leg of legs){const f=feet?.[leg.id];if(!f||!valid(f.center)||!valid(f.normal)||len(f.normal)<1e-8)return {ok:false,reason:'invalid target',leg:leg.id};const n=unit(f.normal);if(n[1]<Math.cos(maxSlopeDeg*rad)-1e-10)return {ok:false,reason:'slope limit',leg:leg.id};sum=add(sum,n);const q=fromTo(up,n),ankle=sub(f.center,rot(q,leg.sole));targets.push({leg,f,n,q,ankle});}
   const normal=unit(sum),slope=Math.acos(clamp(normal[1],-1,1)),axis=slope<1e-9?[1,0,0]:unit(cross(up,normal)),wanted=Math.min(slope,maxTiltDeg*rad);
   geometry={targets,axis,slope};contexts.set(key,geometry);
   }else metrics.geometryHits++;
   const {targets,axis,slope}=geometry,wanted=Math.min(slope,maxTiltDeg*rad);
   // Full bounded tilt first, then four discrete fallbacks. No joint clamping
   // after IK: that would silently break locked hoof positions.
   for(const factor of (wanted<1e-9?[0]:[1,.75,.5,.25,0])){
    const a=wanted*factor,tiltKey=JSON.stringify([key,a,pivot,maxKneeDeg]);let prepared=tilts.get(tiltKey);
    if(!prepared){metrics.tiltBuilds++;const Q=a===0?I:[...mul(axis,Math.sin(a/2)),Math.cos(a/2)],iq=inv(Q),base=sub(pivot,rot(Q,pivot));let lo=-Infinity,hi=Infinity;
    for(const {leg,ankle} of targets){
     const d=sub(ankle,add(base,rot(Q,leg.hip))),xz=d[0]**2+d[2]**2,far=leg.u+leg.l-.004,near=Math.sqrt(leg.u**2+leg.l**2+2*leg.u*leg.l*Math.cos(maxKneeDeg*rad));
     if(xz>far**2){lo=1;hi=0;break;}
     lo=Math.max(lo,d[1]+Math.max(.02,Math.sqrt(Math.max(0,near**2-xz))));hi=Math.min(hi,d[1]+Math.sqrt(Math.max(0,far**2-xz)));
    }
    prepared={Q,iq,base,lo,hi,heights:new Map()};tilts.set(tiltKey,prepared);
    }else metrics.tiltHits++;
    const {Q,iq,base}=prepared;const lo=Math.max(preferredY-maxCorrection,prepared.lo),hi=Math.min(preferredY+maxCorrection,prepared.hi);
    if(lo>hi)continue;
    const preferred=clamp(rootPreferenceY,lo,hi),ys=[preferred,...Array.from({length:17},(_,i)=>lo+(hi-lo)*i/16)].sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
    for(const y of ys){metrics.heightAttempts++;const heightKey=JSON.stringify([y,maxHipDeg,maxAnkleDeg]);if(prepared.heights.has(heightKey)){metrics.heightHits++;const h=prepared.heights.get(heightKey);if(h)return {ok:true,rootY:y,rootTranslation:h.T,rootRotation:Q,tiltDeg:a/rad,tiltFraction:factor,rotations:h.rotations,jointAngles:h.jointAngles,contacts:h.contacts};continue;}metrics.heightBuilds++;const T=add(base,[0,y,0]),rotations={},contacts={},jointAngles={};let good=true;
     for(const {leg,f,n,q,ankle} of targets){if(metrics.legAttempts-startLegs>=maxLegAttempts)return deny();metrics.legAttempts++;
      const delta=sub(rot(iq,sub(ankle,T)),leg.hip),d=len(delta),u=unit(delta),pole=[leg.id[0]==='F'?1:-1,0,0],v=sub(pole,mul(u,dot(u,pole)));
      if(d<1e-8||len(v)<1e-7){good=false;break;}
      const along=(leg.u**2-leg.l**2+d*d)/(2*d),height2=leg.u**2-along**2;if(height2< -1e-10){good=false;break;}
      const k=add(mul(u,along),mul(unit(v),Math.sqrt(Math.max(0,height2)))),hq=fromTo(down,k),lq=fromTo(down,sub(delta,k)),kq=qm(inv(hq),lq),aq=qm(inv(lq),qm(iq,q)),angles=[angle(hq),angle(kq),angle(aq)];
      if(angles[0]>maxHipDeg+1e-7||angles[1]>maxKneeDeg+1e-7||angles[2]>maxAnkleDeg+1e-7){good=false;break;}
      rotations['hip.'+leg.id]=hq;rotations['knee.'+leg.id]=kq;rotations['ankle.'+leg.id]=aq;jointAngles[leg.id]=angles;
      const kg=add(leg.hip,rot(hq,[0,-leg.u,0])),ag=add(kg,rot(qm(hq,kq),[0,-leg.l,0])),soleQ=qm(Q,qm(qm(hq,kq),aq)),center=add(add(T,rot(Q,ag)),rot(soleQ,leg.sole));
      contacts[leg.id]={center,normal:rot(soleQ,up),target:[...f.center],targetNormal:n,soleQ};
     }
     prepared.heights.set(heightKey,good?{T,rotations,jointAngles,contacts}:false);
     if(good)return {ok:true,rootY:y,rootTranslation:T,rootRotation:Q,tiltDeg:a/rad,tiltFraction:factor,rotations,jointAngles,contacts};
    }
   }
   return {ok:false,reason:'no feasible bounded trunk and limb pose'};
  }
  return {solve,begin,stats};
 }
 return {create,rot,angle};
}
const budgetMemoTrunk = budgetMemoTrunkModule();
export const createBudgetMemoHorseTrunkSolver=budgetMemoTrunk.create;
