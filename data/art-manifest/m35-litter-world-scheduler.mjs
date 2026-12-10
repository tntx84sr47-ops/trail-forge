// G3 experimental multi-chunk scheduler. Not a production runtime.
// Input chunks are caller-provided unique ownership partitions, distance in meters.
// Chunk admission is separate from voluntary mesh changes, not a streaming hysteresis policy.
import {screenFootprint,planScreen} from "./m35-litter-budget-screen.mjs";
export function stableLitterId(world,chunkX,chunkZ,slot){
 if(typeof world!=="string"||!/^[a-zA-Z0-9_-]{1,64}$/.test(world)||![chunkX,chunkZ,slot].every(Number.isSafeInteger)||slot<0)throw Error("invalid stable ID");
 return `${world}:${chunkX}:${chunkZ}:${slot}`;
}
export function planWorldLitter(chunks,cal,camera,{cap=6000,ground=0,previous=null,nowMs=0,rate=20,burst=4,holdMs=200,improvement=.18}={}){
 if(!Array.isArray(chunks)||!Number.isSafeInteger(cap)||!Number.isSafeInteger(ground)||ground<0||cap<ground||![nowMs,rate,burst,holdMs,improvement].every(Number.isFinite)||nowMs<0||rate<0||!Number.isSafeInteger(burst)||burst<2||holdMs<0||improvement<0||previous&&(nowMs<previous.nowMs||!Number.isFinite(previous.tokens)||previous.tokens<0))throw Error("invalid world policy");
 const cmp=(a,b)=>a<b?-1:a>b?1:0,ids=new Set(),chunkIds=new Set(),admitted=[],omitted=[],states=[],old=previous?.items??{};
 const sorted=chunks.map(c=>{
  if(typeof c.id!=="string"||chunkIds.has(c.id)||!Array.isArray(c.anchors)||!Number.isFinite(c.distance)||c.distance<0)throw Error("invalid chunk");
  chunkIds.add(c.id);
  let coarse=0;for(const a of c.anchors){if(typeof a.id!=="string"||!/^[-\w]+:-?\d+:-?\d+:\d+$/.test(a.id)||ids.has(a.id)||!Array.isArray(a.cost)||a.cost.length!==3||!a.cost.every(v=>Number.isSafeInteger(v)&&v>0)||a.cost[0]<a.cost[1]||a.cost[1]<a.cost[2]||!a.worldTransform)throw Error("invalid anchor");ids.add(a.id);coarse+=a.cost[2]}
  return {...c,coarse};
 }).sort((a,b)=>a.distance-b.distance||cmp(a.id,b.id));
 let floor=ground;for(const c of sorted){if(floor+c.coarse>cap){omitted.push(c.id);continue}floor+=c.coarse;admitted.push(c.id);states.push(...c.anchors.map(a=>({a,chunk:c.id})))}
 states.sort((a,b)=>cmp(a.a.id,b.a.id));
 const active=new Set(states.map(q=>q.a.id)),removed=Object.keys(old).filter(k=>!active.has(k)).sort(cmp);
 const indexed=states.map((q,i)=>({...q.a,id:i})),prevLods={};
 let triangles=ground,spawned=0,forced=0,voluntary=0;
 for(let i=0;i<states.length;i++){const q=states[i],p=old[q.a.id];q.rank=i;q.f=screenFootprint(q.a,cal,camera);q.lod=p?.lod??2;q.last=p?.lastMs??nowMs;if(![0,1,2].includes(q.lod)||!Number.isFinite(q.last)||q.last>nowMs)throw Error("invalid prior item");if(p)prevLods[i]=p.lod;else spawned++;triangles+=q.a.cost[q.lod]}
 const proposal=planScreen(indexed,cal,camera,{cap,ground,previous:prevLods});
 let tokens=previous?Math.min(burst,previous.tokens+(nowMs-previous.nowMs)*rate/1000):burst;
 const move=(q,l,force)=>{if(q.lod===l)return;triangles+=q.a.cost[l]-q.a.cost[q.lod];q.lod=l;q.last=nowMs;if(force)forced++;else{tokens-=1;voluntary++}};
 for(const q of states)if((!q.f.visible||q.a.fixed)&&q.lod!==2)move(q,2,true);
 if(triangles>cap){const downs=states.filter(q=>q.lod<2).sort((a,b)=>(a.f.errors[2]-a.f.errors[a.lod])/Math.max(1,a.a.cost[a.lod]-a.a.cost[2])-(b.f.errors[2]-b.f.errors[b.lod])/Math.max(1,b.a.cost[b.lod]-b.a.cost[2])||cmp(a.a.id,b.a.id));for(const q of downs){if(triangles<=cap)break;move(q,2,true)}}
 const ready=q=>nowMs-q.last>=holdMs;
 const ups=states.filter(q=>ready(q)&&q.lod>proposal.lods[q.rank]).map(q=>({q,l:proposal.lods[q.rank]})).sort((a,b)=>(b.q.f.errors[b.q.lod]-b.q.f.errors[b.l])/Math.max(1,b.q.a.cost[b.l]-b.q.a.cost[b.q.lod])-(a.q.f.errors[a.q.lod]-a.q.f.errors[a.l])/Math.max(1,a.q.a.cost[a.l]-a.q.a.cost[a.q.lod])||cmp(a.q.a.id,b.q.a.id));
 for(const {q,l} of ups){if(tokens<1)break;if(!ready(q)||q.lod<=l)continue;
 const cost=q.a.cost[l]-q.a.cost[q.lod],gain=q.f.errors[q.lod]-q.f.errors[l];if(cost<=0||gain<=0)continue;
 let need=Math.max(0,triangles+cost-cap),freed=0,loss=0;const donors=[];
 if(need){const ds=states.filter(d=>d!==q&&ready(d)&&d.lod<proposal.lods[d.rank]).map(d=>{const l=proposal.lods[d.rank];return {d,l,freed:d.a.cost[d.lod]-d.a.cost[l],loss:d.f.errors[l]-d.f.errors[d.lod]}}).filter(d=>d.freed>0).sort((a,b)=>a.loss/a.freed-b.loss/b.freed||cmp(a.d.a.id,b.d.a.id));for(const d of ds){if(donors.length+2>Math.floor(tokens))break;donors.push(d);freed+=d.freed;loss+=d.loss;if(freed>=need)break}}
 if(freed<need||gain<=loss*(1+improvement))continue;for(const d of donors)move(d.d,d.l,false);move(q,l,false);
 }
 const items=Object.fromEntries(states.map(q=>[q.a.id,{lod:q.lod,lastMs:q.last,chunk:q.chunk}])),counts=[0,0,0];let proxy=0;for(const q of states){counts[q.lod]++;proxy+=q.f.errors[q.lod]}
 if(triangles>cap||tokens< -1e-9)throw Error("budget invariant");
 return {nowMs,tokens,items,admitted,omitted,removed,spawned,forced,voluntary,triangles,floor,counts,proxy};
}
