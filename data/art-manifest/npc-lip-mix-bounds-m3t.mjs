// M3t: conservative Bernstein bounds for continuous independent morph mixing.
// Bounds projected signed area against rest, not actual 3D contact.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function mixAreaBounds(head,channels,{margin=.1,maxDepth=8}={}){
 if(!Number.isFinite(margin)||margin<=0||margin>=1||!Number.isInteger(maxDepth)||maxDepth<0||maxDepth>12||channels.some(d=>d.length!==head.p.length||!d.every(Number.isFinite)))throw Error('invalid bounds input');
 let lower=1,unresolved=0,violations=0,boxes=0,maxActive=0;
 for(let f=0;f<head.ix.length;f+=3){
 const ii=head.ix.slice(f,f+3),[a,b,c]=ii.map(i=>head.p.slice(i*3,i*3+3)),e=sub(b,a),g=sub(c,a),n0=cross(e,g),den=dot(n0,n0);if(den<1e-24)throw Error('degenerate rest');
 const n=mul(n0,1/den),area=(u,v)=>dot(n,cross(u,v));
 const ds=channels.map(d=>{const [a,b,c]=ii.map(i=>d.slice(i*3,i*3+3));return [sub(b,a),sub(c,a)];}).filter(([u,v])=>Math.hypot(...u)+Math.hypot(...v)>0),k=ds.length;maxActive=Math.max(maxActive,k);if(!k)continue;
 const L=ds.map(([u,v])=>area(u,g)+area(e,v)),Q=ds.map(([u,v])=>area(u,v)),C=ds.map(([u,v],i)=>ds.map(([x,y],j)=>i<j?area(u,y)+area(x,v):0));
 const evalAt=w=>{let z=1;for(let i=0;i<k;i++){z+=L[i]*w[i]+Q[i]*w[i]*w[i];for(let j=i+1;j<k;j++)z+=C[i][j]*w[i]*w[j];}return z;};
 let bad=false,uncertain=false;
 function visit(lo,hi,depth){boxes++;const span=hi.map((x,i)=>x-lo[i]),base=evalAt(lo),linear=L.map((x,i)=>span[i]*(x+2*Q[i]*lo[i]+lo.reduce((s,y,j)=>s+(j===i?0:C[Math.min(i,j)][Math.max(i,j)]*y),0))),quad=Q.map((x,i)=>x*span[i]*span[i]);let min=Infinity;
 const grid=Array.from({length:3**k},(_,a)=>Array.from({length:k},(_,j)=>Math.floor(a/3**j)%3));
 for(const index of grid){let z=base;for(let i=0;i<k;i++){z+=linear[i]*index[i]/2+quad[i]*(index[i]===2?1:0);for(let j=i+1;j<k;j++)z+=C[i][j]*span[i]*span[j]*index[i]*index[j]/4;}min=Math.min(min,z);}
 // Numerical cushion; no interval-arithmetic claim.
 if(min>=margin+1e-9){lower=Math.min(lower,min);return;}
 if(grid.some(index=>evalAt(index.map((x,i)=>lo[i]+span[i]*x/2))<margin-1e-9)){bad=true;lower=Math.min(lower,min);return;}
 if(depth===maxDepth){uncertain=true;lower=Math.min(lower,min);return;}
 const i=span.indexOf(Math.max(...span)),mid=(lo[i]+hi[i])/2,a=hi.slice(),b=lo.slice();a[i]=mid;b[i]=mid;visit(lo,a,depth+1);visit(b,hi,depth+1);
 }
 visit(new Array(k).fill(0),new Array(k).fill(1),0);violations+=+bad;unresolved+=+uncertain;
 }
 return {lower,violations,unresolved,boxes,maxActive,certified:violations===0&&unresolved===0&&lower>=margin};
}
