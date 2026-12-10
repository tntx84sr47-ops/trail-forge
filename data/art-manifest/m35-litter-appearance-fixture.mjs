import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {composeResidentLitter} from './m35-litter-resident-compose.mjs';
import {viewAdmissionPriority} from './m35-litter-admission-priority.mjs';
import {planAppearance} from './m35-litter-appearance.mjs';
export function appearanceScenario(anchors,cal,hz,assert){
 let prev=null,states=[16,48,96].map(maxActive=>({maxActive,previous:null,started:0,hard:0,completed:0,cancelled:0,peakActive:0,peakTriangles:0,activeSum:0,frames:0}));
 streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17),camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));
 const q=composeResidentLitter(p,all,{cap,shadowCap:Math.min(1200,Math.floor(cap*.3)),nowMs:p.nowMs,previous:prev,priority:(_,a)=>viewAdmissionPriority(a,cal,camera)});prev=q;
 for(const s of states){
 const a=planAppearance(q.admission,q.fade,all,{previous:s.previous,nowMs:p.nowMs,durationMs:160,maxActive:s.maxActive}),count=Object.keys(a.entries).length;
 assert(count<=s.maxActive&&a.extraTriangles===0&&q.fade.triangles<=cap,"appearance budget");
 for(const id of Object.keys(a.entries)){assert(q.admission.items[id]&&!q.fade.ghosts[id]&&a.samples[id]>=0&&a.samples[id]<1,"appearance ownership");if(s.previous?.entries[id])assert(a.samples[id]>=s.previous.samples[id],"progress monotonic")}
 for(const id of q.admission.removed)assert(!a.entries[id],"removed");
 s.started+=a.started;s.hard+=a.hard;s.completed+=a.completed;s.cancelled+=a.cancelled;s.peakActive=Math.max(s.peakActive,count);s.peakTriangles=Math.max(s.peakTriangles,a.triangles);s.activeSum+=count;s.frames++;s.previous=a;
 }
 });return {hz,rows:states.map(({previous,...s})=>({...s,remaining:Object.keys(previous.entries).length,meanActive:s.activeSum/s.frames}))};
}
