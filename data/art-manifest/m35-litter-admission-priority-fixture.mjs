import {streamingScenario} from './m35-litter-streaming-fixture.mjs';
import {composeResidentLitter} from './m35-litter-resident-compose.mjs';
import {admissionFootprint,viewAdmissionPriority} from './m35-litter-admission-priority.mjs';
export function priorityScenario(anchors,cal,hz,assert){
 const states=[null,null],stats=[0,1].map(mode=>({mode,frames:0,missingArea:0,totalArea:0,missingVisible:0,maxWait:0,peakPending:0,peakVisible:0,peakShadow:0,firstArea:0,firstTotalArea:0,firstVisible:0,added:0,removed:0,hard:0}));
 streamingScenario(anchors,cal,hz,"reserve",assert,(p,f,active,cap)=>{
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17),camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
 const all=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));
 const footprints=Object.fromEntries(Object.keys(p.items).map(id=>[id,admissionFootprint(all[id],cal,camera)]));
 const total=Object.values(footprints).reduce((n,f)=>n+f.area,0);
 for(const s of stats){const q=composeResidentLitter(p,all,{cap,shadowCap:Math.min(1200,Math.floor(cap*.3)),nowMs:p.nowMs,previous:states[s.mode],priority:s.mode?(_,a)=>viewAdmissionPriority(a,cal,camera):null});
 const a=q.admission,missing=Object.keys(a.pending).reduce((n,id)=>n+footprints[id].area,0),visible=Object.keys(a.pending).filter(id=>footprints[id].visible).length;
 assert(a.added.length<=16&&q.fade.triangles<=cap&&q.shadow.triangles<=Math.min(1200,Math.floor(cap*.3)),"caps");
 for(const id of Object.keys(q.fade.ghosts))assert(a.items[id]&&!a.pending[id],"ghost");
 for(const id of Object.keys(q.shadow.owners))assert(a.items[id]&&!a.pending[id],"owner");
 assert(Object.keys(a.items).length+Object.keys(a.pending).length===Object.keys(p.items).length,"partition");
 if(!s.frames){s.firstArea=total-missing;s.firstTotalArea=total;s.firstVisible=Object.keys(a.items).filter(id=>footprints[id].visible).length}
 s.frames++;s.missingArea+=missing;s.totalArea+=total;s.missingVisible+=visible;s.maxWait=Math.max(s.maxWait,a.maxAdmittedWaitMs);s.peakPending=Math.max(s.peakPending,Object.keys(a.pending).length);s.peakVisible=Math.max(s.peakVisible,q.fade.triangles);s.peakShadow=Math.max(s.peakShadow,q.shadow.triangles);s.added+=a.added.length;s.removed+=a.removed.length;s.hard+=q.fade.hard;states[s.mode]=q;
 }
 });return {hz,rows:stats.map(s=>({...s,missingAreaFraction:s.missingArea/s.totalArea,firstAreaFraction:s.firstArea/s.firstTotalArea,pendingEnd:Object.keys(states[s.mode].admission.pending).length}))};
}
