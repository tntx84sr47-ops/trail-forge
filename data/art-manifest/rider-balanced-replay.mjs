// M3g: deterministic offline adapter from accepted horse transitions to rider poses.
// Horse-local yaw-aligned +X forward; not an authoritative movement or physics system.
const rates={Walk:1.12,Trot:1.62,Canter:1.75,Gallop:2.05};
export function createBalancedRiderReplay(pilot,horseDoc){
 const speed=Object.fromEntries(horseDoc.animations.map(a=>[a.name,a.extras.referenceSpeed]));
 function frame(replay,index,{stabilization=.65,lateralAcceleration=0,useReferenceAcceleration=true}={}){
  if(!replay?.admissible||!Number.isInteger(index)||index<0||index>=replay.frames.length)throw Error('only admitted complete replay frames are supported');
  const req=replay.request,f=replay.frames[index],{from,to,phase,destinationPhase,duration}=req;
  if(!rates[from]||!rates[to]||!f.corrected||!Number.isFinite(f.time)||f.time<0||f.time>duration+1e-8)throw Error('invalid accepted frame');
  const x=Math.min(1,f.time/duration),blend=x*x*(3-2*x),a=phase+f.time*rates[from],b=destinationPhase+f.time*rates[to];
  const scale=req.strideScale??1;if(!Number.isFinite(scale)||scale<.4||scale>1)throw Error('invalid reference stride scale');
  const referenceAcceleration=(speed[to]-speed[from])*scale*6*x*(1-x)/duration;
  const acceleration=useReferenceAcceleration?Math.max(-20,Math.min(20,referenceAcceleration)):0;
  const pose=pilot.poseOnHorse(f.corrected,from,a,to,blend,b,{stabilization,acceleration,lateralAcceleration});
  return {pose,acceleration,referenceAcceleration,time:f.time,distance:f.distance};
 }
 return {frame};
}
