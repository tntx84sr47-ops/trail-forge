// Engine-independent, procedural, in-place pilot clips. No game commands or root motion.
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),unit=a=>mul(a,1/(length(a)||1)),cl=x=>Math.max(0,Math.min(1,x)),sm=x=>{let t=cl(x);return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
const Q=[0,0,0,1],qx=a=>[Math.sin(a/2),0,0,Math.cos(a/2)],qz=a=>[0,0,Math.sin(a/2),Math.cos(a/2)];
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
function qm(a,b){const v=add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3)));return [...v,a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];}
function rotate(q,v){return qm(qm(q,[...v,0]),inv(q)).slice(0,3);}
function fromTo(a,b){a=unit(a);b=unit(b);const d=dot(a,b);if(d<-.999999){const axis=unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0]));return [...axis,0];}return unit([...cross(a,b),1+d]);}
export const HERO_CLIPS=[
 {name:'Idle',duration:3,speed:0,stance:1,lift:0,drop:.025},
 {name:'Walk',duration:.92,speed:1.2,stance:.62,lift:.085,drop:.075},
 {name:'Run',duration:.68,speed:2.6,stance:.42,lift:.15,drop:.105},
 {name:'Grip',duration:1.6,speed:0,stance:1,lift:0,drop:.025}
];
function legTarget(spec,p,phase){if(!spec.speed)return {p:[...p],stance:true};const t=phase-Math.floor(phase),step=spec.speed*spec.duration*spec.stance,half=step/2;
 if(t<=spec.stance)return {p:[p[0],p[1],p[2]+half-step*t/spec.stance],stance:true};
 const swing=(t-spec.stance)/(1-spec.stance);return {p:[p[0],p[1]+spec.lift*Math.sin(Math.PI*swing)**2,p[2]+mix(-half,half,sm(swing))],stance:false};}
function solveLeg(h,k,a,target){
 const upper=sub(k,h),lower=sub(a,k),l1=length(upper),l2=length(lower),delta=sub(target,h),d=length(delta);
 if(d>l1+l2-1e-6||d<Math.abs(l1-l2)+1e-6)throw Error('unreachable gait target '+d);
 const u=unit(delta),forward=unit(sub([0,0,1],mul(u,u[2]))),along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along)),kp=add(h,add(mul(u,along),mul(forward,height)));
 const hip=fromTo(upper,sub(kp,h)),kneeWorld=fromTo(lower,sub(target,kp)),knee=qm(inv(hip),kneeWorld);
 return {hip,knee,kneeWorld,endpoint:add(add(h,rotate(hip,upper)),rotate(qm(hip,knee),lower))};
}
export function sampleHeroClip(spec,t,names,pivots){
 const i=name=>{const k=names.indexOf(name);if(k<0)throw Error('missing bone '+name);return k;},phase=t/spec.duration,rot=names.map(()=>[...Q]),contacts=[];
 const root=add(pivots[0],[0,-spec.drop+(spec.speed?.009*Math.cos(phase*4*Math.PI):.004*Math.sin(phase*2*Math.PI)),0]),delta=sub(root,pivots[0]);
 for(const [side,offset] of [['L',0],['R',.5]]){
  const h=i('hip.'+side),k=i('knee.'+side),a=i('ankle.'+side),target=legTarget(spec,pivots[a],phase+offset);
  const solved=solveLeg(add(pivots[h],delta),add(pivots[k],delta),add(pivots[a],delta),target.p);
  rot[h]=solved.hip;rot[k]=solved.knee;rot[a]=inv(solved.kneeWorld);
  contacts.push({side,stance:target.stance,target:target.p,endpoint:solved.endpoint});
  const swing=spec.speed?Math.sin((phase+offset)*2*Math.PI):.025*Math.sin(phase*2*Math.PI),shoulder=i('shoulder.'+side),elbow=i('elbow.'+side);
  rot[shoulder]=qm(qx(swing*(spec.speed>2?.58:.30)),qz(side==='L'?-.045:.045));rot[elbow]=qx(-.12-(spec.speed>2?.55:.20)*Math.max(0,-swing));
  const grip=spec.name==='Grip'?Math.sin(Math.PI*phase)**2:spec.speed?.12:.045;
  for(const f of ['index','middle','ring','little','thumb'])for(let j=1;j<=3;j++){const thumb=f==='thumb',a0=[.12,.20,.08][j-1],bend=(thumb?[.43,.48,.30]:[1,1.13,.72])[j-1];rot[i(f+'.'+side+'.'+j)]=qx(-a0-grip*bend);}
 }
 rot[i('neck')]=qx(.015*Math.sin(phase*2*Math.PI));
 return {root,rot,contacts};
}
export function appendHeroClips(doc,accessor,names,pivots){
 doc.animations=[];const metrics=[];
 for(const spec of HERO_CLIPS){
  const n=Math.ceil(spec.duration*30),times=Array.from({length:n+1},(_,i)=>spec.duration*i/n),samples=times.map(t=>sampleHeroClip(spec,t,names,pivots));
  const input=accessor(times,'SCALAR',5126,undefined,true),animation={name:spec.name,samplers:[],channels:[],extras:{loop:true,referenceSpeed:spec.speed,stanceFraction:spec.stance,rootMotion:false,procedural:true}};
  const channel=(node,path,values,type)=>{const output=accessor(values,type),s=animation.samplers.push({input,output,interpolation:'LINEAR'})-1;animation.channels.push({sampler:s,target:{node,path}});};
  channel(1,'translation',samples.flatMap(s=>s.root),'VEC3');
  for(let j=1;j<names.length;j++){const values=[];let prev=Q;for(const sample of samples){let q=sample.rot[j];if(dot(prev,q)<0)q=mul(q,-1);values.push(...q);prev=q;}channel(j+1,'rotation',values,'VEC4');}
  let ikError=0,quatError=0,loopError=0,stanceDrift=0;
  for(let j=0;j<samples.length;j++){const s=samples[j];for(const c of s.contacts)ikError=Math.max(ikError,length(sub(c.endpoint,c.target)));for(const q of s.rot)quatError=Math.max(quatError,Math.abs(length(q)-1));if(j){for(let k=0;k<2;k++){const a=samples[j-1].contacts[k],b=s.contacts[k];const dt=times[j]-times[j-1];if(a.stance&&b.stance&&length(sub(a.target,b.target))<.2)stanceDrift=Math.max(stanceDrift,length(add(sub(b.endpoint,a.endpoint),[0,0,spec.speed*dt])));}}}
  const last=samples.at(-1),first=samples[0];loopError=length(sub(first.root,last.root));for(let i=0;i<names.length;i++)loopError=Math.max(loopError,Math.min(length(sub(first.rot[i],last.rot[i])),length(add(first.rot[i],last.rot[i]))));
  if(Math.max(ikError,quatError,loopError,stanceDrift)>1e-5)throw Error('clip audit '+spec.name+': '+[ikError,quatError,loopError,stanceDrift]);
  metrics.push({name:spec.name,samples:samples.length,duration:spec.duration,speed:spec.speed,channels:animation.channels.length,ikError,quatError,loopError,stanceDrift});doc.animations.push(animation);
 }
 doc.asset.extras.motion={source:'Original mathematical pilot; no mocap or artistic animation approval',metrics,limitations:'flat ground in-place clips; speed matched to reference stance only; no blending, slope IK, action events, hip/spine split or tool contact'};
 return metrics;
}
