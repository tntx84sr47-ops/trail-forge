/** M3.7 resource preparation contract, not a compiler or cache implementation.
 * WORLD supplies current renderer epoch, actual variant fingerprint and receipts.
 * Never prepare resources from frame coordinator, and never treat preload as completion.
 */
import {planResidency} from './lighting-residency-policy.mjs';
const token=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const scopeFields=['epoch','backend','pipelineRevision','assetRevision','targetSignature'];
const scopeKey=s=>s&&scopeFields.every(k=>token(s[k]))?JSON.stringify(scopeFields.map(k=>s[k])):null;
export function lightingResourceKey(plan,scope){
 if(!plan?.active||!token(plan.profile)||!scopeKey(scope))return null;
 const q=plan.quality,e=plan.effects,v=plan.volume;
 if(!q||!e||!v)return null;
 const flags=Object.keys(e).sort().map(k=>[k,e[k]]);
 const resources=[q.shadowMap,q.shadowSpanM,q.localLights,q.localShadowLights,q.volumetric,q.bloom,v.steps,v.maxDistance,v.scale,plan.renderScale];
 if(resources.some(x=>typeof x!=='boolean'&&(!finite(x)||x<0)))return null;
 return JSON.stringify([1,scope.epoch,scope.backend,scope.pipelineRevision,scope.assetRevision,scope.targetSignature,plan.profile,flags,resources]);
}
export function resourceAdmission(plan,scope,receipts){
 const key=lightingResourceKey(plan,scope);
 if(!key)return {ready:false,key:null,reason:'invalid-resource-scope'};
 const matches=Array.isArray(receipts)?receipts.filter(r=>r?.key===key):[];
 if(matches.length>1)return {ready:false,key,reason:'ambiguous-receipt'};
 const receipt=matches[0];
 if(!receipt)return {ready:false,key,reason:'unprepared-variant'};
 if(receipt.drawVerified!==true||receipt.completionVerified!==true||receipt.resident!==true)return {ready:false,key,reason:'incomplete-or-evicted'};
 return {ready:true,key,reason:'prepared'};
}
/** Ordered host requests: first include safe baseline/cap path(s), then normal optional variants.
 * At most 16 unique stable or explicitly opted-in experimental plans; no Cartesian explosion.
 */
export function buildWarmupQueue(plans,scope,receipts,{allowFrontier=false}={}){
 const queue=[],seen=new Set();
 for(const plan of Array.isArray(plans)?plans:[]){
  if(!plan?.active||(!allowFrontier&&plan.profile.startsWith('x-')))continue;
  const a=resourceAdmission(plan,scope,receipts);
  if(!a.key||seen.has(a.key))continue;
  seen.add(a.key);
  if(!a.ready)queue.push({key:a.key,scope:scopeKey(scope),profile:plan.profile,reason:a.reason});
  if(queue.length>=16)break;
 }
 return queue;
}
/** Request one preparation job only in a host-authorized, noninteractive window.
 * Host owns queue execution, actual memory cap, GPU completion, teardown and cancellation.
 */
export function nextWarmup(queue,window){
 if(!Array.isArray(queue)||!queue.length||!window||window.authority!=='world-quality'||window.safeWindow!==true||window.gameplay!==false||window.thermal!=='nominal'||window.memory!=='normal'||window.inFlight!==false||window.deviceLost!==false||window.renderFailure!==false||window.batterySaver!==false)return null;
 if(!finite(window.now)||!finite(window.expiresAt)||window.expiresAt<=window.now||window.expiresAt-window.now>10)return null;
 const scope=scopeKey(window.scope);
 if(!scope||queue[0]?.scope!==scope)return null;
 const job=queue[0];
 // Host must supply actual snapshot + conservative upper bound before requesting native preparation.
 // Optional only for existing offline labs. This function never releases or allocates.
 if(window.requireResidency===true||window.residency!=null){
  if(!finite(window.residency?.capturedAt)||window.residency.capturedAt>window.now||window.now-window.residency.capturedAt>1)return null;
  if(window.residency?.epoch!==window.scope.epoch||window.memory!==window.residency.pressure||window.deviceLost!==window.residency.deviceLost||window.request?.key!==job.key)return null;
  const d=planResidency(window.residency,window.request);
  if(d.action!=='prepare')return null;
 }
 return job;
}
