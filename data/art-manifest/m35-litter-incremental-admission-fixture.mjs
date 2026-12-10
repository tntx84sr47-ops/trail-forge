import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {incrementalAdmission} from './m35-litter-incremental-admission.mjs';
export function admissionScenario(anchors,cal,hz,assert){
 let previous=null,peakAdded=0,baselinePeak=0,maxWait=0,peakPending=0,meanPending=0,frames=0,added=0,removed=0,droppedPending=0,peakTriangles=0,structuralBaseline=0;
 streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,a])));
 const q=incrementalAdmission(p,all,{previous,nowMs:p.nowMs,rate:480,burst:16});
 assert(q.triangles<=p.triangles&&q.triangles<=cap,"triangle cap");
 assert(q.added.length<=16&&q.tokens>=0&&q.tokens<=16,"admission bucket");
 for(const id of Object.keys(q.items))assert(p.items[id]&&q.items[id].lod===p.items[id].lod,"active subset");
 for(const id of Object.keys(q.pending))assert(p.items[id]&&!q.items[id],"pending subset");
 assert(Object.keys(q.items).length+Object.keys(q.pending).length===Object.keys(p.items).length,"complete partition");
 assert(JSON.stringify(q)===JSON.stringify(incrementalAdmission({...p,items:Object.fromEntries(Object.entries(p.items).reverse())},all,{previous,nowMs:p.nowMs,rate:480,burst:16})),"determinism");
 for(const id of Object.keys(previous?.pending??{}))if(!p.items[id])droppedPending++;
 added+=q.added.length;removed+=q.removed.length;structuralBaseline+=p.spawned;
 assert(added<=16+480*p.nowMs/1000+1e-6,"elapsed budget");
 peakAdded=Math.max(peakAdded,q.added.length);baselinePeak=Math.max(baselinePeak,p.spawned);maxWait=Math.max(maxWait,q.maxAdmittedWaitMs);peakPending=Math.max(peakPending,Object.keys(q.pending).length);meanPending+=Object.keys(q.pending).length;peakTriangles=Math.max(peakTriangles,q.triangles);frames++;previous=q;
 });
 return {hz,frames,peakAdded,baselinePeak,maxWait,peakPending,meanPending:meanPending/frames,added,removed,droppedPending,peakTriangles,structuralBaseline,remaining:Object.keys(previous.items).length,pendingAtEnd:Object.keys(previous.pending).length};
}
