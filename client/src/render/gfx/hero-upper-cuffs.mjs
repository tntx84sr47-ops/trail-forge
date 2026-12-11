/** Replace distal sleeves by clipping to two manifold rings and rebuilding
 * the forearm envelope. Existing shirt body and shoulder faces are untouched. */
export function rebuildUpperCuffs(cut){
 const plane=.96,out={positions:[],uv:[],indices:[],sourceIds:[],shade:[],skinIndices:[],skinWeights:[]},remap=new Map(),cutIds=new Map();let nextId=Math.max(...cut.sourceIds)+1;
 const add=(p,uv,id,shade,weights)=>{
  const i=out.positions.length/3;out.positions.push(...p);out.uv.push(...uv);out.sourceIds.push(id);out.shade.push(shade);
  const sorted=weights.map((w,k)=>[k,w]).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=sorted.reduce((s,p)=>s+p[1],0);
  for(const [id,w] of sorted){out.skinIndices.push(id);out.skinWeights.push(w/sum);}return i;
 };
 const weight=i=>{const w=[0,0,0,0,0];for(let k=0;k<4;k++)w[cut.skinIndices[i*4+k]]+=cut.skinWeights[i*4+k];return w;};
 const original=i=>{if(!remap.has(i))remap.set(i,add(cut.positions.slice(i*3,i*3+3),cut.uv.slice(i*2,i*2+2),cut.sourceIds[i],cut.shade[i],weight(i)));return remap.get(i);};
 const edge=(a,b)=>{
  const key=a<b?a+':'+b:b+':'+a,renderKey='e'+key;if(remap.has(renderKey))return remap.get(renderKey);
  const pa=cut.positions.slice(a*3,a*3+3),pb=cut.positions.slice(b*3,b*3+3),t=(plane-pa[1])/(pb[1]-pa[1]),p=pa.map((v,k)=>v+(pb[k]-v)*t);p[1]=plane;
  const sa=cut.sourceIds[a],sb=cut.sourceIds[b],idKey=sa<sb?sa+':'+sb:sb+':'+sa;if(!cutIds.has(idKey))cutIds.set(idKey,nextId++);
  const u=cut.uv.slice(a*2,a*2+2).map((v,k)=>v+(cut.uv[b*2+k]-v)*t),wa=weight(a),wb=weight(b),w=wa.map((v,k)=>v+(wb[k]-v)*t);
  const i=add(p,u,cutIds.get(idKey),cut.shade[a]+(cut.shade[b]-cut.shade[a])*t,w);remap.set(renderKey,i);return i;
 };
 for(let i=0;i<cut.indices.length;i+=3){
  const ids=cut.indices.slice(i,i+3),poly=[];
  for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],inside=cut.positions[a*3+1]>=plane,next=cut.positions[b*3+1]>=plane;if(inside)poly.push(original(a));if(inside!==next)poly.push(edge(a,b));}
  for(let j=1;j<poly.length-1;j++)out.indices.push(poly[0],poly[j],poly[j+1]);
 }
 const cutFaces=out.indices.length/3,edgeCount=new Map(),rep=new Map();
 for(let i=0;i<out.sourceIds.length;i++)rep.set(out.sourceIds[i],i);
 for(let i=0;i<out.indices.length;i+=3)for(let j=0;j<3;j++){const a=out.sourceIds[out.indices[i+j]],b=out.sourceIds[out.indices[i+(j+1)%3]],key=a<b?a+':'+b:b+':'+a,row=edgeCount.get(key)??[];row.push([a,b]);edgeCount.set(key,row);}
 const boundary=new Map(),newIds=new Set(cutIds.values());
 for(const row of edgeCount.values())if(row.length===1&&row[0].every(id=>newIds.has(id))){const [a,b]=row[0];if(boundary.has(a))throw Error('branched sleeve cut');boundary.set(a,b);}
 const loops={neck:cut.loops.neck,waist:cut.loops.waist},visited=new Set(),rings=[];
 const point=id=>out.positions.slice(rep.get(id)*3,rep.get(id)*3+3);
 for(const start of boundary.keys())if(!visited.has(start)){
  const ids=[];let id=start;do{if(visited.has(id)||!boundary.has(id))throw Error('open sleeve cut');visited.add(id);ids.push(id);id=boundary.get(id);}while(id!==start);
  const n=ids.length,p=ids.map(point),center=[0,1,2].map(k=>p.reduce((s,v)=>s+v[k],0)/n),side=center[0]>0?1:-1;
  let best=null;for(const dir of [-1,1])for(let a=0;a<360;a+=2){const angle=a*Math.PI/180,qs=p.map((v,j)=>[center[0]+.035*Math.cos(angle+dir*j*2*Math.PI/n),plane,center[2]+.035*Math.sin(angle+dir*j*2*Math.PI/n)]),cost=qs.reduce((s,q,j)=>s+q.reduce((t,v,k)=>t+(v-p[j][k])**2,0),0);if(!best||cost<best.cost)best={angle,dir,cost};}
  let prev=ids.map(id=>rep.get(id));
  const forearm=side>0?2:4,rows=[[.935,.45,.042,.040,1],[.91,.80,.041,.039,1],[.885,1,.039,.036,1],[.881,1,.042,.039,.79],[.858,1,.041,.038,.83],[.854,1,.038,.035,.72]];
  for(const [y,blend,rx,rz,tone] of rows){
   const ring=[];for(let j=0;j<n;j++){
    const a=best.angle+best.dir*j*2*Math.PI/n,target=[side*.3+rx*Math.cos(a),y,rz*Math.sin(a)],q=p[j].map((v,k)=>k===1?y:v+(target[k]-v)*blend),w=[0,0,0,0,0];w[forearm]=1;
    ring.push(add(q,[j/n,(plane-y)/.12],nextId++,tone,w));
   }
   for(let j=0;j<n;j++){const k=(j+1)%n;out.indices.push(prev[k],prev[j],ring[j],prev[k],ring[j],ring[k]);}prev=ring;
  }
  loops[side>0?'rightCuff':'leftCuff']={ids:prev.map(i=>out.sourceIds[i]),center:[side*.3,.854,0]};rings.push(n);
 }
 if(rings.length!==2)throw Error('expected two sleeve cuts');
 return {...out,loops,cutFaces,rings,newCuffTriangles:out.indices.length/3-cutFaces};
}
