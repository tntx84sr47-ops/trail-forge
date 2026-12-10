import {stableLitterId,planWorldLitter} from './m35-litter-world-scheduler.mjs';
export function scenario(anchors,cal,hz,assert,onFrame=null){
 const chunks=[-1,0,1].map(cx=>({id:"study:"+cx+":0",cx,anchors:anchors.map(a=>({...a,id:stableLitterId("study",cx,0,a.id),x:a.x+cx*.65,worldTransform:{position:[a.x+cx*.65,.018*a.x+.012*a.z+(a.layer??0),a.z],basis:[[Math.cos(a.yaw),0,Math.sin(a.yaw)],[0,1,0],[-Math.sin(a.yaw),0,Math.cos(a.yaw)]]}}))}));
 const lookup=new Map(chunks.flatMap(c=>c.anchors.map(a=>[a.id,a])));let prev=null,voluntary=0,forced=0,spawned=0,removed=0,peak=0,maxWindow=0,retained=0,mean=0,omissions=0;const snapshots=[];
 for(let i=0;i<=hz*6;i++){
  const t=i/hz,x=-.85+1.7*t/6,camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
  const active=chunks.filter(c=>t<4||c.cx!==-1).map(c=>({...c,distance:Math.abs(c.cx*.65-x)}));
  const cap=t>=2&&t<3?3000:6000,options={cap,ground:0,previous:prev,nowMs:t*1000,rate:20,burst:4,holdMs:200};
  const p=planWorldLitter(active,cal,camera,options);
  assert(p.triangles<=cap&&p.floor<=p.triangles,"cap");assert(p.tokens>=-1e-9&&p.tokens<=4+1e-9,"tokens");
  assert(p.triangles===Object.entries(p.items).reduce((s,[id,v])=>s+lookup.get(id).cost[v.lod],0),"cost");
  assert(Object.keys(p.items).length===p.counts.reduce((s,v)=>s+v,0),"count");
  assert(p.admitted.length+p.omitted.length===active.length,"chunks");
  assert(p.voluntary<=4,"burst");
  const reordered=planWorldLitter([...active].reverse().map(c=>({...c,anchors:[...c.anchors].reverse()})),cal,camera,options);assert(JSON.stringify(p)===JSON.stringify(reordered),"reordering");
  for(const [id,v] of Object.entries(p.items)){assert(lookup.has(id)&&[0,1,2].includes(v.lod),"identity");if(lookup.get(id).fixed)assert(v.lod===2,"fragment");if(prev?.items[id]){retained++;if(prev.items[id].lod===v.lod)assert(prev.items[id].lastMs===v.lastMs,"stable timestamp");else assert(v.lastMs===t*1000,"changed timestamp")}}
  voluntary+=p.voluntary;forced+=p.forced;spawned+=p.spawned;removed+=p.removed.length;omissions+=p.omitted.length;peak=Math.max(peak,p.triangles);mean+=p.triangles;
  assert(voluntary<=4+20*t+1e-7,"elapsed token bound");if(i%hz===0)snapshots.push({t,triangles:p.triangles,admitted:p.admitted.length,active:Object.keys(p.items).length,voluntary,forced});if(onFrame)onFrame(p,active,cap);prev=p;
 }
 return {hz,frames:hz*6+1,voluntary,forced,spawned,removed,peak,meanTriangles:mean/(hz*6+1),retained,omissions,snapshots};
}
