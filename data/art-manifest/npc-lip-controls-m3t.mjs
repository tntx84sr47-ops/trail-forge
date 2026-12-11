// M3t: independent lip displacement channels on pinned hero mesh, not reviewed anatomy.
const seeds=[[514,2743,2733,2727],[706,2771,2760,2755]];
export function lipFields(head,top,{upper=.001,lower=.001,rings=4,passes=60}={}){
 if(![upper,lower].every(x=>Number.isFinite(x)&&x>=0&&x<=.004)||!Number.isInteger(rings)||rings<2||rings>8||!Number.isInteger(passes)||passes<1||passes>200)throw Error('invalid lip field');
 if(head.p.length!==4435*3||head.ix.length!==25320)throw Error('pinned hero required');
 const map=new Map(top.p.map((p,i)=>[p.join(','),i])),controls=seeds.map(v=>[...new Set(v.flatMap(j=>{const g=top.ids[j],p=top.p[g],mirror=map.get([-p[0],p[1],p[2]].join(','));if(mirror===undefined)throw Error('missing mirror');return [g,mirror];}))]);
 const fixed=new Set(top.boundary);for(let i=0;i<top.p.length;i++){const j=top.groups[i][0]*3;if(top.p[i][1]>-.02||Math.hypot(...head.d[0].slice(j,j+3))+Math.hypot(...head.d[1].slice(j,j+3))>1e-9)fixed.add(i);}
 const fields=controls.map((list,k)=>{
 const pinned=new Set(list),blocked=new Set([...fixed,...controls[1-k]]);if(list.some(i=>blocked.has(i)))throw Error('conflicting lip pins');
 const dist=new Map(list.map(i=>[i,0])),queue=[...list];for(let t=0;t<queue.length;t++){const i=queue[t],n=dist.get(i);if(n>=rings)continue;for(const j of top.adj[i])if(!dist.has(j)&&!blocked.has(j)){dist.set(j,n+1);queue.push(j);}}
 let f=new Float64Array(top.p.length);for(const i of list)f[i]=1;
 const active=queue.filter(i=>!pinned.has(i)&&dist.get(i)<rings);
 for(let t=0;t<passes;t++){const next=f.slice();for(const i of active){let sum=0,den=0;for(const j of top.adj[i]){const w=1/Math.max(.0001,Math.hypot(...top.p[i].map((x,l)=>x-top.p[j][l])));sum+=f[j]*w;den+=w;}next[i]=sum/den;}f=next;}
 const d=new Array(head.p.length).fill(0),amount=k===0?upper:-lower;for(let i=0;i<f.length;i++)for(const j of top.groups[i])d[j*3+1]=Math.fround(f[i]*amount);
 return d;
 });
 return {fields,controls};
}
export function lipPose(head,fields,jaw,upper,lower){
 if(![jaw,upper,lower].every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw Error('invalid lip weights');
 return {...head,d:[head.d[0].slice(),head.d[1].slice(),head.d[2].map((x,i)=>Math.fround(jaw*x+upper*fields[0][i]+lower*fields[1][i]))]};
}
