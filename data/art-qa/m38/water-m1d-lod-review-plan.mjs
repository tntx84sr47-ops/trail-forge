// Conservative review-only fallback for the exact M1d chunk system.
// Pin only chunks with sampled water clearance risk. No terrain/physics mutations.
export function waterLODReviewPlan(report,{chunksPerAxis=5,chunkCells=50,steps=[1,5,25]}={}){
 if(chunksPerAxis!==5||chunkCells!==50||steps.join(',')!=='1,5,25'||!Array.isArray(report?.riskChunks))throw Error('M1d plan contract');
 const seen=new Set(),chunks=[];
 for(const c of report.riskChunks){
  if(!Number.isInteger(c.cx)||!Number.isInteger(c.cz)||c.cx<0||c.cz<0||c.cx>=chunksPerAxis||c.cz>=chunksPerAxis||![c.step5,c.step25].every(v=>Number.isSafeInteger(v)&&v>=0)||!(c.step5+c.step25))throw Error('invalid risk chunk');
  const id=c.cx+','+c.cz;if(seen.has(id))throw Error('duplicate risk chunk');seen.add(id);
  chunks.push({cx:c.cx,cz:c.cz,requiredStep:1,risk:{medium:c.step5,far:c.step25}});
 }
 const all=chunksPerAxis**2,per=steps.map(s=>2*(chunkCells/s)**2),n=chunks.length;
 return {chunks,counts:{all,pinned:n,unpinned:all-n},triangleScenarios:steps.map((step,i)=>({step,baseline:all*per[i],pinned:n*per[0]+(all-n)*per[i],extra:n*(per[0]-per[i])})),scope:'Conservative diagnostic only. Not a live LOD selection or recommended production budget; seam transitions and unsampled intersections remain unverified.'};
}
