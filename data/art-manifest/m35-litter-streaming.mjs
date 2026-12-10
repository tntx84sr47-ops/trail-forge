// G3B diagnostic streaming admission and geometric overlap reservation.
// Does not render fades, perform actual IO or manage native WORLD chunks.
import {planWorldLitter} from "./m35-litter-world-scheduler.mjs";
export function chooseChunks(chunks,{cap=6000,ground=0,nowMs=0,previous=null,margin=.12,holdMs=500,admitIntervalMs=250}={}){
 if(!Array.isArray(chunks)||!Number.isSafeInteger(cap)||!Number.isSafeInteger(ground)||ground<0||cap<ground||![nowMs,margin,holdMs,admitIntervalMs].every(Number.isFinite)||nowMs<0||margin<0||holdMs<0||admitIntervalMs<0||previous&&nowMs<previous.nowMs)throw Error("invalid admission input");
 const cmp=(a,b)=>a<b?-1:a>b?1:0,order=(a,b)=>a.distance-b.distance||cmp(a.id,b.id),seen=new Set(),ids=new Set();
 const pool=chunks.map(c=>{if(typeof c.id!=="string"||!/^[-\w]+:-?\d+:-?\d+$/.test(c.id)||seen.has(c.id)||!Number.isFinite(c.distance)||c.distance<0||!Array.isArray(c.anchors)||!c.anchors.length)throw Error("invalid chunk");seen.add(c.id);let coarse=0;for(const a of c.anchors){if(typeof a.id!=="string"||!a.id.startsWith(c.id+":")||!/^[-\w]+:-?\d+:-?\d+:\d+$/.test(a.id)||ids.has(a.id)||!Number.isSafeInteger(a.cost?.[2])||a.cost[2]<=0)throw Error("invalid ownership or cost");ids.add(a.id);coarse+=a.cost[2]}return {...c,coarse}}).sort(order);
 const old=previous?.since??{},selected=[],since={},forced=[],evicted=[],added=[];let floor=ground,lastAdmissionMs=previous?.lastAdmissionMs??-admitIntervalMs;
 // Existing chunks have priority. Budget contraction or missing source overrides hold.
 for(const c of pool.filter(c=>Object.hasOwn(old,c.id))){if(floor+c.coarse<=cap){selected.push(c);floor+=c.coarse;since[c.id]=old[c.id]}else forced.push(c.id)}
 for(const id of Object.keys(old))if(!seen.has(id))forced.push(id);
 // At most one admission per interval (including initial warmup); may replace more than
 // one retained chunk only when necessary to fit, and all donors must pass hysteresis.
 if(nowMs-lastAdmissionMs>=admitIntervalMs){
 for(const c of pool.filter(c=>!Object.hasOwn(since,c.id)&&!forced.includes(c.id))){
  let need=Math.max(0,floor+c.coarse-cap);const donors=[];let freed=0;
  if(need){for(const d of [...selected].sort((a,b)=>-order(a,b))){if(nowMs-since[d.id]<holdMs||d.distance-c.distance<=margin)continue;donors.push(d);freed+=d.coarse;if(freed>=need)break}}
  if(freed<need||c.coarse>cap-ground)continue;
  for(const d of donors){selected.splice(selected.indexOf(d),1);delete since[d.id];floor-=d.coarse;evicted.push(d.id)}
  selected.push(c);since[c.id]=nowMs;floor+=c.coarse;lastAdmissionMs=nowMs;added.push(c.id);break;
 }}
 selected.sort((a,b)=>cmp(a.id,b.id));forced.sort(cmp);evicted.sort(cmp);
 return {nowMs,lastAdmissionMs,since:Object.fromEntries(selected.map(c=>[c.id,since[c.id]])),selected,admitted:selected.map(c=>c.id),omitted:pool.filter(c=>!Object.hasOwn(since,c.id)).map(c=>c.id).sort(cmp),floor,added,evicted,forced};
}
export function planStreamingLitter(chunks,cal,camera,{cap=6000,ground=0,previous=null,nowMs=0,margin=.12,chunkHoldMs=500,admitIntervalMs=250,rate=20,burst=4,holdMs=200,improvement=.18}={}){
 const admission=chooseChunks(chunks,{cap,ground,nowMs,previous:previous?.admission,margin,holdMs:chunkHoldMs,admitIntervalMs});
 const plan=planWorldLitter(admission.selected,cal,camera,{cap,ground,previous:previous?.plan,nowMs,rate,burst,holdMs,improvement});
 return {admission,plan};
}
export function planFadeBudget(plan,anchors,{cap,previous=null,nowMs,durationMs=180,maxGhosts=24,ground=0}={}){
 if(!Number.isSafeInteger(cap)||!Number.isSafeInteger(ground)||ground<0||!Number.isFinite(nowMs)||nowMs<0||!Number.isFinite(durationMs)||durationMs<=0||!Number.isSafeInteger(maxGhosts)||maxGhosts<0||previous&&nowMs<previous.nowMs||plan.triangles>cap)throw Error("invalid transition budget");
 const cmp=(a,b)=>a<b?-1:a>b?1:0,old=previous?.items??{},ghosts={},items=plan.items,active=Object.keys(items).sort(cmp);let extra=0,expired=0,cancelled=0,started=0,hard=0;
 // Retain valid in-flight ghosts first. Never fade out unloaded chunks or duplicate an ID.
 for(const id of Object.keys(previous?.ghosts??{}).sort(cmp)){const g=previous.ghosts[id];if(nowMs>=g.endMs){expired++;continue}if(!items[id]||items[id].lod!==g.to||!anchors[id]){cancelled++;continue}const cost=anchors[id].cost[g.from];if(Object.keys(ghosts).length>=maxGhosts||plan.triangles+extra+cost>cap){cancelled++;continue}ghosts[id]=g;extra+=cost}
 for(const id of active){if(!old[id]||old[id].lod===items[id].lod)continue;const a=anchors[id],from=old[id].lod,to=items[id].lod;if(!a||!a.cost||![0,1,2].includes(from)||![0,1,2].includes(to))throw Error("invalid fade anchor");
  // Offscreen/budget forced downgrades may still request a fade if capacity permits.
  // This is a geometry overlap reservation, not a shader or visibility assertion.
  const cost=a.cost[from];if(Object.hasOwn(ghosts,id)||Object.keys(ghosts).length>=maxGhosts||plan.triangles+extra+cost>cap){hard++;continue}
  ghosts[id]={from,to,startMs:nowMs,endMs:nowMs+durationMs};extra+=cost;started++;
 }
 return {nowMs,items,ghosts,baseTriangles:plan.triangles,extraTriangles:extra,triangles:plan.triangles+extra,started,hard,cancelled,expired};
}
