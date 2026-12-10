// Experimental incoming-only dither lifecycle; no extra mesh triangles.
// These active IDs need per-instance shader overrides and cannot use ordinary shared material batches.
export function planAppearance(admission,fade,anchors,{previous=null,nowMs,durationMs=160,maxActive=48}={}){
 if(!admission?.items||!Array.isArray(admission.added)||!fade?.ghosts||!Number.isFinite(nowMs)||nowMs<0||!Number.isFinite(durationMs)||durationMs<=0||!Number.isSafeInteger(maxActive)||maxActive<0||previous&&nowMs<previous.nowMs)throw Error("appearance inputs");
 const entries={},samples={},cmp=(a,b)=>a<b?-1:a>b?1:0;let completed=0,cancelled=0,started=0,hard=0,triangles=0;
 // A simultaneous LOD transition takes precedence. Removal never delays the cap.
 for(const id of Object.keys(previous?.entries??{}).sort(cmp)){
 const e=previous.entries[id];
 if(!Object.hasOwn(admission.items,id)||Object.hasOwn(fade.ghosts,id)||Object.keys(entries).length>=maxActive){cancelled++;continue}
 if(nowMs>=e.endMs){completed++;continue}
 entries[id]=e;
 }
 // Preserve the admission queue's view-priority order.
 for(const id of admission.added){
 if(!Object.hasOwn(admission.items,id)||Object.hasOwn(entries,id)||Object.hasOwn(fade.ghosts,id))throw Error("new resident invariant");
 if(Object.keys(entries).length>=maxActive){hard++;continue}
 entries[id]={startMs:nowMs,endMs:nowMs+durationMs};started++;
 }
 for(const [id,e] of Object.entries(entries)){
 const a=anchors[id],lod=admission.items[id].lod;if(!a||!Number.isSafeInteger(a.cost?.[lod]))throw Error("appearance anchor");
 samples[id]=Math.max(0,Math.min(1,(nowMs-e.startMs)/(e.endMs-e.startMs)));
 triangles+=a.cost[lod];
 }
 return {nowMs,entries,samples,started,hard,completed,cancelled,triangles,extraTriangles:0};
}
