// M3s: diffuse corner displacement gradients over a bounded welded neighborhood.
// Does not change topology or neutral mesh; alternative to destructive retopology.
export function diffuseCorner(head,top,witnesses,{threshold=3,rings=5,passes=50,blend=.5,power=.5}={}){
 if(![threshold,blend,power].every(Number.isFinite)||threshold<=1||blend<0||blend>1||power<0||power>2||!Number.isInteger(rings)||rings<1||rings>12||!Number.isInteger(passes)||passes<1||passes>300)throw Error('invalid diffusion');
 const locked=new Set([...top.boundary,...top.anchors.map(x=>x.i)]);for(let i=0;i<top.p.length;i++){const j=top.groups[i][0]*3;if(top.p[i][1]>-.02||Math.hypot(...head.d[0].slice(j,j+3))+Math.hypot(...head.d[1].slice(j,j+3))>1e-9)locked.add(i);}
 const seed=new Set(witnesses.filter(w=>w.ratio>threshold).flatMap(w=>[w.i,w.k])),dist=new Map([...seed].map(i=>[i,0])),queue=[...seed];for(let t=0;t<queue.length;t++){const i=queue[t],n=dist.get(i);if(n>=rings)continue;for(const k of top.adj[i])if(!dist.has(k)){dist.set(k,n+1);queue.push(k);}}
 const original=top.p.map((_,i)=>head.d[2].slice(top.groups[i][0]*3,top.groups[i][0]*3+3)),active=queue.filter(i=>!locked.has(i)&&dist.get(i)<rings);let field=original.map(x=>x.slice());
 for(let t=0;t<passes;t++){const next=field.slice();for(const i of active){const sum=[0,0,0];let den=0;for(const j of top.adj[i]){const length=Math.hypot(...top.p[i].map((x,k)=>x-top.p[j][k])),w=1/Math.pow(Math.max(length,.0001),power);den+=w;for(let k=0;k<3;k++)sum[k]+=w*field[j][k];}next[i]=sum.map((x,k)=>.2*field[i][k]+.8*x/den);}field=next;}
 const d=head.d.map(x=>x.slice());for(const i of active){const f=blend*(1-dist.get(i)/rings);for(const j of top.groups[i])for(let k=0;k<3;k++)d[2][j*3+k]=Math.fround(original[i][k]+f*(field[i][k]-original[i][k]));}return {head:{...head,d},active:active.length};
}
