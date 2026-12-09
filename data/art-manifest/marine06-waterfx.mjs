// MARINE-06 reference presentation kernel. No simulation imports, no network authority.
export function marineFxProfile(kind){
 const profiles={rowboat:{beam:1.25,length:3.6,nominal:4.2,spread:.40,life:3.2},ferry:{beam:2.25,length:6.48,nominal:3.5,spread:.30,life:4.5},canoe:{beam:.91,length:4.35,nominal:3.3,spread:.30,life:2.8},raft:{beam:2.05,length:3.8,nominal:1.8,spread:.24,life:2.8},skiff:{beam:1.72,length:5.4,nominal:4.5,spread:.38,life:4.2},sloop:{beam:2.55,length:7.6,nominal:6,spread:.44,life:5},schooner:{beam:3.65,length:12.4,nominal:7,spread:.48,life:6},brig:{beam:5.4,length:18.5,nominal:8,spread:.48,life:7}};
 if(!Object.hasOwn(profiles,kind))throw Error("unknown marine FX kind");return profiles[kind];
}
export const marineFxLimits=Object.freeze({"boats":12,"samples":40,"step":0.2,"splashes":48,"splashLife":0.65,"maxWakeTriangles":1872,"maxSplashTriangles":96});
export function marineOarPose({side,phase,effort=1,kind="rowboat"}){
 if(![-1,1].includes(side)||!Number.isFinite(phase)||!Number.isFinite(effort)||effort<0||effort>1||!["rowboat","ferry","skiff"].includes(kind))throw Error("oar request");
 const t=((phase%1)+1)%1,ease=x=>x*x*(3-2*x),drive=t<.56,q=drive?ease(t/.56):ease((t-.56)/.44),sweep=drive?-.5+q:.5-q;
 const dip=drive?-.21-.16*Math.sin(Math.PI*q):-.21+.80*Math.sin(Math.PI*q);
 const pivot=kind==="ferry"?[side*1.03,.43,-1]:kind==="skiff"?[side*.70,.48,.65]:[side*.60,.34,.35];
 // Oar source points blade along -Y and handle along +Y. Set vector pivot -> blade.
 const len=1.40,dy=(dip-pivot[1])*effort+(.18-pivot[1])*(1-effort),z=effort*Math.sin(sweep)*1.1,dx=side*Math.sqrt(Math.max(0,len*len-dy*dy-z*z));
 const direction=[dx/len,dy/len,z/len],blade=pivot.map((x,i)=>x+direction[i]*len),grip=pivot.map((x,i)=>x-direction[i]*.69);
 return {pivot,direction,blade,grip,drive,immersion:Math.max(0,-blade[1]),phase:t};
}
export function marineSurfaceAppearance({height,waterY,spray=0,wetness=0,occupied=false,time=0,x=0,z=0,wave=0}){
 if(![height,waterY,spray,wetness,time,x,z,wave].every(Number.isFinite))throw Error("surface request");
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=x=>x*x*(3-2*x),a=clamp((waterY+.22-height)/.40),wet=clamp(Math.max(wetness*.7,smooth(a),spray*.8));
 const w=clamp(wave);return {wet,diffuseScale:1-.30*wet,roughness:.87-.28*wet,heave:occupied?0:w*.045*Math.sin(time*1.8+x*.12+z*.08),roll:occupied?0:w*.024*Math.sin(time*1.3+z*.16),pitch:occupied?0:w*.016*Math.cos(time*1.5+x*.14)};
}
export class MarineFxPool{
 constructor(){this.trails=new Map();this.splashes=[];this.time=null;}
 reset(){this.trails.clear();this.splashes.length=0;this.time=null;}
 update(time,boats,water,camera={x:0,z:0},quality="near"){
  if(!Number.isFinite(time)||!Array.isArray(boats)||typeof water!=="function"||![camera.x,camera.z].every(Number.isFinite)||!["near","mid"].includes(quality))throw Error("invalid FX input");
  if(this.time!==null&&time<this.time)this.reset();this.time=time;
  const lim=marineFxLimits,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),valid=b=>b&&typeof b.id==="string"&&[b.x,b.z,b.yaw].every(Number.isFinite)&&["rowboat","ferry","canoe","raft","skiff","sloop","schooner","brig"].includes(b.kind);
  const selected=boats.filter(valid).sort((a,b)=>Math.hypot(a.x-camera.x,a.z-camera.z)-Math.hypot(b.x-camera.x,b.z-camera.z)||(a.id<b.id?-1:a.id>b.id?1:0)).filter((b,i,a)=>a.findIndex(q=>q.id===b.id)===i).slice(0,lim.boats);
  const ids=new Set(selected.map(b=>b.id));for(const id of this.trails.keys())if(!ids.has(id))this.trails.delete(id);
  this.splashes=this.splashes.filter(s=>ids.has(s.id)&&time-s.t<lim.splashLife);
  const wet=(x,z)=>{const h=water(x,z);return h&&h.depth>.07&&Number.isFinite(h.surface)?h:null;};
  const yawDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  for(const b of selected){
   const p=marineFxProfile(b.kind),h=wet(b.x,b.z);let s=this.trails.get(b.id);
   const clear=()=>{this.trails.delete(b.id);this.splashes=this.splashes.filter(q=>q.id!==b.id);};
   if(!h||b.docked||b.teleport){clear();continue;}
   if(!s){this.trails.set(b.id,{last:{...b,t:time},next:time+lim.step,history:[],contacts:[false,false],contactReady:false});continue;}
   const dt=time-s.last.t;if(dt<=0)continue;
   const dx=b.x-s.last.x,dz=b.z-s.last.z,dist=Math.hypot(dx,dz),speed=dist/dt,angle=yawDelta(s.last.yaw,b.yaw);
   if(dt>1||dist>Math.max(2,p.nominal*dt*2.5)||Math.abs(angle)>1.35||s.last.kind!==b.kind){clear();this.trails.set(b.id,{last:{...b,t:time},next:time+lim.step,history:[],contacts:[false,false],contactReady:false});continue;}
   const moving=speed>.12&&b.propelling!==false,power=moving?clamp(speed/p.nominal):0,forward=moving?[dx/dist,dz/dist]:[Math.sin(b.yaw),Math.cos(b.yaw)];
   while(s.next<=time+1e-8){
    const a=clamp((s.next-s.last.t)/dt),x=s.last.x+dx*a,z=s.last.z+dz*a,yaw=s.last.yaw+angle*a,sternX=x-Math.sin(yaw)*p.length*.46,sternZ=z-Math.cos(yaw)*p.length*.46;
    const w=wet(sternX,sternZ);
    if(moving&&w){s.history.push({x:sternX,z:sternZ,t:s.next,power,fx:forward[0],fz:forward[1]});if(s.history.length>lim.samples)s.history.shift();}
    else if(s.history.length&&s.history.at(-1)!==null){s.history.push(null);if(s.history.length>lim.samples)s.history.shift();}
    s.next+=lim.step;
   }
   s.history=s.history.filter(q=>q===null||time-q.t<p.life);
   if(["rowboat","ferry","skiff"].includes(b.kind)&&moving&&Number.isFinite(b.phase)){
    for(let i=0;i<2;i++){const o=marineOarPose({kind:b.kind,side:i?1:-1,phase:b.phase,effort:power}),[x,y,z]=o.blade,wx=b.x+x*Math.cos(b.yaw)+z*Math.sin(b.yaw),wz=b.z-x*Math.sin(b.yaw)+z*Math.cos(b.yaw),wh=wet(wx,wz),contact=!!wh&&h.surface+y<wh.surface-.025;
     if(s.contactReady&&contact&&!s.contacts[i]&&this.splashes.length<lim.splashes)this.splashes.push({id:b.id,x:wx,z:wz,t:time,power});
     s.contacts[i]=contact;
    }s.contactReady=true;
   }else{s.contacts=[false,false];s.contactReady=false;}
   s.last={...b,t:time};
  }
  const positions=[],alpha=[],splashPositions=[],splashAlpha=[];
  function quad(out,alphas,corners,opacity){
   // Conservative sampled wetness: four corners, four edge midpoints, centroid.
   const probes=[...corners];for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4];probes.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);}
   probes.push([corners.reduce((s,p)=>s+p[0],0)/4,corners.reduce((s,p)=>s+p[1],0)/4]);
   const hits=probes.map(p=>wet(...p));if(hits.some(h=>!h))return;
   if(Math.max(...hits.map(h=>h.surface))-Math.min(...hits.map(h=>h.surface))>.35)return;
   const f=hits.reduce((s,h)=>Math.min(s,clamp((h.depth-.07)/.30)),1),a=opacity*f;if(a<.006)return;
   for(const i of [0,2,1,0,3,2]){out.push(corners[i][0],hits[i].surface+.018,corners[i][1]);alphas.push(a);}
  }
  for(const b of selected){const s=this.trails.get(b.id);if(!s)continue;const p=marineFxProfile(b.kind),history=s.history;
   for(let i=1;i<history.length;){const start=i-1,step=quality==="mid"&&history[i+1]&&history[i]&&history[start]&&history[i+1].t-history[start].t<=lim.step*2.01?2:1;const a=history[start],d=history[start+step];i=start+step+1;if(!a||!d||d.t-a.t>lim.step*(step+.51))continue;
    const ageA=time-a.t,ageB=time-d.t;if(ageA<0||ageB<0)continue;
    for(const side of [-1,1]){
     const point=(q,age,outer)=>{const w=p.beam*.37+p.spread*age,th=.055+.10*age;return [q.x+q.fz*side*(w+(outer?th:-th)),q.z-q.fx*side*(w+(outer?th:-th))];};
     const opacity=.66*Math.min(a.power,d.power)*Math.pow(Math.max(0,1-Math.max(ageA,ageB)/p.life),1.4);
     quad(positions,alpha,[point(a,ageA,false),point(a,ageA,true),point(d,ageB,true),point(d,ageB,false)],opacity);
    }
   }
  }
  for(const s of this.splashes){const age=time-s.t,r=.08+age*.52,a=.65*s.power*Math.max(0,1-age/lim.splashLife);quad(splashPositions,splashAlpha,[[s.x-r,s.z-r],[s.x+r,s.z-r],[s.x+r,s.z+r],[s.x-r,s.z+r]],a);}
  return {wake:{positions,alpha},splash:{positions:splashPositions,alpha:splashAlpha},stats:{tracked:this.trails.size,samples:[...this.trails.values()].reduce((n,s)=>n+s.history.length,0),splashes:this.splashes.length,wakeTriangles:positions.length/9,splashTriangles:splashPositions.length/9}};
 }
}
