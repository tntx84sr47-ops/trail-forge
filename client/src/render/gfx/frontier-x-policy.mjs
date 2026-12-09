/** Frontier X policy only: native WORLD owns capability probes, telemetry, renderer and rollback. */
const number=x=>typeof x==='number'&&Number.isFinite(x);
const validFraction=x=>number(x)&&x>=0&&x<=1;
export function newFrontierSession(){return {step:0,badWindows:0,goodSeconds:0,lastPromotionAt:null,lastWindowEnd:null,lastMode:null,locked:false};}
export function frontierAdmission(spec,ctx){
 if(ctx?.optIn!==true)return 'not-opted-in';
 if(!['interactive','cinematic'].includes(ctx.mode))return 'invalid-mode';
 if(!spec.allowedPlatforms.includes(ctx.platform)||ctx.backend!==spec.requiredBackend)return 'backend';
 if(ctx.wd4Accepted!==true||ctx.m38Accepted!==true||ctx.rollbackReady!==true)return 'acceptance';
 if(!number(ctx.maxShadowTextureSize)||ctx.maxShadowTextureSize<spec.admission.minimumShadowTextureSize)return 'texture-limit';
 if(!Array.isArray(ctx.verifiedFeatures)||!ctx.verifiedFeatures.includes('shadow4096'))return 'feature-probe';
 if(ctx.thermal!=='nominal'||ctx.memoryPressure!=='normal')return 'headroom';
 if(!number(ctx.freeWorkingSetMiB)||ctx.freeWorkingSetMiB<spec.admission.minimumFreeWorkingSetMiB)return 'memory';
 return null;
}
function windowValid(w){
 return w&&number(w.start)&&number(w.end)&&w.end>w.start&&number(w.p95Ms)&&w.p95Ms>0&&number(w.p99Ms)&&w.p99Ms>=w.p95Ms&&validFraction(w.over33Fraction)&&validFraction(w.over50Fraction)&&w.over50Fraction<=w.over33Fraction&&number(w.fps)&&w.fps>0&&w.complete===true;
}
const hasFeatures=(step,ctx)=>step.required.every(x=>ctx.verifiedFeatures.includes(x));
/** Only accepts complete, non-overlapping monotonic windows from the existing WD recorder.
 * Time is supplied by caller; no background work, no device inference, no graphics mutation.
 * On critical state, caller must also keep its previously validated safe baseline (not assume Ultra is safe).
 */
export function advanceFrontier(spec,previous,ctx,w){
 let s={...previous};const result=(reason,action='hold')=>({state:s,reason,action,profile:spec.steps[s.step].id});
 const fallback=reason=>{s={...s,step:0,badWindows:0,goodSeconds:0,locked:true};return result(reason,'restore-validated-baseline');};
 if(ctx?.thermal==='critical'||ctx?.thermal==='serious'||ctx?.memoryPressure==='critical'||ctx?.deviceLost===true||ctx?.renderFailure===true)return fallback('critical-safety');
 if(ctx?.optIn===false){s=newFrontierSession();return result('not-opted-in','restore-validated-baseline');}
 if(ctx?.optIn!==true){if(s.step>0||s.locked)return fallback('invalid-opt-in');s.goodSeconds=0;return result('invalid-opt-in');}
 if(s.locked)return result('manual-rearm-required','restore-validated-baseline');
 const denied=frontierAdmission(spec,ctx);
 if(denied){if(s.step>0)return fallback(denied);s.goodSeconds=0;return result(denied);}
 if(!hasFeatures(spec.steps[s.step],ctx))return fallback('feature-lost');
 if(spec.steps[s.step].id==='x-cinema'&&ctx.mode!=='cinematic')return fallback('cinematic-opt-in-ended');
 if(!windowValid(w)||!number(ctx.nowSeconds)||ctx.nowSeconds<w.end||ctx.nowSeconds-w.end>spec.admission.minimumWindowSeconds||w.end-w.start<spec.admission.minimumWindowSeconds){
   if(s.step>0)return fallback('telemetry-missing');
   s.goodSeconds=0;return result('telemetry-missing');
 }
 if(s.lastWindowEnd!==null&&w.start<s.lastWindowEnd)return result('duplicate-window');
 // Never combine headroom measured under different frame targets.
 if(s.lastMode!==ctx.mode){s.goodSeconds=0;}
 // Recorder timestamps must be contiguous, allowing only floating-point rounding.
 if(s.lastWindowEnd!==null&&w.start>s.lastWindowEnd+1e-6){s.goodSeconds=0;}
 s.lastMode=ctx.mode;s.lastWindowEnd=w.end;
 const t=ctx.mode==='cinematic'?spec.targets.cinematic:spec.targets.interactive;
 const bad=w.p95Ms>t.p95Ms||w.p99Ms>t.p99Ms||w.fps<t.fps*.90||(ctx.mode==='cinematic'?w.over50Fraction>t.over50Fraction:w.over33Fraction>t.over33Fraction);
 if(bad){s.goodSeconds=0;s.badWindows++;
   if(s.step>0&&s.badWindows>=spec.guard.windowsToDemote)return fallback('sustained-frame-overload');
   return result('frame-budget-exceeded');
 }
 s.badWindows=0;
 // Promotion requires measured margin, not just meeting frame target. Cinematic is explicit.
 const tailMargin=ctx.mode==='cinematic'?w.over50Fraction<=t.over50Fraction*.5:w.over33Fraction<=t.over33Fraction*.5;
 const margin=w.p95Ms<=t.p95Ms*.75&&w.p99Ms<=t.p99Ms*.85&&w.fps>=t.fps*.97&&tailMargin;
 s.goodSeconds=margin?s.goodSeconds+w.end-w.start:0;
 const next=spec.steps[s.step+1];
 if(!next)return result('top-tier');
 if(next.id==='x-cinema'&&ctx.mode!=='cinematic')return result('cinematic-opt-in-required');
 if(!hasFeatures(next,ctx))return result('next-feature-unverified');
 if(s.goodSeconds<spec.admission.minimumStableSeconds||(s.lastPromotionAt!==null&&w.end-s.lastPromotionAt<spec.guard.secondsBetweenPromotions))return result('collecting-headroom');
 s.step++;s.goodSeconds=0;s.lastPromotionAt=w.end;return result('verified-headroom','promote');
}
