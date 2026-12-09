// Offline nonadjacent contact coverage; broadphase candidates only, not a continuous-time certificate.
export function scanContactCoverage(head,weights,classify,transverse,{cell=.008,eps=1e-8}={}){
 if(weights.length!==head.d.length||weights.some(w=>!Number.isFinite(w)||w<0||w>1)||!Number.isFinite(cell)||cell<.002||cell>.02)throw Error('invalid coverage parameters');
 const keyMap=new Map(),ids=Array.from({length:head.p.length/3},(_,i)=>{const k=head.p.slice(i*3,i*3+3).join(',');if(!keyMap.has(k))keyMap.set(k,keyMap.size);return keyMap.get(k);});
 const p=Array.from({length:ids.length},(_,i)=>head.p.slice(3*i,3*i+3).map((x,j)=>head.d.reduce((s,d,k)=>s+d[3*i+j]*weights[k],x)));
 const boxes=[],grid=new Map(),seen=new Set(),counts={transverse:0,nontransverse:0,coplanarArea:0,coplanarBoundary:0,degeneratePairs:0},witnesses={},pairs=new Map();let tested=0;
 for(let f=0;f<head.ix.length/3;f++){
  const indices=head.ix.slice(3*f,3*f+3),ii=indices.map(i=>ids[i]),t=indices.map(i=>p[i]),b=[0,1,2].map(j=>[Math.min(...t.map(v=>v[j])),Math.max(...t.map(v=>v[j]))]);boxes.push({ii,t,b});
  const lo=b.map(q=>Math.floor((q[0]-eps)/cell)),hi=b.map(q=>Math.floor((q[1]+eps)/cell));
  for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
   const k=x+','+y+','+z,old=grid.get(k)||[];
   for(const g of old){const id=g+':'+f;if(seen.has(id))continue;seen.add(id);const a=boxes[g];if(ii.some(i=>a.ii.includes(i))||!a.b.every((q,j)=>q[0]<=b[j][1]+eps&&q[1]>=b[j][0]-eps))continue;
    tested++;const c=classify(a.t,t,eps);if(c==='none')continue;
    const label=c==='degenerate'?'degeneratePairs':c==='coplanar-area'?'coplanarArea':c==='coplanar-boundary'?'coplanarBoundary':transverse(a.t,t)?'transverse':'nontransverse';
    counts[label]++;pairs.set(id,label);if(!witnesses[label])witnesses[label]=[];if(witnesses[label].length<5)witnesses[label].push(id);
   }old.push(f);grid.set(k,old);
  }
 }
 return {counts,tested,witnesses,pairs};
}
