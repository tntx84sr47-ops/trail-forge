// Packed stable slot allocator for future MultiMesh update path. No GPU calls.
export function updateBatchSlots(desired,previous=null,{maxCapacity=1024}={}){
 if(!Array.isArray(desired)||!Number.isSafeInteger(maxCapacity)||maxCapacity<1)throw Error("invalid batch input");
 const sorted=[...desired].sort(),want=new Set(sorted);if(want.size!==desired.length||sorted.some(x=>typeof x!=="string"||!x))throw Error("duplicate or invalid IDs");
 if(sorted.length>maxCapacity)throw Error("capacity exceeded");
 const old=previous?.slots??[];if(!Array.isArray(old)||new Set(old).size!==old.length||old.some(x=>typeof x!=="string"||!x))throw Error("invalid prior slots");
 let capacity=previous?.capacity??0;if(!Number.isSafeInteger(capacity)||capacity<old.length||capacity>maxCapacity)throw Error("prior capacity");
 const slots=[...old],index=new Map(slots.map((id,i)=>[id,i])),removed=[],added=[],moved=[];
 // Swap-delete preserves a packed visible prefix; existing IDs move only to fill holes.
 for(let i=slots.length-1;i>=0;i--)if(!want.has(slots[i])){
 const id=slots[i],last=slots.length-1;removed.push(id);
 if(i!==last){const other=slots[last];slots[i]=other;index.set(other,i);moved.push({id:other,from:last,to:i})}
 slots.pop();index.delete(id);
 }
 for(const id of sorted)if(!index.has(id)){index.set(id,slots.length);slots.push(id);added.push(id)}
 const oldCapacity=capacity;
 if(slots.length>capacity){capacity=Math.min(maxCapacity,Math.max(8,capacity*2));while(capacity<slots.length)capacity=Math.min(maxCapacity,capacity*2)}
 // On empty groups return zero allocation. Otherwise no shrinking during replay.
 if(!slots.length)capacity=0;
 const dirty=slots.flatMap((id,i)=>old[i]===id?[]:[i]);
 const reallocated=capacity!==oldCapacity;
 return {slots,capacity,visible:slots.length,dirty,reallocated,removed,added,moved};
}
