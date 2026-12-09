// M3.8 portable dynamic tack stream: exact source pose, fixed topology, reused output arrays.
export function createMountedStream(pilot,buildTack,catalog,worn,{detail="mid"}={}){
  if(!["mid","near"].includes(detail))throw Error("unsupported detail");
  const opts={adult:true,tamed:true,detail};
  const first=pilot.pose("Idle",0), initial=buildTack(first,catalog,worn,opts);
  if(!initial.length)throw Error("no tack");
  const unique=new Set();
  const batches=initial.map(b=>{
    if(unique.has(b.key))throw Error("duplicate tack key");unique.add(b.key);
    return {key:b.key,slot:b.slot,material:b.material,color:[...b.color],indices:Uint16Array.from(b.indices),positions:new Float32Array(b.positions.length),normals:new Float32Array(b.normals.length)};
  });
  const copy=(target,src)=>{
    if(src.length!==target.length||!src.every(Number.isFinite))throw Error("invalid tack attributes");
    target.set(src);
  };
  function update(pose){
    const generated=buildTack(pose,catalog,worn,opts);
    if(generated.length!==batches.length)throw Error("tack batch count changed");
    // Prevalidate complete frame before mutating retained output arrays.
    for(let k=0;k<batches.length;k++){
      const b=batches[k],g=generated[k],count=b.positions.length/3;
      if(g.key!==b.key||g.indices.length!==b.indices.length||g.positions.length!==b.positions.length||g.normals.length!==b.normals.length||g.indices.some((x,i)=>!Number.isInteger(x)||x<0||x>=count||x!==b.indices[i]))throw Error("tack topology changed");
      if(!g.positions.every(Number.isFinite)||!g.normals.every(Number.isFinite))throw Error("nonfinite tack frame");
      for(let i=0;i<g.normals.length;i+=3)if(Math.abs(Math.hypot(...g.normals.slice(i,i+3))-1)>1e-5)throw Error("invalid normal");
    }
    for(let k=0;k<batches.length;k++){copy(batches[k].positions,generated[k].positions);copy(batches[k].normals,generated[k].normals);}
    return {pose,batches};
  }
  const sample=(gait,phase,next=gait,blend=0,nextPhase=phase)=>update(pilot.pose(gait,phase,next,blend,nextPhase));
  update(first);
  return {batches,sample,update,detail};
}
export function auditMountedStream(stream){
 const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const initial=stream.batches.map(b=>[b.positions,b.normals,b.indices]);
 const gaitNames=["Walk","Trot","Canter","Gallop"], report={samples:0,transitions:0,triangles:stream.batches.reduce((n,b)=>n+b.indices.length/3,0),maxFootM:0,maxHandM:0,maxReinM:0,maxLoopVertexM:0,maxConsecutiveVertexM:0,maxNormalError:0,maxTriangleAspect:0,minTriangleArea2:Infinity,retainedBuffers:true,positionBytes:stream.batches.reduce((n,b)=>n+b.positions.byteLength+b.normals.byteLength,0),indexBytes:stream.batches.reduce((n,b)=>n+b.indices.byteLength,0)};
 function check(frame,previous){
   report.samples++;
   for(const c of frame.pose.contacts){
    report.maxFootM=Math.max(report.maxFootM,dist(c.foot,c.stirrup));
    report.maxHandM=Math.max(report.maxHandM,dist(c.hand,c.grip));
    report.maxReinM=Math.max(report.maxReinM,dist(c.rein[0],c.grip),dist(c.rein.at(-1),c.bit));
   }
   for(let k=0;k<frame.batches.length;k++){
    const b=frame.batches[k];
    if(b.positions!==initial[k][0]||b.normals!==initial[k][1]||b.indices!==initial[k][2])throw Error("buffer identity changed");
    for(let j=0;j<b.positions.length;j+=3){
     if(previous)report.maxConsecutiveVertexM=Math.max(report.maxConsecutiveVertexM,Math.hypot(b.positions[j]-previous[k][j],b.positions[j+1]-previous[k][j+1],b.positions[j+2]-previous[k][j+2]));
     report.maxNormalError=Math.max(report.maxNormalError,Math.abs(Math.hypot(b.normals[j],b.normals[j+1],b.normals[j+2])-1));
    }
    for(let j=0;j<b.indices.length;j+=3){
     const [a,c,d]=[b.indices[j],b.indices[j+1],b.indices[j+2]].map(x=>Array.from(b.positions.subarray(x*3,x*3+3))),u=c.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]);
     const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
     if(!Number.isFinite(area)||area<=1e-10)throw Error("degenerate tack triangle");
     report.minTriangleArea2=Math.min(report.minTriangleArea2,area);
     report.maxTriangleAspect=Math.max(report.maxTriangleAspect,Math.max(dist(a,c),dist(a,d),dist(c,d))**2/area);
    }
   }
   return frame.batches.map(b=>b.positions.slice());
 }
 for(const g of gaitNames){
  let first,prev;
  for(let i=0;i<=120;i++){prev=check(stream.sample(g,i/120),prev);if(i===0)first=prev;}
  for(let k=0;k<prev.length;k++)for(let j=0;j<prev[k].length;j+=3)report.maxLoopVertexM=Math.max(report.maxLoopVertexM,Math.hypot(prev[k][j]-first[k][j],prev[k][j+1]-first[k][j+1],prev[k][j+2]-first[k][j+2]));
 }
 for(let k=0;k<gaitNames.length-1;k++)for(const [a,b] of [[gaitNames[k],gaitNames[k+1]],[gaitNames[k+1],gaitNames[k]]]){
   let prev;
   for(let i=0;i<=120;i++){const x=i/120;prev=check(stream.sample(a,x,b,x*x*(3-2*x),x+.17),prev);report.transitions++;}
 }
 if(Math.max(report.maxFootM,report.maxHandM,report.maxReinM)>1e-7||report.maxLoopVertexM>1e-6||report.maxNormalError>1e-5)throw Error("contact or loop regression");
 return report;
}
