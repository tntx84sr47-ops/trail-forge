// G3D2 experiment: bounded structural admission downstream of existing scheduler.
// Immediate removals preserve budget; not yet wired to fade/shadow or runtime.
export function incrementalAdmission(plan,anchors,{previous=null,nowMs,rate=480,burst=16,priority=null,maxPriorityWaitMs=250}={}){
 if(priority!==null&&typeof priority!=="function"||!Number.isFinite(maxPriorityWaitMs)||maxPriorityWaitMs<0||!plan?.items||!Number.isFinite(nowMs)||nowMs<0||!Number.isFinite(rate)||rate<0||!Number.isSafeInteger(burst)||burst<1||previous&&(nowMs<previous.nowMs||!Number.isFinite(previous.tokens)||previous.tokens<0))throw Error("admission parameters");
 const cmp=(a,b)=>a<b?-1:a>b?1:0,old=previous?.items??{},oldPending=previous?.pending??{},items={},pending={},added=[],removed=[];
 let tokens=previous?Math.min(burst,previous.tokens+(nowMs-previous.nowMs)*rate/1000):burst;
 for(const id of Object.keys(plan.items).sort(cmp)){
  const v=plan.items[id],a=anchors[id];if(!a||![0,1,2].includes(v.lod)||!Number.isSafeInteger(a.cost?.[v.lod])||a.cost[v.lod]<=0||typeof v.chunk!=="string")throw Error("bad anchor");
  if(Object.hasOwn(old,id))items[id]=v;else pending[id]=oldPending[id]??nowMs;
 }
 for(const id of Object.keys(old).sort(cmp))if(!Object.hasOwn(plan.items,id))removed.push(id);
 // Oldest pending first, then lexical stable ID. No admission of stale requests.
 const rank={};
 if(priority)for(const id of Object.keys(pending)){const p=priority(id,anchors[id],plan.items[id]);if(!Number.isFinite(p)||p<0)throw Error("invalid admission priority");rank[id]=p}
 const queue=Object.keys(pending).sort((a,b)=>{
 if(!priority)return pending[a]-pending[b]||cmp(a,b);
 const overdueA=nowMs-pending[a]>=maxPriorityWaitMs,overdueB=nowMs-pending[b]>=maxPriorityWaitMs;
 if(overdueA!==overdueB)return overdueA?-1:1;
 return overdueA?pending[a]-pending[b]||cmp(a,b):rank[b]-rank[a]||pending[a]-pending[b]||cmp(a,b);
 });
 let maxAdmittedWaitMs=0;
 for(const id of queue){if(tokens<1-1e-9)break;items[id]=plan.items[id];maxAdmittedWaitMs=Math.max(maxAdmittedWaitMs,nowMs-pending[id]);delete pending[id];tokens=Math.max(0,tokens-1);added.push(id)}
 const triangles=Object.entries(items).reduce((s,[id,v])=>s+anchors[id].cost[v.lod],0);
 if(triangles>plan.triangles)throw Error("subset triangle invariant");
 const ordered=o=>Object.fromEntries(Object.keys(o).sort(cmp).map(k=>[k,o[k]]));
 return {nowMs,tokens,items:ordered(items),pending:ordered(pending),added,removed,triangles,maxAdmittedWaitMs};
}
