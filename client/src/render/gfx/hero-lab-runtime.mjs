/** Frozen comparison scheduling and explicit lab-only pixel budget. */
export function labPixelRatio(deviceRatio,profile){
 const d=Number.isFinite(deviceRatio)?Math.max(1,deviceRatio):1;
 const cap=profile==='native'?3:profile==='balanced'?2:1;
 return Math.min(d,cap);
}
export function frozenFrameKey({width,height,ratio,angle,kind,atlas,view,lighting,assetRevision=0}){
 return JSON.stringify([width,height,ratio,angle,kind,atlas,view,lighting,assetRevision]);
}
export function shouldRender(proof,key,lastKey){return !proof||key!==lastKey;}
export function summarizeFrameTimes(samples){
 const xs=samples.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
 if(!xs.length)return null;
 const percentile=q=>xs[Math.min(xs.length-1,Math.ceil(xs.length*q)-1)];
 return {count:xs.length,median:percentile(.5),p95:percentile(.95),fps:1000/(xs.reduce((s,x)=>s+x,0)/xs.length)};
}
