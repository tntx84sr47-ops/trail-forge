import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {planShadowOwners} from './m35-litter-shadow-budget.mjs';
export function shadowScenario(anchors,cal,hz,assert){
 let previous=null,peak=0,dualPeak=0,mean=0,dualMean=0,changes=0,frames=0,retainedDuringFade=0,evictedDuringFade=0,ghostOwners=0,ghostDualExtra=0,peakOwners=0,skipped=0;
 const summary=streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17);
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));
 const shadowCap=Math.min(1200,Math.floor(cap*.3)),q=planShadowOwners(p,f,all,{cap:shadowCap,previous,maxOwners:32});
 assert(q.triangles<=shadowCap,"shadow cap");assert(Object.keys(q.owners).length<=32,"owners");assert(q.triangles===Object.values(q.owners).reduce((s,v)=>s+v.triangles,0),"exact shadow cost");
 let dual=0;
 for(const [id,v] of Object.entries(q.owners)){const g=f.ghosts[id];assert(p.items[id]&&v.lod===(g?g.from:p.items[id].lod),"shadow owner");assert(v.triangles===all[id].cost[v.lod],"shadow cost");dual+=v.triangles;if(g){ghostOwners++;dual+=all[id].cost[g.to];ghostDualExtra+=all[id].cost[g.to];if(previous?.owners[id]?.lod===g.from)retainedDuringFade++;}}
 for(const id of Object.keys(f.ghosts))if(previous?.owners[id]&&!q.owners[id])evictedDuringFade++;
 assert(JSON.stringify(q)===JSON.stringify(planShadowOwners(p,f,Object.fromEntries(Object.entries(all).reverse()),{cap:shadowCap,previous,maxOwners:32})),"order independence");
 peak=Math.max(peak,q.triangles);dualPeak=Math.max(dualPeak,dual);mean+=q.triangles;dualMean+=dual;changes+=q.changes;frames++;peakOwners=Math.max(peakOwners,Object.keys(q.owners).length);skipped+=q.omitted;previous=q;
 });
 return {hz,frames,peak,dualPeak,mean:mean/frames,dualMean:dualMean/frames,changes,retainedDuringFade,evictedDuringFade,ghostOwners,ghostDualExtra,peakOwners,meanOmitted:skipped/frames,visibleGeometryPeak:summary.peak};
}
