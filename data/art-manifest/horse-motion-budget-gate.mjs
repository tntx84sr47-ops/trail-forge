// M33-A offline audit gate, not runtime promotion or device acceptance.
export function evaluateMotionBudget(rows,{slopes,rates,schedules=[0,1],maxCalls=256,maxLegAttempts=1536}){
 if(!Array.isArray(rows)||!Array.isArray(slopes)||!slopes.length||!Array.isArray(rates)||!rates.length||!Array.isArray(schedules)||!schedules.length||!Number.isSafeInteger(maxCalls)||maxCalls<1||!Number.isSafeInteger(maxLegAttempts)||maxLegAttempts<1)throw Error('invalid gate config');
 const expected=new Set(schedules.flatMap(s=>slopes.map(v=>`${s}:${v}`))),seen=new Set(),failures=[];let comparisons=0,passed=0;
 for(const row of rows){
  const id=`${row.schedule}:${row.slope}`;
  if(!expected.has(id)||seen.has(id)){failures.push({id,reason:'unexpected or duplicate fixture'});continue;}seen.add(id);
  for(const rate of rates){
   comparisons++;const p=row.rates?.[rate],b=row.baseline?.[rate],reasons=[];
   if(!p||!b){failures.push({id,rate,reason:'missing rate'});continue;}
   for(const k of ['peak','energy','accel']){const x=p[k],y=b[k];if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>y+1e-10*Math.max(1,Math.abs(y)))reasons.push(k);}
   const n=rate==='jitter'?481:2*Number(rate)+1;
   if(p.n!==n||b.n!==n||p.rejected!==0||b.rejected!==0||!Number.isFinite(p.locked)||p.locked<0||p.locked>=1e-8)reasons.push('pose coverage/contact');
   for(const key of ['poseDelta','anchorDelta','lodDelta'])if(!Number.isFinite(row[key])||Math.abs(row[key])>=1e-8)reasons.push(key);
   for(const k of ['fixedGeo','renderGeo']){const g=p[k];if(!g||!Number.isSafeInteger(g.peakCalls)||g.peakCalls<0||g.peakCalls>maxCalls||!Number.isSafeInteger(g.peakLegs)||g.peakLegs<0||g.peakLegs>maxLegAttempts)reasons.push(k+' cap');}
   if(reasons.length)failures.push({id,rate,reasons});else passed++;
  }
 }
 for(const id of expected)if(!seen.has(id))failures.push({id,reason:'missing fixture'});
 return {pass:failures.length===0&&comparisons===expected.size*rates.length,comparisons,passed,failures};
}
