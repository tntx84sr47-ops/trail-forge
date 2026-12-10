import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {composeResidentLitter} from './m35-litter-resident-compose.mjs';
export function residentScenario(anchors,cal,hz,assert){
 let prev=null,frames=0,peakVisible=0,peakShadow=0,peakPending=0,peakAdd=0,peakGhosts=0,added=0,removed=0,started=0,hard=0,expired=0,cancelled=0,maxWait=0;
 streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17);
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));
 const shadowCap=Math.min(1200,Math.floor(cap*.3)),q=composeResidentLitter(p,all,{cap,shadowCap,nowMs:p.nowMs,previous:prev});
 const a=q.admission,b=q.fade,s=q.shadow;
 assert(b.triangles<=cap&&s.triangles<=shadowCap,"both caps");
 assert(a.added.length<=16,"admission burst");
 assert(Object.keys(a.items).length+Object.keys(a.pending).length===Object.keys(p.items).length,"partition");
 for(const [id,g] of Object.entries(b.ghosts)){assert(a.items[id]&&prev?.admission.items[id]&&a.items[id].lod===g.to,"ghost only resident");assert(!a.added.includes(id),"no ghost on newly admitted item")}
 for(const [id,o] of Object.entries(s.owners)){assert(a.items[id]&&!Object.hasOwn(a.pending,id),"resident shadow");assert(o.lod===(b.ghosts[id]?.from??a.items[id].lod),"shadow owner lod")}
 for(const id of a.removed){assert(!b.ghosts[id]&&!s.owners[id],"no orphan after removal")}
 assert(b.triangles===a.triangles+Object.entries(b.ghosts).reduce((n,[id,g])=>n+all[id].cost[g.from],0),"exact visible cost");
 assert(s.triangles===Object.values(s.owners).reduce((n,o)=>n+o.triangles,0),"exact shadow cost");
 peakVisible=Math.max(peakVisible,b.triangles);peakShadow=Math.max(peakShadow,s.triangles);peakPending=Math.max(peakPending,Object.keys(a.pending).length);peakAdd=Math.max(peakAdd,a.added.length);peakGhosts=Math.max(peakGhosts,Object.keys(b.ghosts).length);maxWait=Math.max(maxWait,a.maxAdmittedWaitMs);
 added+=a.added.length;removed+=a.removed.length;started+=b.started;hard+=b.hard;expired+=b.expired;cancelled+=b.cancelled;frames++;prev=q;
 });
 return {hz,frames,peakVisible,peakShadow,peakPending,peakAdd,peakGhosts,added,removed,started,hard,expired,cancelled,maxWait,remaining:Object.keys(prev.admission.items).length,pendingEnd:Object.keys(prev.admission.pending).length};
}
