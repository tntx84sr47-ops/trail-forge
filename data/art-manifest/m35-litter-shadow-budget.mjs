// Isolated shadow-pass triangle budget, not rendering or actual GPU time.
export function planShadowOwners(plan,fade,anchors,{cap=1200,previous=null,maxOwners=32}={}){
 if(!Number.isSafeInteger(cap)||cap<0||!Number.isSafeInteger(maxOwners)||maxOwners<0||!plan?.items||!fade?.ghosts)throw Error("shadow budget inputs");
 const candidates=[];const cmp=(a,b)=>a<b?-1:a>b?1:0;
 for(const [id,item] of Object.entries(plan.items)){
  const a=anchors[id];if(!a||!a.cost?.every(v=>Number.isSafeInteger(v)&&v>0)||a.cost.length!==3||![0,1,2].includes(item.lod)||!Number.isFinite(a.shadowPriority)||a.shadowPriority<0)throw Error("shadow anchor");
  if(a.fixed||a.shadowPriority===0)continue;
  const ghost=fade.ghosts[id];const lod=ghost?ghost.from:item.lod;
  if(![0,1,2].includes(lod)||ghost&&ghost.to!==item.lod)throw Error("shadow ghost");
  candidates.push({id,lod,cost:a.cost[lod],priority:a.shadowPriority*(previous?.owners?.[id]?.lod===lod?1.15:1)});
 }
 candidates.sort((a,b)=>b.priority-a.priority||cmp(a.id,b.id));
 const owners={};let triangles=0;
 for(const c of candidates){if(Object.keys(owners).length>=maxOwners)break;if(triangles+c.cost>cap)continue;owners[c.id]={lod:c.lod,triangles:c.cost};triangles+=c.cost}
 const old=previous?.owners??{},ids=new Set([...Object.keys(old),...Object.keys(owners)]);let changes=0;for(const id of ids)if(old[id]?.lod!==owners[id]?.lod)changes++;
 return {owners,triangles,changes,omitted:candidates.length-Object.keys(owners).length};
}
