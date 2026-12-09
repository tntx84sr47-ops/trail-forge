// Offline water appearance candidate. All positions, source UVs and flow stay unchanged.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const unit=v=>{const l=Math.hypot(...v);if(!(l>0))throw Error('zero normal');return v.map(x=>x/l);};
const key=(m,i)=>m.p.slice(3*i,3*i+3).map(Math.fround).join(',');
export function waterPalette(depth,flowMagnitude=0){
 if(!Number.isFinite(depth)||depth<0||!Number.isFinite(flowMagnitude)||flowMagnitude<0)throw Error('invalid appearance inputs');
 // Linear RGB; freshwater olive/turquoise shallows through deep cool blue-green.
 const shallow=[.19,.31,.20],mid=[.045,.185,.155],deep=[.012,.055,.075];
 const a=smooth(.05,.8,depth),b=smooth(.8,4,depth);
 const color=shallow.map((v,k)=>(v+(mid[k]-v)*a)*(1-b)+deep[k]*b);
 const shore=(1-smooth(.05,.35,depth));
 // Eligibility mask, not rendered foam or a physical velocity.
 const foam=shore*(.22+.78*smooth(.05,.9,flowMagnitude));
 return {color,foam,roughness:.15+.19*shore+.06*clamp(flowMagnitude)};
}
export function waterAppearance(result){
 const sums=new Map(),depths=new Map(),flows=new Map(),out={},stats={uniquePositions:0,maxNormalTiltDeg:0,maxDepthSpreadM:0,foamMin:1,foamMax:0,normalChangedRecords:0};
 for(const kind of ['lake','rivers']){
  const m=result[kind],n=m.p.length/3;if(n%3||m.depth.length!==n||m.flow.length!==2*n)throw Error('mesh layout');
  for(let i=0;i<n;i+=3){
   const a=m.p.slice(i*3,i*3+3),b=m.p.slice(i*3+3,i*3+6),c=m.p.slice(i*3+6,i*3+9),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   if(!(normal[1]>0)||!normal.every(Number.isFinite))throw Error('invalid winding');
   // Angle-weighted normals reduce bias from thin tessellated shoreline triangles.
   const face=unit(normal),points=[a,b,c];
   for(let k=0;k<3;k++){
    const j=i+k,id=key(m,j),p=points[k],e=unit(points[(k+1)%3].map((x,l)=>x-p[l])),f=unit(points[(k+2)%3].map((x,l)=>x-p[l])),angle=Math.acos(clamp(e.reduce((s,x,l)=>s+x*f[l],0),-1,1)),sum=sums.get(id)||[0,0,0];
    for(let l=0;l<3;l++)sum[l]+=angle*face[l];sums.set(id,sum);
    const d=m.depth[j],d0=depths.get(id)||{sum:0,n:0,min:Infinity,max:-Infinity};if(!Number.isFinite(d)||d<0)throw Error('invalid depth');d0.sum+=d;d0.n++;d0.min=Math.min(d0.min,d);d0.max=Math.max(d0.max,d);depths.set(id,d0);
    const f0=flows.get(id)||[0,0,0];f0[0]+=m.flow[2*j];f0[1]+=m.flow[2*j+1];f0[2]++;flows.set(id,f0);
   }
  }
 }
 const attrs=new Map();stats.uniquePositions=sums.size;
 for(const [id,sum] of sums){const n=unit(sum),d=depths.get(id),f=flows.get(id),a=waterPalette(d.sum/d.n,Math.hypot(f[0],f[1])/f[2]);stats.maxNormalTiltDeg=Math.max(stats.maxNormalTiltDeg,Math.acos(clamp(n[1],-1,1))*180/Math.PI);stats.maxDepthSpreadM=Math.max(stats.maxDepthSpreadM,d.max-d.min);stats.foamMin=Math.min(stats.foamMin,a.foam);stats.foamMax=Math.max(stats.foamMax,a.foam);attrs.set(id,{n,...a});}
 for(const kind of ['lake','rivers']){const m=result[kind],norm=[],col=[],foam=[],roughness=[];for(let i=0;i<m.p.length/3;i++){const a=attrs.get(key(m,i));norm.push(...a.n);col.push(...a.color);foam.push(a.foam);roughness.push(a.roughness);if(Math.hypot(...a.n.map((v,k)=>v-m.norm[3*i+k]))>1e-7)stats.normalChangedRecords++;}
 out[kind]={...m,norm,col,foam,roughness};}
 return {...out,stats};
}
 // Compatible with appendWaterReview's exact Float32 dedup layout. Replace its hard-coded flat normals.
export function appendWaterAppearance(doc,result,encode,append){
 const d=append(doc,result,encode);
 for(const kind of ['lake','rivers']){
  const m=result[kind],ids=new Map(),norm=[],foam=[],roughness=[];
  for(let i=0;i<m.p.length/3;i++){
   const id=[...m.p.slice(i*3,i*3+3),...m.uv.slice(i*2,i*2+2),...m.col.slice(i*3,i*3+3),m.depth[i],...m.flow.slice(i*2,i*2+2)].map(Math.fround).join(',');
   if(ids.has(id))continue;ids.set(id,ids.size);norm.push(...m.norm.slice(i*3,i*3+3));foam.push(m.foam[i]);roughness.push(m.roughness[i]);
  }
  const node=d.nodes.find(n=>n.name===kind+'_water_review');if(!node)throw Error('missing water node');
  const prim=d.meshes[node.mesh].primitives[0],count=d.accessors[prim.attributes.POSITION].count;
  if(ids.size!==count)throw Error('appearance dedup mismatch');
  const buffer=a=>{const bytes=new Uint8Array(a.length*4),view=new DataView(bytes.buffer);a.forEach((v,i)=>{if(!Number.isFinite(v))throw Error('bad appearance');view.setFloat32(i*4,v,true);});return {byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+encode(bytes)};};
  const normalAccessor=d.accessors[prim.attributes.NORMAL],normalView=d.bufferViews[normalAccessor.bufferView];if(normalAccessor.count!==count||normalView.byteLength!==norm.length*4)throw Error('normal layout');
  d.buffers[normalView.buffer]=buffer(norm);
  for(const [name,arr] of [['_FOAM',foam],['_ROUGHNESS',roughness]]){const bi=d.buffers.push(buffer(arr))-1,vi=d.bufferViews.push({buffer:bi,byteLength:arr.length*4,target:34962})-1;prim.attributes[name]=d.accessors.push({bufferView:vi,componentType:5126,count,type:'SCALAR'})-1;}
 }
 d.extras={...d.extras,waterAppearance:'linear depth palette and shared angle-weighted geometric normals; custom foam/roughness masks require renderer; opaque review only'};
 return d;
}
