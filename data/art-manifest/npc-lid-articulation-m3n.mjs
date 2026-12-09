// M3n: manually selected paired lid landmarks on the pinned hero topology.
// Not an anatomically certified rim, nor a runtime blink implementation.
const seeds=[[2323,2309],[2319,2306],[2313,2300],[2261,2303],[2262,4046],[3352,3375],[3350,3376]];
const norm=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
export function lidTopology(h){
 const map=new Map(),p=[],groups=[],ids=[],adj=[];
 for(let i=0;i<h.p.length;i+=3){const v=h.p.slice(i,i+3),key=v.join(',');if(!map.has(key)){map.set(key,p.length);p.push(v);groups.push([]);adj.push(new Set());}const g=map.get(key);groups[g].push(i/3);ids.push(g);}
 const edges=new Map();for(let i=0;i<h.ix.length;i+=3)for(let j=0;j<3;j++){const a=ids[h.ix[i+j]],b=ids[h.ix[i+(j+1)%3]],key=[Math.min(a,b),Math.max(a,b)].join(',');edges.set(key,(edges.get(key)||0)+1);adj[a].add(b);adj[b].add(a);}
 if(h.p.length!==4435*3||h.ix.length!==25320)throw Error('unexpected pinned hero topology');
 const pos=seeds.map(pair=>pair.map(j=>ids[j]));
 const mirror=g=>{const v=p[g],q=[-v[0],v[1],v[2]];let best=-1,d=Infinity;for(let i=0;i<p.length;i++){const n=norm(q,p[i]);if(n<d){d=n;best=i;}}if(d>1e-7)throw Error('mirror landmark not found');return best;};
 const pairs=[pos,pos.map(pair=>pair.map(mirror))];
 for(const [k,side] of pairs.entries())for(const [u,l] of side){if(p[u][1]<=p[l][1]||Math.sign(p[u][0])!==(k===0?1:-1)||Math.abs(h.d[k][groups[l][0]*3+1])>1e-6)throw Error('unexpected lid landmarks');}
 return {p,groups,ids,adj,pairs,openEdges:[...edges.values()].filter(n=>n===1).length,nonmanifold:[...edges.values()].filter(n=>n>2).length};
}
export function lidMetrics(h,top){
 return top.pairs.map((pairs,k)=>pairs.map(([u,l])=>{const a=top.p[u],b=top.p[l],du=h.d[k].slice(3*top.groups[u][0],3*top.groups[u][0]+3),dl=h.d[k].slice(3*top.groups[l][0],3*top.groups[l][0]+3);return {restGap:a[1]-b[1],endGap:a[1]+du[1]-b[1]-dl[1],upperTravel:du[1],lowerTravel:dl[1],endDistance:norm(a.map((x,i)=>x+du[i]),b.map((x,i)=>x+dl[i]))};}));
}
// Apply a coupled landmark correction on a bounded welded neighborhood,
// independently for each eye. Fixed outside ring; Jacobi harmonic extension.
export function articulateLids(original,base,top,{upperShare=.8,gap=.0005,rings=3,iterations=80,depthShare=0}={}){
 if(!(upperShare>0&&upperShare<1&&gap>=0&&rings>=1&&rings<=5&&iterations>0&&depthShare>=0&&depthShare<=1))throw Error('invalid lid settings');
 const d=base.d.map(v=>v.slice());
 for(const [k,pairs] of top.pairs.entries()){
 const pins=new Map();
 for(const [u,l] of pairs){const a=top.p[u],b=top.p[l],travel=a[1]-b[1]-gap,ua=d[k].slice(3*top.groups[u][0],3*top.groups[u][0]+3),la=d[k].slice(3*top.groups[l][0],3*top.groups[l][0]+3),meeting=a[2]*(1-upperShare)+b[2]*upperShare;
 pins.set(u,[0,-travel*upperShare-ua[1],depthShare*(meeting-a[2]-ua[2])]);pins.set(l,[0,travel*(1-upperShare)-la[1],depthShare*(meeting-b[2]-la[2])]);}
 const dist=new Map([...pins.keys()].map(g=>[g,0])),queue=[...pins.keys()];for(let j=0;j<queue.length;j++){const g=queue[j],n=dist.get(g);if(n>=rings)continue;for(const v of top.adj[g])if(!dist.has(v)){dist.set(v,n+1);queue.push(v);}}
 let field=new Map(queue.map(g=>[g,pins.get(g)||[0,0,0]]));
 for(let it=0;it<iterations;it++){const next=new Map(field);for(const g of queue){if(pins.has(g)||dist.get(g)>=rings)continue;const neighbors=[...top.adj[g]],sum=[0,0,0];let den=0;for(const v of neighbors){const w=1/Math.max(.0001,norm(top.p[g],top.p[v]));den+=w;const q=field.get(v)||[0,0,0];for(let l=0;l<3;l++)sum[l]+=w*q[l];}next.set(g,sum.map(x=>x/den));}field=next;}
 for(const [g,v] of field)for(const j of top.groups[g])for(let l=0;l<3;l++)d[k][3*j+l]=Math.fround(d[k][3*j+l]+v[l]);
 }
 return {...original,d};
}
