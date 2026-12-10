// V10.8 offline two-variant transition planner. Renderer consumes complementary
// dither masks; this module neither draws nor implements a Godot shader.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const key=p=>p===null?"none":String(p.actualTier)+":"+p.kind+":"+p.meshLod+":"+p.refined+":"+p.meshSeed;
const same=(a,b)=>key(a)===key(b);
export function detailDither(x,y,seed=0){
 if(![x,y,seed].every(Number.isSafeInteger))throw Error("invalid dither coordinate");
 let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1597334677);h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967296;
}
export function lodTransitionFrame(target,previous=null,options={}){
 const {dt=1/60,duration=.24,triangleCaps=[5400,4200,2400],instanceCaps=[70,150,280]}=options;
 if(!target||!Array.isArray(target.selected)||!Number.isFinite(dt)||dt<0||!Number.isFinite(duration)||duration<=0||![triangleCaps,instanceCaps].every(a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isSafeInteger(v)&&v>=0)))throw Error("invalid transition options");
 const desired=new Map(),old=new Map((previous?.entries??[]).map(e=>[e.id,e]));
 const triangles=[0,0,0],counts=[0,0,0],entries=[],draws=[],stats={started:0,reversed:0,retargeted:0,hardCuts:0,active:0};
 function cost(p){if(!p||!Number.isSafeInteger(p.triangles)||p.triangles<0||![0,1,2].includes(p.desiredTier))throw Error("invalid draw");}
 function fits(p){const t=p.desiredTier;return triangles[t]+p.triangles<=triangleCaps[t]&&counts[t]+1<=instanceCaps[t];}
 function reserve(p){triangles[p.desiredTier]+=p.triangles;counts[p.desiredTier]++;}
 for(const p of target.selected){cost(p);if(typeof p.id!=="string"||desired.has(p.id))throw Error("duplicate target");desired.set(p.id,p);if(!fits(p))throw Error("base target exceeds total caps");reserve(p);}
 const ids=[...new Set([...desired.keys(),...old.keys()])].sort(cmp);
 for(const id of ids){
  const to=desired.get(id)??null,prior=old.get(id);
  let from=null,progress=1,invert=false;
  if(!prior){if(to&&previous){progress=0;stats.started++;}}
  else if(same(prior.to,to)){from=prior.from;progress=prior.progress;invert=prior.invert??false;}
  else if(prior.progress<1&&same(prior.from,to)){from=prior.to;progress=1-prior.progress;invert=!(prior.invert??false);stats.reversed++;}
  else{from=prior.progress<.5?prior.from:prior.to;progress=0;stats.started++;if(prior.progress<1)stats.retargeted++;}
  if(same(from,to))progress=1;
  progress=Math.min(1,progress+dt/duration);
  if(progress<1&&from){cost(from);if(!fits(from)){progress=1;stats.hardCuts++;}else reserve(from);}
  if(progress===1)from=null;
  if(progress<1){stats.active++;if(from)draws.push({id,variant:from,role:"outgoing",coverage:1-progress,threshold:progress,invert});if(to)draws.push({id,variant:to,role:"incoming",coverage:progress,threshold:progress,invert});}
  else if(to)draws.push({id,variant:to,role:"solid",coverage:1,threshold:1,invert:false});
  if(to||progress<1&&from)entries.push({id,from,to,progress,invert});
 }
 return {entries,draws,triangles,counts,stats};
}
// Same pixel threshold for both draws, independent of frame. Outgoing keeps the
// complement of incoming; on different silhouettes this is NOT a coverage proof.
export function keepDetailPixel(role,threshold,x,y,seed=0,invert=false){
 if(!["solid","incoming","outgoing"].includes(role)||!Number.isFinite(threshold)||threshold<0||threshold>1||typeof invert!=="boolean")throw Error("invalid dither threshold");
 const v=detailDither(x,y,seed);const incoming=invert?v>=1-threshold:v<threshold;return role==="solid"||(role==="incoming"?incoming:!incoming);
}
