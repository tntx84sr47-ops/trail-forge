// MARINE-13 stationary two-hand cargo transfer study. No inventory, physics, or game commands.
import {createMarineContactPilot} from './marine11-contact.mjs';
import {buildFishingArt} from './marine03-fishing.mjs';
import {buildWreck} from './marine05-wreck.mjs';
export function marineCargoStudy(doc,kind,{height=.65,destination=.80,reach=.55,load=.5,style='balanced'}={}){
 if(!["fish-crate","cargo_barrel"].includes(kind)||![height,destination,reach,load].every(Number.isFinite)||height<0||destination<0||load<0||load>1||reach<.45||reach>.9)throw Error("cargo study input");
 if(!["original","balanced"].includes(style))throw Error("style");
 const rig=createMarineContactPilot(doc),root=rig.id("core"),I=[0,0,0,1],smooth=t=>t*t*(3-2*t),cl=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,barrel=kind==="cargo_barrel",mesh=barrel?buildWreck(kind,"near"):buildFishingArt(kind,"near"),half=barrel?.335:.2175,gripY=barrel?.45:.241,back=barrel?.356:.31,low=Math.min(height,destination),top=Math.max(height,destination);
 function sample(t){
  if(!Number.isFinite(t)||t<0||t>1)throw Error("cargo phase");
  // Start already grasped. Lift, transfer, lower. No walking or reach-to-grasp clip.
  const lift=smooth(cl(t/.25)),lower=smooth(cl((t-.75)/.25)),transfer=smooth(cl((t-.25)/.5)),base=mix(height,destination,transfer)+(.12+.06*load)*(lift-lower),z=reach+.035*Math.sin(Math.PI*transfer)**2,object=[0,base,z];
  const p=rig.rest(),hands=[],feet=[],pitch=style==='original'?.10+.12*load+.16*(1-lift+lower):.10+.05*load+.08*(1-lift+lower),rootY=.76-.09*load-.08*Math.max(0,.65-base),rootZ=style==='original'?-.055:.02;
  p[root]={t:[0,rootY,rootZ],q:[Math.sin(pitch/2),0,0,Math.cos(pitch/2)]};
  for(const [suffix,sign] of [["L",1],["R",-1]]){
   const target=[sign*half,base+gripY,z],handQ=[0,0,Math.sin(-sign*Math.PI/4),Math.cos(-sign*Math.PI/4)],wrist=[target[0]+sign*.05,target[1],target[2]],sole=[sign*.16,0,.04],ankle=[sole[0],sole[1]+.095,sole[2]-.105];
   if(!rig.solve(p,"hip."+suffix,"knee."+suffix,"ankle."+suffix,ankle,I,[sign*.2,0,1]))return {ok:false,reason:"unreachable leg",t};
   if(!rig.solve(p,"shoulder."+suffix,"elbow."+suffix,"wrist."+suffix,wrist,handQ,[sign*.75,-1,-.15]))return {ok:false,reason:"unreachable arm",t};
   for(const f of ["index","middle","ring","little","thumb"])for(let j=1;j<=3;j++){const v=(f==="thumb"?[.28,.36,.18]:[.45,.65,.35])[j-1];p[rig.id(f+"."+suffix+"."+j)].q=[Math.sin(-v/2),0,0,Math.cos(-v/2)];}
   hands.push({suffix,target,sign});feet.push({suffix,target:sole});
  }
  const g=rig.globals(p);for(const c of hands){let w=g[rig.id("wrist."+c.suffix)];c.actual=[w.t[0]-c.sign*.05,w.t[1],w.t[2]];}for(const c of feet){let a=g[rig.id("ankle."+c.suffix)];c.actual=[a.t[0],a.t[1]-.095,a.t[2]+.105];}
  // Conservative forward-space check against core/shoulder/hip centres, not a skin collision test.
  let clearance=Infinity;for(const name of ["core","hip.L","hip.R","shoulder.L","shoulder.R"]){const v=g[rig.id(name)].t;clearance=Math.min(clearance,z-back-v[2]-.10);}
  return {ok:clearance>=0,reason:clearance>=0?null:"cargo behind torso clearance plane",t,pose:p,object,hands,feet,clearance,root:p[root].t,kind,load};
 }
 return {sample,mesh,kind,height,destination,reach,load,low,top};
}
