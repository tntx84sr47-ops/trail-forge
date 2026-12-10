import {stableLitterId,planWorldLitter} from './m35-litter-world-scheduler.mjs';
import {planStreamingLitter,planFadeBudget} from './m35-litter-streaming.mjs';
export function streamingScenario(anchors,cal,hz,mode,assert,onFrame=null){
 const chunks=[-1,0,1].map(cx=>({id:"study:"+cx+":0",cx,anchors:anchors.map(a=>({...a,id:stableLitterId("study",cx,0,a.id),x:a.x+cx*.65,worldTransform:{position:[a.x+cx*.65,.018*a.x+.012*a.z+(a.layer??0),a.z],basis:[[Math.cos(a.yaw),0,Math.sin(a.yaw)],[0,1,0],[-Math.sin(a.yaw),0,Math.cos(a.yaw)]]}}))}));
 const all=Object.fromEntries(chunks.flatMap(c=>c.anchors.map(a=>[a.id,a])));let prev=null,fade=null,peak=0,spawned=0,removed=0,voluntary=0,forced=0,started=0,hard=0,cancelled=0,expired=0,maxGhosts=0,extraPeak=0,extraSum=0,proxySum=0,baseSum=0,admissions=0,lastAdmit=-Infinity,boundaryChurn=0;const snapshots=[];
 for(let i=0;i<=hz*8;i++){
  const t=i/hz,nowMs=t*1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17);
  const camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
  const active=chunks.filter(c=>t<7||c.cx!==-1).map(c=>({...c,distance:Math.abs(c.cx*.65-x)}));
  const cap=t>=4&&t<5?1800:t>=5&&t<7?6000:3000,planCap=mode==="reserve"?Math.max(0,cap-Math.min(600,Math.max(0,cap-1564))):cap;
  const options={cap:planCap,previous:prev,nowMs,rate:20,burst:4,holdMs:200};
  const state=mode==="greedy"?{plan:planWorldLitter(active,cal,camera,{...options,previous:prev?.plan})}:planStreamingLitter(active,cal,camera,options);
  const p=state.plan,f=planFadeBudget(p,all,{cap,previous:fade,nowMs});
  assert(p.triangles<=planCap&&f.triangles<=cap,"cap");assert(f.extraTriangles===Object.entries(f.ghosts).reduce((s,[id,g])=>s+all[id].cost[g.from],0),"ghost cost");assert(Object.keys(f.ghosts).length<=24,"ghost count");
  assert(p.triangles===Object.entries(p.items).reduce((s,[id,v])=>s+all[id].cost[v.lod],0),"cost");
  for(const [id,g] of Object.entries(f.ghosts)){assert(p.items[id].lod===g.to&&g.from!==g.to&&nowMs<g.endMs,"ghost validity")}
  if(state.admission){const a=state.admission;assert(a.added.length<=1,"admission count");if(a.added.length){assert(nowMs-lastAdmit>=250-1e-8,"admission interval");lastAdmit=nowMs;admissions++}const reverse=planStreamingLitter([...active].reverse().map(c=>({...c,anchors:[...c.anchors].reverse()})),cal,camera,options);assert(JSON.stringify(reverse.plan)===JSON.stringify(p),"deterministic");}
  if(i&&t<3)boundaryChurn+=p.spawned+p.removed.length;
  spawned+=p.spawned;removed+=p.removed.length;voluntary+=p.voluntary;forced+=p.forced;started+=f.started;hard+=f.hard;cancelled+=f.cancelled;expired+=f.expired;peak=Math.max(peak,f.triangles);extraPeak=Math.max(extraPeak,f.extraTriangles);maxGhosts=Math.max(maxGhosts,Object.keys(f.ghosts).length);extraSum+=f.extraTriangles;proxySum+=p.proxy;baseSum+=p.triangles;
  if(i%hz===0)snapshots.push({t,cap,planCap,base:p.triangles,total:f.triangles,admitted:p.admitted.length,ghosts:Object.keys(f.ghosts).length});
  if(onFrame)onFrame(p,f,active,cap);prev=state;fade=f;
 }
 return {hz,mode,frames:hz*8+1,spawned,removed,remaining:Object.keys(prev.plan.items).length,boundaryChurn,admissions,voluntary,forced,started,hard,cancelled,expired,peak,maxGhosts,extraPeak,meanExtra:extraSum/(hz*8+1),meanProxy:proxySum/(hz*8+1),meanBase:baseSum/(hz*8+1),snapshots};
}
