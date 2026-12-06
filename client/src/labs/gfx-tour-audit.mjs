/** Pure measurement reducer for an identical 24m camera walk in A/B rendering. */
export function gfxTourSummary(key, samples) {
 const points=Array.isArray(samples)?samples.filter(s=>Number.isFinite(s.ms)&&s.ms>0&&Number.isFinite(s.progress)&&s.progress>=0&&s.progress<=1):[];
 if(!points.length)return null;
 const p95Of=a=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.ceil(s.length*.95)-1)];};
 const bins=Array.from({length:4},(_,i)=>{
  const arr=points.filter(p=>Math.min(3,Math.floor(p.progress*4))===i);
  return {quarter:i+1,frames:arr.length,p95Ms:p95Of(arr.map(p=>p.ms)),maxCalls:arr.length?Math.max(...arr.map(p=>p.calls??0)):null};
 });
 return {key,frames:points.length,p95Ms:p95Of(points.map(p=>p.ms)),maxFrameMs:Math.max(...points.map(p=>p.ms)),hitches250:points.filter(p=>p.ms>250).length,complete:bins.every(b=>b.frames>=2),maxCalls:Math.max(...points.map(p=>p.calls??0)),maxTriangles:Math.max(...points.map(p=>p.triangles??0)),bins};
}
export function gfxTourCompare(before,after) {
 if(!before||!after||before.key!==after.key||!before.complete||!after.complete)return null;
 return {key:before.key,beforeFrames:before.frames,afterFrames:after.frames,p95DeltaMs:after.p95Ms-before.p95Ms,callsDelta:after.maxCalls-before.maxCalls,trianglesDelta:after.maxTriangles-before.maxTriangles};
}
