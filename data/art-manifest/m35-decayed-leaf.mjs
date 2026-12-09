// V11d.6 dry leaf blades: original open surfaces with geometric decay holes, no alpha cutouts.
export function decayedLeaf(seed=42,lod=0,style="curled"){
 if(!Number.isSafeInteger(seed)||![0,1,2].includes(lod)||!["curled","torn","decayed"].includes(style))throw Error("invalid leaf");
 const R=[16,8,4][lod],C=[8,4,2][lod],phase=(seed>>>0)%997/997*Math.PI*2,p=[],uv=[],indices=[],colors=[];
 const len=.105+.018*Math.sin(phase),width=.027+.004*Math.cos(phase),put=(t,s)=>{
 const w=Math.sin(Math.PI*t)**.82,edge=1+.075*Math.sin(t*35+phase);
 let notch=1;if(style!=="curled")notch-=s>=0?.55*Math.exp(-(((t-.375)/.082)**2)):.42*Math.exp(-(((t-.75)/.095)**2));
 const roll=(style==="curled"?.031:.016)*s*s*w*(.55+.45*Math.sin(t*5+phase));
 const x=(t-.5)*len,z=s*width*w*edge*notch+.008*Math.sin(Math.PI*t)*Math.sin(phase+t*4);
 const y=.004+.013*Math.sin(Math.PI*t)+roll+.012*Math.sin(t*Math.PI*2+phase)*s*w+.013*t*t*t;
 p.push(x,y,z);uv.push(t,(s+1)/2);colors.push(.33,.17,.055);return p.length/3-1;
 };
 const a=put(0,0),rows=[];for(let r=1;r<R;r++){const row=[];for(let c=0;c<=C;c++)row.push(put(r/R,c/C*2-1));rows.push(row)}const b=put(1,0);
 let omitted=0;
 for(let c=0;c<C;c++){indices.push(a,rows[0][c+1],rows[0][c]);indices.push(rows.at(-1)[c],rows.at(-1)[c+1],b)}
 for(let r=0;r<rows.length-1;r++)for(let c=0;c<C;c++){
 const t=(r+1.5)/R,s=(c+.5)/C*2-1;
 if(style==="decayed"&&lod<2&&c>0&&c<C-1&&((t>.24&&t<.56&&s>.12&&s<.79)||(t>.70&&t<.88&&s<-.12&&s>-.79))){omitted+=2;continue}
 const a=rows[r][c],b=rows[r][c+1],d=rows[r+1][c],e=rows[r+1][c+1];indices.push(a,b,d,b,e,d);
 }
 const used=[...new Set(indices)].sort((a,b)=>a-b),map=new Map(used.map((i,j)=>[i,j])),positions=used.flatMap(i=>p.slice(i*3,i*3+3)),chart=used.flatMap(i=>uv.slice(i*2,i*2+2)),col=used.flatMap(i=>colors.slice(i*3,i*3+3)),idx=indices.map(i=>map.get(i)),acc=positions.map(()=>0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,j)=>v-b[j]),at=i=>positions.slice(i*3,i*3+3);
 for(let i=0;i<idx.length;i+=3){const ids=idx.slice(i,i+3),[a,b,c]=ids.map(at),n=cross(sub(b,a),sub(c,a));for(const id of ids)for(let k=0;k<3;k++)acc[id*3+k]+=n[k]}
 const normals=[];for(let i=0;i<acc.length;i+=3){const a=acc.slice(i,i+3),l=Math.hypot(...a);if(l<1e-12)throw Error("normal");normals.push(...a.map(x=>x/l))}
 const bottom=Math.min(...positions.filter((_,i)=>i%3===1));for(let i=1;i<positions.length;i+=3)positions[i]-=bottom;
 return {seed,lod,style,positions,normals,uv:chart,colors:col,indices:idx,omitted,doubleSided:true};
}
export function auditDecayedLeaf(m){
 const p=i=>m.positions.slice(i*3,i*3+3),sub=(a,b)=>a.map((v,j)=>v-b[j]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],edges=new Map(),graph=new Map();let checks=0;
 const ok=(v,msg)=>{checks++;if(!v)throw Error(msg+" "+m.style+" "+m.lod+" "+m.seed)};
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(p),n=cross(sub(b,a),sub(c,a));ok(Math.hypot(...n)>1e-10&&n[1]>0,"triangle orientation");for(let k=0;k<3;k++){const x=ids[k],y=ids[(k+1)%3],key=[Math.min(x,y),Math.max(x,y)].join(",");if(!edges.has(key))edges.set(key,[]);edges.get(key).push(x<y?1:-1);if(!graph.has(x))graph.set(x,new Set());if(!graph.has(y))graph.set(y,new Set());graph.get(x).add(y);graph.get(y).add(x)}}
 const boundary=new Map();for(const [key,v] of edges){ok(v.length===1||v.length===2&&v[0]+v[1]===0,"edge");if(v.length===1){const [a,b]=key.split(",").map(Number);for(const [x,y] of [[a,b],[b,a]]){if(!boundary.has(x))boundary.set(x,[]);boundary.get(x).push(y)}}}
 for(const v of boundary.values())ok(v.length===2,"boundary branch");
 const seen=new Set(),todo=[0];while(todo.length){const x=todo.pop();if(seen.has(x))continue;seen.add(x);todo.push(...graph.get(x))}ok(seen.size===m.positions.length/3,"disconnected");
 let loops=0;const visited=new Set();for(const k of boundary.keys()){if(visited.has(k))continue;loops++;const q=[k];while(q.length){const x=q.pop();if(visited.has(x))continue;visited.add(x);q.push(...boundary.get(x))}}
 ok(loops===(m.style==="decayed"&&m.lod<2?3:1),"hole count");
 for(let i=0;i<m.positions.length/3;i++){ok(p(i).every(Number.isFinite),"finite");ok(Math.abs(Math.hypot(...m.normals.slice(i*3,i*3+3))-1)<1e-9,"normal");ok(m.uv.slice(i*2,i*2+2).every(v=>v>=0&&v<=1),"uv")}
 return {checks,triangles:m.indices.length/3,vertices:m.positions.length/3,holes:loops-1,omitted:m.omitted};
}
