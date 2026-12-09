// M3r: bounded endpoint edge projection, with fixed jaw anchors, neck and eye regions.
const len=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
export function jawEdgeWitnesses(h,top,edges,w=1){
 const pos=i=>top.p[i].map((x,k)=>x+w*h.d[2][top.groups[i][0]*3+k]);
 return edges.map(([i,k])=>{const rest=len(top.p[i],top.p[k]),current=len(pos(i),pos(k));return {i,k,rest,current,ratio:current/rest,mid:top.p[i].map((x,j)=>(x+top.p[k][j])/2)};}).sort((a,b)=>Math.abs(b.ratio-1)-Math.abs(a.ratio-1));
}
export function projectJawEdges(head,top,edges,{cap=3,floor=.3,passes=30,relax=.8}={}){
 if(![cap,floor,relax].every(Number.isFinite)||cap<=1||floor<=0||floor>=1||relax<=0||relax>1||!Number.isInteger(passes)||passes<1||passes>200)throw Error('invalid projection');
 const locked=new Set([...top.boundary,...top.anchors.map(x=>x.i)]),active=new Set();
 for(let i=0;i<top.p.length;i++){const k=top.groups[i][0]*3;if(Math.hypot(...head.d[0].slice(k,k+3))+Math.hypot(...head.d[1].slice(k,k+3))>1e-9||top.p[i][1]>-.02)locked.add(i);if(Math.hypot(...head.d[2].slice(k,k+3))>1e-9)active.add(i);}
 // Keep the support disjoint from the eyelid triangle support.
 for(const i of [...active])for(const j of top.adj[i])if(!locked.has(j))active.add(j);
 for(const i of locked)active.delete(i);
 const q=top.p.map((p,i)=>p.map((x,k)=>x+head.d[2][top.groups[i][0]*3+k])),rest=edges.map(([i,j])=>len(top.p[i],top.p[j]));
 for(let pass=0;pass<passes;pass++){const reverse=pass%2;for(let t=0;t<edges.length;t++){const n=reverse?edges.length-1-t:t,[i,j]=edges[n],wi=+active.has(i),wj=+active.has(j);if(!wi&&!wj)continue;const diff=q[j].map((x,k)=>x-q[i][k]),l=Math.hypot(...diff),target=Math.max(rest[n]*floor,Math.min(rest[n]*cap,l));if(l<1e-12||Math.abs(target-l)<1e-10)continue;const f=relax*(l-target)/(l*(wi+wj));for(let k=0;k<3;k++){q[i][k]+=wi*f*diff[k];q[j][k]-=wj*f*diff[k];}}}
 const d=head.d.map(v=>v.slice());for(const i of active)for(const j of top.groups[i])for(let k=0;k<3;k++)d[2][j*3+k]=Math.fround(q[i][k]-top.p[i][k]);return {...head,d};
}
