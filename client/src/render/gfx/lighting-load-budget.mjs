/** Lighting-only consumer of the existing WORLD quality authority.
 * No FPS measurements, global tier changes, renderer writes or independent recovery timer.
 * Host publishes a short-lived budget in monotonic seconds for the current view.
 */
export const lightingLevels=Object.freeze(['minimum','reduced','trim','full']);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export function validateLightingBudget(b,now){
 if(!b||b.schema!==1||b.authority!=='world-quality'||!lightingLevels.includes(b.level))return 'invalid-budget';
 if(!finite(now)||!finite(b.issuedAt)||!finite(b.expiresAt)||b.issuedAt<0||b.expiresAt<=b.issuedAt||b.expiresAt-b.issuedAt>10||now<b.issuedAt||now>=b.expiresAt)return 'stale-budget';
 if(!['nominal','fair','serious','critical'].includes(b.thermal)||!['normal','warning','critical'].includes(b.memory))return 'unknown-pressure';
 if(b.deviceLost===true||b.renderFailure===true||b.thermal==='critical'||b.memory==='critical')return 'critical-restore';
 if(b.deviceLost!==false||b.renderFailure!==false)return 'unknown-render-state';
 return null;
}
export function effectiveLightingLevel(b){
 let i=lightingLevels.indexOf(b.level);
 if(b.thermal==='fair'||b.memory==='warning')i=Math.min(i,1);
 if(b.thermal==='serious'||b.batterySaver===true)i=0;
 return lightingLevels[Math.max(0,i)];
}
const zeroVolume=()=>({steps:0,maxDistance:0,scale:0});
/** Only lower M3.7-owned resource ceilings. Existing effects remain owned elsewhere.
 * Re-resolve stable (no Frontier X) before calling when level != full.
 */
export function constrainLightingPlan(plan,level,capabilities={}){
 if(!plan.active||level==='full')return plan;
 if(!lightingLevels.includes(level)||plan.profile.startsWith('x-'))throw Error('Resolve stable plan before lighting constraints');
 const q={...plan.quality},e={...plan.effects};let volume={...plan.volume};
 // Drop expensive optional effects first; preserve key, ambient, exposure and basic atmosphere.
 if(e.fog==='single-volume'){e.fog='analytic';volume=zeroVolume();q.volumetric=false;}
 if(e.reflection==='local-with-environment-fallback')e.reflection='environment';
 if(e.bloom==='m37'){e.bloom='off';q.bloom=false;} // explicit owned disable, not release to old writer
 if(e.fixtures==='m37')q.localShadowLights=0;
 if(level==='reduced'||level==='minimum'){
  if(e.fixtures==='m37')q.localLights=Math.min(q.localLights,2);
  if(e.shadow==='m37'){q.shadowMap=capabilities.shadow1024===true&&capabilities.paths?.shadow1024===true?Math.min(q.shadowMap,1024):0;q.shadowSpanM=q.shadowMap?Math.min(q.shadowSpanM,48):0;}
  if(e.contact==='m37')e.contact='off';
 }
 if(level==='minimum'){
  if(e.fixtures==='m37')q.localLights=0;
  if(e.shadow==='m37'){q.shadowMap=0;q.shadowSpanM=0;}
  if(e.foliage==='m37')e.foliage='off';
 }
 if(e.fixtures==='m37')q.localShadowLights=Math.min(q.localLights,q.localShadowLights);
 return {...plan,quality:q,effects:e,volume,lightingBudget:level};
}
