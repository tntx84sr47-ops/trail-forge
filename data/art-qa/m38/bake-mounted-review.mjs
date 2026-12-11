// M3.8 animated review glTF: synchronized rig tracks and vertex morphs; not production GPU path.
export function bakeMountedReview(base,body,horse,stream,gait,duration,mountSnapshot,encode,steps=16,options={}){
 if(!["Walk","Trot","Canter","Gallop"].includes(gait)||!Number.isFinite(duration)||duration<=0||!Number.isInteger(steps)||steps<8||steps>64)throw Error("invalid clip");
 const phases=options.phases??Array.from({length:steps+1},(_,i)=>i/steps);
 if(!Array.isArray(phases)||phases.length!==steps+1||phases[0]!==0||phases.at(-1)!==1||phases.some((p,i)=>!Number.isFinite(p)||i&&p<=phases[i-1]))throw Error('invalid bake phases');
 const frames=[];
 for(let i=0;i<=steps;i++){
  const f=stream.sample(gait,phases[i]);
  frames.push({pose:JSON.parse(JSON.stringify(f.pose)),batches:f.batches.map(b=>({...b,positions:Array.from(b.positions),normals:Array.from(b.normals),indices:Array.from(b.indices)}))});
 }
 const d=mountSnapshot(base,body,horse,frames[0].pose,frames[0].batches,encode);
 const hi=d.nodes.findIndex(n=>n.name==="HorseActor"),offset=d.nodes[hi].children[0]-horse.scenes[horse.scene??0].nodes[0];
 // Preserve original skin rest transforms; the single clip supplies synchronized mounted pose.
 for(const [doc,start] of [[body,0],[horse,offset]])for(let i=0;i<doc.nodes.length;i++){
   const n=d.nodes[start+i],s=doc.nodes[i];for(const k of ["translation","rotation","scale","matrix"]){delete n[k];if(s[k]!==undefined)n[k]=JSON.parse(JSON.stringify(s[k]));}
 }
 const add=(values,type,count,range=false)=>{
  const bytes=new Uint8Array(values.length*4),v=new DataView(bytes.buffer);
  values.forEach((x,i)=>{if(!Number.isFinite(x))throw Error("nonfinite track");v.setFloat32(i*4,x,true);});
  const buffer=d.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encode(bytes)})-1;
  const bufferView=d.bufferViews.push({buffer,byteOffset:0,byteLength:bytes.length})-1;
  return d.accessors.push({bufferView,componentType:5126,count,type,...(range?{min:[0],max:[Math.fround(duration)]}:{})})-1;
 };
 const times=add(phases.map(p=>duration*p),"SCALAR",steps+1,true);
 const clip={name:"MountedReview_"+gait,samplers:[],channels:[]};
 function track(node,path,values,type,count,existing){const output=existing??add(values,type,count),sampler=clip.samplers.push({input:times,output,interpolation:"LINEAR"})-1;clip.channels.push({sampler,target:{node,path}});}
 for(const [key,start] of [["heroPose",0],["horsePose",offset]])for(let i=0;i<frames[0].pose[key].length;i++){
   const ts=frames.map(f=>f.pose[key][i].t),qs=frames.map(f=>[...f.pose[key][i].q]);
   for(let k=1;k<qs.length;k++)if(qs[k].reduce((n,x,j)=>n+x*qs[k-1][j],0)<0)qs[k]=qs[k].map(x=>-x);
   track(start+i,"translation",ts.flat(),"VEC3",steps+1);
   track(start+i,"rotation",qs.flat(),"VEC4",steps+1);
 }
 const tackNodes=d.nodes.find(n=>n.name==="MountedTackStatic").children;
 // Review-only vertex morphs: all deltas reference frame 0, one-hot weights interpolate adjacent snapshots.
 const weights=Array.from({length:steps+1},(_,i)=>Array.from({length:steps-1},(_,j)=>i===j+1?1:0)).flat();
 const sharedWeights=options.compact?add(weights,"SCALAR",(steps+1)*(steps-1)):undefined;
 for(let k=0;k<tackNodes.length;k++){
   const node=tackNodes[k],mesh=d.meshes[d.nodes[node].mesh],p=mesh.primitives[0],b=frames[0].batches[k],count=b.positions.length/3;
   p.targets=[];
   for(let i=1;i<steps;i++){
     const f=frames[i].batches[k];
     p.targets.push({POSITION:add(f.positions.map((x,j)=>x-b.positions[j]),"VEC3",count),NORMAL:add(f.normals.map((x,j)=>x-b.normals[j]),"VEC3",count)});
   }
   mesh.weights=Array(steps-1).fill(0);
   track(node,"weights",weights,"SCALAR",(steps+1)*(steps-1),sharedWeights);
 }
 // Add min/max to morph position accessors (glTF requires bounds on POSITION targets).
 for(const ni of tackNodes){
  const p=d.meshes[d.nodes[ni].mesh].primitives[0];
  const k=tackNodes.indexOf(ni),b=frames[0].batches[k];
  p.targets.forEach((t,j)=>{
    const a=d.accessors[t.POSITION],f=frames[j+1].batches[k],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<f.positions.length;i++){const v=Math.fround(f.positions[i]-b.positions[i]);min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v);}
    a.min=min;a.max=max;
  });
 }
 d.animations=[clip];delete d.extras.staticMountedStudy;delete d.extras.animationDisabled;
 d.extras={...d.extras,animatedMountedReview:true,reviewOnlyMorphTargets:steps-1,notRuntimeBudget:true};
 let maxTackMidpointErrorM=0,maxLoopM=0;
 for(let i=0;i<steps;i++){
   const f=stream.sample(gait,(phases[i]+phases[i+1])/2);
   for(let k=0;k<f.batches.length;k++)for(let j=0;j<f.batches[k].positions.length;j+=3){
      const a=frames[i].batches[k].positions,b=frames[i+1].batches[k].positions,c=f.batches[k].positions;
      maxTackMidpointErrorM=Math.max(maxTackMidpointErrorM,Math.hypot(...[0,1,2].map(l=>(a[j+l]+b[j+l])/2-c[j+l])));
   }
 }
 for(let k=0;k<frames[0].batches.length;k++)for(let j=0;j<frames[0].batches[k].positions.length;j+=3)maxLoopM=Math.max(maxLoopM,Math.hypot(...[0,1,2].map(l=>frames[0].batches[k].positions[j+l]-frames[steps].batches[k].positions[j+l])));
 if(maxLoopM>1e-6)throw Error("loop not closed");
 return {doc:d,audit:{gait,duration,steps,channels:clip.channels.length,tackMorphTargetsPerBatch:steps-1,maxTackMidpointErrorM,maxLoopM}};
}
