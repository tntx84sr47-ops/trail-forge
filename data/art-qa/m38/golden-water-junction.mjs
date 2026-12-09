// Offline pairwise water-surface overlap diagnostic; never changes authoritative geometry.
export function junctionAudit(result,{cell=2,near=.02,epsilon=1e-9}={}){
 if(!(cell>0&&near>=0&&epsilon>0))throw Error("invalid junction thresholds");
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const clip=(poly,f)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b);if(fa>=0)out.push(a);if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);out.push(a.map((v,k)=>v+(b[k]-v)*t));}}return out;};
 const area=p=>{let a=0;for(let i=1;i+1<p.length;i++)a+=cross(p[0],p[i],p[i+1]);return Math.abs(a)/2;};
 function triangles(m,kind){if(m.p.length%9)throw Error("expected unindexed triangles");const out=[];for(let i=0;i<m.p.length;i+=9){const v=[0,3,6].map(k=>[m.p[i+k],m.p[i+k+2],m.p[i+k+1]]);if(!v.flat().every(Number.isFinite)||Math.abs(cross(...v))<=epsilon)throw Error("invalid triangle");if(cross(...v)<0)[v[1],v[2]]=[v[2],v[1]];out.push({v,kind});}return out;}
 function height(t,p){const [a,b,c]=t.v,d=cross(a,b,c);return a[2]+cross(a,p,c)/d*(b[2]-a[2])+cross(a,b,p)/d*(c[2]-a[2]);}
 const keys=t=>{const v=t.v,x=v.map(p=>p[0]),z=v.map(p=>p[1]),out=[];for(let j=Math.floor(Math.min(...z)/cell);j<=Math.floor(Math.max(...z)/cell);j++)for(let i=Math.floor(Math.min(...x)/cell);i<=Math.floor(Math.max(...x)/cell);i++)out.push(i+","+j);return out;};
 const stats=()=>({candidatePairs:0,overlapPairs:0,pairwiseAreaM2:0,nearCoplanarPairwiseAreaM2:0,maxAbsHeightGapM:0,bounds:null});
 const output={lakeRiver:stats(),riverRiver:stats(),lakeLake:stats()},grid=new Map();
 const all=[...triangles(result.lake,"lake"),...triangles(result.rivers,"river")];
 for(const a of all){const ks=keys(a),seen=new Set();for(const k of ks)for(const b of grid.get(k)||[])seen.add(b);
 for(const b of seen){const s=output[a.kind===b.kind?(a.kind==="lake"?"lakeLake":"riverRiver"):"lakeRiver"];s.candidatePairs++;
 let p=a.v.map(v=>v.slice(0,2));for(let i=0;i<3&&p.length>=3;i++)p=clip(p,v=>cross(b.v[i],b.v[(i+1)%3],v));
 const ar=area(p);if(ar<=epsilon)continue;s.overlapPairs++;s.pairwiseAreaM2+=ar;
 const delta=v=>height(a,v)-height(b,v);s.maxAbsHeightGapM=Math.max(s.maxAbsHeightGapM,...p.map(v=>Math.abs(delta(v))));
 s.nearCoplanarPairwiseAreaM2+=area(clip(clip(p,v=>near-delta(v)),v=>near+delta(v)));
 for(const v of p){s.bounds??=[v[0],v[1],v[0],v[1]];s.bounds=[Math.min(s.bounds[0],v[0]),Math.min(s.bounds[1],v[1]),Math.max(s.bounds[2],v[0]),Math.max(s.bounds[3],v[1])];}
 }
 for(const k of ks){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(a);}
 }
 return {cellM:cell,nearCoplanarM:near,areaEpsilonM2:epsilon,triangles:all.length,...output};
}
