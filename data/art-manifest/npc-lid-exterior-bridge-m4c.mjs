// M4c experimental exterior-only bridge. No interior lining or UVs.
export function faceComponents(head,removed,ids){const edges=new Map(),adj=Array.from({length:head.ix.length/3},()=>[]);for(let f=0;f<adj.length;f++){if(removed.has(f))continue;const t=head.ix.slice(3*f,3*f+3).map(i=>ids[i]);for(let j=0;j<3;j++){const u=t[j],v=t[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);if(edges.has(k)){const g=edges.get(k);adj[g].push(f);adj[f].push(g);}else edges.set(k,f);}}const seen=new Set(),parts=[];for(let f=0;f<adj.length;f++){if(removed.has(f)||seen.has(f))continue;const q=[f];seen.add(f);for(let i=0;i<q.length;i++)for(const j of adj[q[i]])if(!seen.has(j)){seen.add(j);q.push(j);}parts.push(q);}return parts.sort((a,b)=>b.length-a.length);}
export function connectExterior(head,outer,upper,lower,{columns=24,rows=6}={}){
 const p=head.p.slice(),ix=head.ix.slice(),start=p.length/3,n=(columns+1)*(rows+1),point=i=>p.slice(i*3,i*3+3);
 for(const m of [upper,lower]){if(m.layerSize!==n)throw Error('size');const off=p.length/3;p.push(...m.p.slice(n*3));for(let i=0;i<m.ix.length;i+=3){const t=m.ix.slice(i,i+3);if(t.every(j=>j>=n))ix.push(...t.map(j=>off+j-n));}}
 const at=(k,i,j)=>start+k*n+i*(rows+1)+j;let inner=[];
 for(let i=0;i<=columns;i++)inner.push(at(0,i,rows));
 for(let j=rows-1;j>=0;j--)inner.push(at(0,columns,j));
 for(let j=0;j<=rows;j++)inner.push(at(1,columns,j));
 for(let i=columns-1;i>=0;i--)inner.push(at(1,i,rows));
 for(let j=rows-1;j>=0;j--)inner.push(at(1,0,j));
 for(let j=0;j<rows;j++)inner.push(at(0,0,j));
 const area=loop=>loop.reduce((s,i,k)=>{const a=point(i),b=point(loop[(k+1)%loop.length]);return s+a[0]*b[1]-a[1]*b[0];},0);
 if(Math.sign(area(outer))!==Math.sign(area(inner)))inner.reverse();
 const dist=(i,j)=>Math.hypot(...point(i).map((v,k)=>v-point(j)[k]));
 let k=0;for(let j=1;j<inner.length;j++)if(dist(outer[0],inner[j])<dist(outer[0],inner[k]))k=j;inner=[...inner.slice(k),...inner.slice(0,k)];
 const m=outer.length,b=inner.length,A=[...outer,outer[0]],B=[...inner,inner[0]],dp=Array.from({length:m+1},()=>Array(b+1).fill(Infinity)),prev=Array.from({length:m+1},()=>Array(b+1).fill(0));dp[0][0]=0;
 const cost=t=>{const [a,b,c]=t.map(point),z=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);return dist(t[0],t[1])**2+dist(t[1],t[2])**2+dist(t[2],t[0])**2+(z<=0?.001:0);};
 for(let i=0;i<=m;i++)for(let j=0;j<=b;j++){if(i<m){const c=dp[i][j]+cost([A[i+1],A[i],B[j]]);if(c<dp[i+1][j]){dp[i+1][j]=c;prev[i+1][j]=1;}}if(j<b){const c=dp[i][j]+cost([A[i],B[j],B[j+1]]);if(c<dp[i][j+1]){dp[i][j+1]=c;prev[i][j+1]=2;}}}
 const bridge=[];for(let i=m,j=b;i||j;){if(prev[i][j]===1){bridge.push(A[i],A[i-1],B[j]);i--;}else if(prev[i][j]===2){bridge.push(A[i],B[j-1],B[j]);j--;}else throw Error('zipper');}
 ix.push(...bridge);return {p,ix,d:[],bridge,outer,inner,start};
}
export function poseExterior(rest,head,shells){
 const p=head.p.slice();for(const s of shells)for(const m of [s.upper,s.lower])p.push(...m.p.slice(m.layerSize*3));
 if(p.length!==rest.p.length)throw Error('pose vertex count differs');
 return {...rest,p};
}
