/** ART-12: isolate a continuous upper garment from the existing source.
 * No changes to source files or rig. Canonical male hero metres. */
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function upperGarmentCut(data,tailoring){
 const positions=[],uv=[],indices=[],sourceIds=[],skinIndices=[],skinWeights=[],shade=[],remap=new Map(),edges=new Map(),representative=new Map();
 for(let i=0;i<data.indices.length;i+=3){
  const tri=data.indices.slice(i,i+3);if(!tri.every(j=>data.region[j]===1))continue;
  for(let j=0;j<3;j++){
   const v=tri[j],a=data.sourceIds[v],b=data.sourceIds[tri[(j+1)%3]],key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)||0)+1);
   if(!remap.has(v)){
    const k=positions.length/3;remap.set(v,k);positions.push(...tailoring.positions.slice(v*3,v*3+3));uv.push(...data.uv.slice(v*2,v*2+2));shade.push(tailoring.shade[v]);sourceIds.push(a);representative.set(a,k);
    const acc=[0,0,0,0,0];
    for(let l=0;l<4;l++){const id=data.skinIndices[v*4+l],w=data.skinWeights[v*4+l];if(w>0&&![0,1,2,3,4,5,7].includes(id))throw Error('unexpected shirt source bone');acc[id<5?id:0]+=w;}
    const sorted=acc.map((w,id)=>[id,w]).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=sorted.reduce((s,p)=>s+p[1],0);if(sum<=0)throw Error('empty weight');for(const [id,w] of sorted){skinIndices.push(id);skinWeights.push(w/sum);}
   }indices.push(remap.get(v));
  }
 }
 const adj=new Map();for(const [key,n] of edges){if(n>2)throw Error('nonmanifold shirt');if(n===1){const [a,b]=key.split(':').map(Number);for(const [x,y] of [[a,b],[b,a]]){const row=adj.get(x)??[];row.push(y);adj.set(x,row);}}}
 if([...adj.values()].some(v=>v.length!==2))throw Error('branched boundary');
 const loops={},seen=new Set();
 for(const start of adj.keys())if(!seen.has(start)){
  let id=start,prev=-1;const loop=[];do{if(seen.has(id))throw Error('invalid loop');seen.add(id);loop.push(id);const next=adj.get(id).find(v=>v!==prev);prev=id;id=next;}while(id!==start);
  const p=loop.map(id=>positions.slice(representative.get(id)*3,representative.get(id)*3+3)),center=[0,1,2].map(k=>p.reduce((s,v)=>s+v[k],0)/p.length);
  const name=center[1]>1.4?'neck':Math.abs(center[0])>.22?(center[0]>0?'rightCuff':'leftCuff'):'waist';
  if(loops[name])throw Error('duplicate '+name);loops[name]={ids:loop,center};
 }
 if(Object.keys(loops).length!==4)throw Error('missing shirt opening');
 return {positions,uv,indices,sourceIds,skinIndices,skinWeights,shade,loops};
}
/** Retarget broad sleeve envelope to the canonical arm, preserving the chest.
 * The old source cuffs are too far outward and broad; target cuff centre is
 * (+/- .30,.854,0). This is a rest-mesh candidate, not a collision guarantee. */
export function fitUpperGarment(cut,strength=1){
 const positions=cut.positions.slice(),s=Math.max(0,Math.min(1,strength));
 for(let i=0;i<positions.length;i+=3){
  const [x,y,z]=positions.slice(i,i+3),side=x<0?-1:1,c=cut.loops[side<0?'leftCuff':'rightCuff'].center;
  const w=s*smooth((Math.abs(x)-.21)/.11)*smooth((1.20-y)/.30);
  positions[i]=x+w*(side*.3-c[0]-.40*(x-c[0]));
  positions[i+1]=y+w*(.854-c[1]-.40*(y-c[1]));
  positions[i+2]=z+w*(-c[2]-.40*(z-c[2]));
 }
 return {...cut,positions};
}
