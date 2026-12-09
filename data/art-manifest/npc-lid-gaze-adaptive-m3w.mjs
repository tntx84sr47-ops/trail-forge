// M3w: experimental static multi-gaze protection and smooth adaptive envelope.
export function gazeGain(yaw,pitch,{yawLimit=10,pitchLimit=3}={}){
 if(![yaw,pitch,yawLimit,pitchLimit].every(Number.isFinite)||yawLimit<=0||pitchLimit<=0)throw Error('invalid gaze');
 const fade=t=>{const u=Math.max(0,Math.min(1,t));return 1-u*u*u*(10+u*(-15+6*u));};
 return fade(Math.abs(yaw)/yawLimit)*fade(Math.max(0,pitch)/pitchLimit);
}
export function gazeBlend(base,candidate,gain){
 if(!Number.isFinite(gain)||gain<0||gain>1)throw Error('invalid gain');
 return {...base,d:base.d.map((d,k)=>k===2?d.slice():d.map((v,i)=>v+gain*(candidate.d[k][i]-v)))};
}
export function repairLockedLid(base,candidate,faces,repairFaceMorph,margin=.12){
 const faceVertices=new Set(faces.flatMap(f=>base.ix.slice(3*f,3*f+3)));
 const keys=new Set([...faceVertices].map(i=>base.p.slice(i*3,i*3+3).join(',')));
 const d=candidate.d.map(v=>v.slice());
 for(let k=0;k<2;k++){const locked=Array.from({length:base.p.length/3},(_,i)=>i).filter(i=>keys.has(base.p.slice(3*i,3*i+3).join(','))||Math.sign(base.p[i*3])!==(k===0?1:-1)||Math.hypot(...base.d[2].slice(3*i,3*i+3))>0);d[k]=repairFaceMorph(base.p,base.ix,d[k],{margin,passes:200,locked}).delta;}
 return {...base,d};
}
