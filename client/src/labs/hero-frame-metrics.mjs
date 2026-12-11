// Report actual rAF intervals; do not discard long visible frames.
export function frameMetrics(samples,refreshBudget=1000/60){
 const values=Array.from(samples).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
 const n=values.length,q=p=>n?values[Math.max(0,Math.ceil(n*p)-1)]:null;
 return {samples:n,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),overBudget:n?values.filter(x=>x>refreshBudget*1.25).length/n:null,longFrames:values.filter(x=>x>=250).length};
}
