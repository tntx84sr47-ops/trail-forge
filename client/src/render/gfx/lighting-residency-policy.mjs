/** M3.7 lighting-owned residency accounting, not GPU allocator or global memory governor.
 * Trusted WORLD snapshots only; physical allocations including retiring/in-flight bytes
 * count until host confirms actual reclamation. All byte counts conservative host estimates.
 */
const id=x=>typeof x==='string'&&x.length>0&&x.length<=4096;
const bytes=x=>Number.isSafeInteger(x)&&x>=0;
const sum=xs=>xs.reduce((a,b)=>a+b,0);
export function inspectResidency(s){
 if(!s||!id(s.epoch)||!bytes(s.limitBytes)||s.limitBytes===0||!bytes(s.reserveBytes)||s.reserveBytes>s.limitBytes||!Number.isInteger(s.maxVariants)||s.maxVariants<1||s.maxVariants>16||!Array.isArray(s.allocations)||!Array.isArray(s.variants))return {valid:false,reason:'invalid-snapshot'};
 const allocations=new Map(),variants=new Map();
 for(const a of s.allocations){
  if(!a||!id(a.id)||!bytes(a.bytes)||a.bytes===0||allocations.has(a.id)||!['resident','retiring','in-flight'].includes(a.state))return {valid:false,reason:'invalid-allocation'};
  allocations.set(a.id,a);
 }
 for(const v of s.variants){
  if(!v||!id(v.key)||variants.has(v.key)||!Array.isArray(v.allocations)||new Set(v.allocations).size!==v.allocations.length||v.allocations.some(k=>!allocations.has(k))||!Number.isFinite(v.lastUse)||v.lastUse<0||typeof v.pinned!=='boolean'||typeof v.inUse!=='boolean')return {valid:false,reason:'invalid-variant'};
  if(v.allocations.some(k=>allocations.get(k).state!=='resident'))return {valid:false,reason:'variant-not-resident'};
  variants.set(v.key,v);
 }
 const usedBytes=sum([...allocations.values()].map(a=>a.bytes));
 if(!Number.isSafeInteger(usedBytes))return {valid:false,reason:'byte-overflow'};
 const availableBytes=Math.max(0,s.limitBytes-s.reserveBytes-usedBytes);
 return {valid:true,usedBytes,availableBytes,overBudget:usedBytes>s.limitBytes-s.reserveBytes,variantCount:variants.size,allocations,variants};
}
/** Prepare request is an upper bound for all *additional* owned bytes, including temporary
 * allocations. Shared bytes already in the snapshot are counted once. No guessed device limit.
 * 'release-first' is not admission: wait for actual host release and a new snapshot.
 */
export function planResidency(s,request){
 const a=inspectResidency(s);
 const result=(action,reason,extra={})=>({action,reason,...extra});
 if(!a.valid)return result('restore','invalid-snapshot');
 if(s.pressure==='critical'||s.deviceLost===true)return result('restore','critical-pressure');
 if(!['normal','warning'].includes(s.pressure)||s.deviceLost!==false)return result('restore','unknown-pressure');
 if(!request||request.epoch!==s.epoch||!id(request.key)||!bytes(request.additionalBytes))return result('deny','invalid-request');
 const existing=a.variants.has(request.key);
 if(existing&&request.additionalBytes!==0)return result('deny','existing-variant-request-must-be-zero');
 const fits=()=>!a.overBudget&&request.additionalBytes<=a.availableBytes&&a.variantCount+(existing?0:1)<=s.maxVariants;
 if(s.pressure==='normal'&&fits())return result(existing?'reuse':'prepare','within-host-budget',{usedBytes:a.usedBytes,availableBytes:a.availableBytes});
 // Under warning, cancel new work, but still propose reclaimable optional resources.
 const victims=[],remaining=new Set(a.variants.keys());
 const candidates=[...a.variants.values()].filter(v=>!v.pinned&&!v.inUse&&v.key!==request.key).sort((x,y)=>x.lastUse-y.lastUse||x.key.localeCompare(y.key));
 let reclaimableBytes=0;
 for(const v of candidates){
  victims.push(v.key);remaining.delete(v.key);
  const refs=new Set([...remaining].flatMap(k=>a.variants.get(k).allocations));
  // Only explicitly referenced, resident allocations may be reclaimed. Orphans/in-flight/retiring
  // remain accounted; actual allocator and ownership must verify no external references.
  const released=new Set(victims.flatMap(k=>a.variants.get(k).allocations));
  reclaimableBytes=sum([...released].filter(k=>!refs.has(k)).map(k=>a.allocations.get(k).bytes));
  if(s.pressure==='normal'&&a.usedBytes-reclaimableBytes<=s.limitBytes-s.reserveBytes-request.additionalBytes&&remaining.size+(existing?0:1)<=s.maxVariants)break;
 }
 if(s.pressure==='normal'&&(a.usedBytes-reclaimableBytes>s.limitBytes-s.reserveBytes-request.additionalBytes||remaining.size+(existing?0:1)>s.maxVariants))return result('deny','no-feasible-eviction',{usedBytes:a.usedBytes});
 if(victims.length)return result('release-first',s.pressure==='warning'?'memory-warning':'budget-or-count',{victims,reclaimableBytes,usedBytes:a.usedBytes});
 return result('deny',s.pressure==='warning'?'memory-warning':'no-safe-eviction',{usedBytes:a.usedBytes});
}
