// M3.8 offline adaptive sampling: exact solver references, deterministic worst-segment refinement.
export function planTackPhases(stream,gait,{grid=256,intervals=32}={}){
 if(!Number.isInteger(grid)||grid<64||grid>1024||!Number.isInteger(intervals)||intervals<4||intervals>64||intervals>grid)throw Error("invalid phase budget");
 const frames=Array.from({length:grid+1},(_,i)=>stream.sample(gait,i/grid).batches.map(b=>b.positions.slice()));
 const error=(a,b,i)=>{
  const u=(i-a)/(b-a);let peak=0;
  for(let k=0;k<frames[i].length;k++){
   const l=frames[a][k],r=frames[b][k],c=frames[i][k];
   for(let j=0;j<c.length;j+=3){const x=l[j]+(r[j]-l[j])*u-c[j],y=l[j+1]+(r[j+1]-l[j+1])*u-c[j+1],z=l[j+2]+(r[j+2]-l[j+2])*u-c[j+2];peak=Math.max(peak,x*x+y*y+z*z);}
  }
  return Math.sqrt(peak);
 };
 const segment=(a,b)=>{
  let peak=0,split=-1;
  for(let i=a+1;i<b;i++){const v=error(a,b,i);if(v>peak){peak=v;split=i;}}
  return {a,b,peak,split};
 };
 let segments=[segment(0,grid)];
 while(segments.length<intervals){
  const sorted=[...segments].sort((a,b)=>b.peak-a.peak||a.a-b.a),s=sorted.find(x=>x.split>0);
  if(!s)break;
  const k=segments.indexOf(s);segments.splice(k,1,segment(s.a,s.split),segment(s.split,s.b));
 }
 const chosen=[0,...segments.map(s=>s.b)];
 return {phases:chosen.map(i=>i/grid),gridMaxErrorM:Math.max(...segments.map(s=>s.peak)),grid,intervals:segments.length};
}
export function verifyTackPhases(stream,gait,phases,grid=1024){
 if(!Array.isArray(phases)||phases.length<2||phases[0]!==0||phases.at(-1)!==1||phases.some((v,i)=>!Number.isFinite(v)||i&&v<=phases[i-1]))throw Error("invalid phases");
 const frames=phases.map(t=>stream.sample(gait,t).batches.map(b=>b.positions.slice()));
 let maxErrorM=0,maxPhase=0,sum=0,n=0,seg=0;
 for(let i=0;i<=grid;i++){
  const t=i/grid;while(seg+1<phases.length-1&&t>phases[seg+1])seg++;
  const u=(t-phases[seg])/(phases[seg+1]-phases[seg]),f=stream.sample(gait,t);
  let e=0;
  for(let k=0;k<f.batches.length;k++){
   const a=frames[seg][k],b=frames[seg+1][k],c=f.batches[k].positions;
   for(let j=0;j<c.length;j+=3){
    const x=a[j]+(b[j]-a[j])*u-c[j],y=a[j+1]+(b[j+1]-a[j+1])*u-c[j+1],z=a[j+2]+(b[j+2]-a[j+2])*u-c[j+2];
    const dist=Math.hypot(x,y,z);e=Math.max(e,dist);sum+=dist*dist;n++;
   }
  }
  if(e>maxErrorM){maxErrorM=e;maxPhase=t;}
 }
 return {maxErrorM,maxPhase,rmsVertexM:Math.sqrt(sum/n),phaseSamples:grid+1,vertexSamples:n};
}
