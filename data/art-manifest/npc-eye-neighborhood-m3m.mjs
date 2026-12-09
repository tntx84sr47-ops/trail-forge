// M3m offline constrained local search. No runtime or physical blink claim.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],add=(a,b)=>a.map((x,i)=>x+b[i]);
const box=p=>[0,1,2].map(j=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))]);
const overlaps=(a,b)=>a.every((v,j)=>v[0]<=b[j][1]+1e-9&&v[1]>=b[j][0]-1e-9);
const poses=Array.from({length:21},(_,i)=>[i/20,i/20,0]);for(const w of [0,.25,.5,.75,1])for(const u of [0,.5,1])poses.push([w,1-w,u]);
export function optimizeEyeMorph(original,repaired,eyes,transverse,{passes=3,margin=.101}={}){
 const p=original.p,ix=original.ix,od=original.d,rd=repaired.d,d=rd.map(x=>x.slice()),groups=[],ids=[],map=new Map();
 for(let i=0;i<p.length;i+=3){const key=p.slice(i,i+3).join(',');if(!map.has(key)){map.set(key,groups.length);groups.push([]);}const g=map.get(key);groups[g].push(i/3);ids.push(g);}
 const adj=groups.map(()=>[]),faces=[];
 for(let i=0;i<ix.length;i+=3){const ii=ix.slice(i,i+3),rest=ii.map(j=>p.slice(3*j,3*j+3)),e=sub(rest[1],rest[0]),f=sub(rest[2],rest[0]),n=cross(e,f),nn=dot(n,n);if(nn<1e-24)throw Error('degenerate rest');const tri={ii,rest,e,f,n:n.map(x=>x/nn)};faces.push(tri);for(const j of new Set(ii.map(j=>ids[j])))adj[j].push(i/3);}
 function point(tri,ds,w){return tri.ii.map((j,k)=>tri.rest[k].map((x,l)=>x+ds.reduce((s,v,c)=>s+v[j*3+l]*w[c],0)));}
 function hitKeys(tri,ds){const found=new Set();for(let k=0;k<poses.length;k++){const t=point(tri,ds,poses[k]),b=box(t);for(let e=0;e<eyes.length;e++){if(!overlaps(b,eyes[e].b))continue;for(let j=0;j<eyes[e].tris.length;j++){const q=eyes[e].tris[j];if(overlaps(b,q.b)&&transverse(t,q.t))found.add(k+':'+e+':'+j);}}}return found;}
 const eligible=[];for(let i=0;i<faces.length;i++){const t=faces[i],bounds=box(t.ii.flatMap((j,k)=>{const r=t.rest[k];return [r,...[od,rd].flatMap(ds=>ds.map(v=>add(r,v.slice(3*j,3*j+3))))];}));if(eyes.some(e=>overlaps(bounds,e.b)))eligible.push(i);}
 const baseline=new Map(eligible.map(i=>[i,hitKeys(faces[i],od)]));
 function area(t,ds){let min=1,active=0;for(const v of ds){const [a,b,c]=t.ii.map(j=>v.slice(3*j,3*j+3)),u=sub(b,a),w=sub(c,a);if(Math.hypot(...u)+Math.hypot(...w)===0)continue;active++;const B=dot(t.n,add(cross(u,t.f),cross(t.e,w))),C=dot(t.n,cross(u,w)),x=C>0?Math.max(0,Math.min(1,-B/(2*C))):1;min=Math.min(min,1+B+C,1+B*x+C*x*x);}return {min,overlap:active>1};}
 function cost(i){const t=faces[i],a=area(t,d),b=baseline.get(i),hits=b?hitKeys(t,d):new Set();let added=0;for(const h of hits)if(!b.has(h))added++;return {added,penalty:a.overlap?1e6:Math.max(0,margin-a.min),min:a.min};}
 let cache=faces.map((_,i)=>cost(i));const seed=cache.reduce((s,x)=>s+x.added,0),history=[seed];
 const affected=new Set(cache.flatMap((x,i)=>x.added?faces[i].ii.map(j=>ids[j]):[]));
 // Search only previously moving welded vertices; other channels and rest fixed.
 const expanded=new Set([...affected,...[...affected].flatMap(g=>adj[g].flatMap(i=>faces[i].ii.map(j=>ids[j])))]); const candidates=[...expanded].flatMap(g=>[0,1].filter(k=>groups[g].some(j=>Math.hypot(...rd[k].slice(j*3,j*3+3))+Math.hypot(...od[k].slice(j*3,j*3+3))>1e-8)).map(k=>[g,k]));
 const score=a=>a.reduce((s,x)=>s+x.added+1e5*x.penalty,0);
 for(let pass=0;pass<passes;pass++){let changes=0;for(const [g,k] of candidates){const jj=groups[g],j=jj[0],idx=adj[g],prev=d[k].slice(j*3,j*3+3),orig=od[k].slice(j*3,j*3+3),start=rd[k].slice(j*3,j*3+3);let best=prev,bestCost=score(idx.map(i=>cache[i])),bestRows=null;
 const options=[.25,.5,.75,1].map(w=>prev.map((x,l)=>x+(orig[l]-x)*w));for(const h of [.0001,.00025,.0005,.001,.0015])for(let l=0;l<3;l++)for(const sign of [-1,1])options.push(prev.map((x,m)=>x+(l===m?h*sign:0)));
 for(const v of options){if(Math.hypot(...sub(v,start))>.004)continue;for(const u of jj)for(let l=0;l<3;l++)d[k][3*u+l]=Math.fround(v[l]);const rows=idx.map(i=>cost(i)),s=score(rows);if(s<bestCost-1e-8){bestCost=s;best=v;bestRows=rows;}}
 for(const u of jj)for(let l=0;l<3;l++)d[k][3*u+l]=Math.fround(best[l]);if(bestRows){idx.forEach((i,j)=>cache[i]=bestRows[j]);changes++;}}
 history.push(cache.reduce((s,x)=>s+x.added,0));if(!changes)break;}
 return {d,history,candidates:candidates.length,eligible:eligible.length,localMin:Math.min(...cache.map(x=>x.min))};
}
