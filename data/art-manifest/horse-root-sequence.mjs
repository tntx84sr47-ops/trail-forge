// Offline 120Hz default-envelope pose selection. Not a runtime filter or physical simulation.
function planRootSequence(frames,solver,{velocityWeight=8,tiltWeight=.02,peakFirst=false,report=null}={}){
 const dist2=(a,b)=>a.reduce((s,x,i)=>s+(x-b[i])**2,0);
 if(!Array.isArray(frames)||!frames.length||frames.length>3601||!Number.isFinite(velocityWeight)||velocityWeight<0||!Number.isFinite(tiltWeight)||tiltWeight<0)throw Error('invalid sequence options');
 if(typeof peakFirst!=='boolean'||(report!==null&&typeof report!=='function'))throw Error('invalid peak options');
 for(let i=0;i<frames.length;i++){const f=frames[i];if(!Number.isFinite(f.time)||!Number.isFinite(f.preferredY)||typeof f.result?.ok!=='boolean'||(i&&Math.abs(f.time-frames[i-1].time-1/120)>1e-7))throw Error('expected uniform 120Hz default-envelope replay');}
 const all=frames.map(f=>{
  if(!f.result.ok)return [{pose:null,root:[0,f.preferredY,0],unary:0}];
  const a=f.result.pose,candidates=[a],seen=new Set([a.rootTranslation.map(x=>x.toFixed(7)).join(',')]);
  for(const bias of [-.24,-.18,-.12,-.06,0,.06])for(const tilt of [20,Math.max(0,a.tiltDeg*.5),0]){
   const p=solver.solve(f.result.targets,f.preferredY,{maxCorrection:.28,maxTiltDeg:tilt,rootPreferenceY:f.preferredY+bias});
   if(p.ok){const k=p.rootTranslation.map(x=>x.toFixed(7)).join(',');if(!seen.has(k)){seen.add(k);candidates.push(p);}}
  }
  return candidates.map(p=>({pose:p,root:p.rootTranslation,unary:dist2(p.rootTranslation,a.rootTranslation)+tiltWeight*((p.tiltDeg-a.tiltDeg)*Math.PI/180)**2}));
 });
 // Finite candidate graph bottleneck: minimize the worst adjacent step first.
 // Then minimize the original objective subject to that bound. No claim of
 // global continuous IK optimality or a physical velocity limit.
 let peakCap=Infinity;
 if(peakFirst||report){
  let peaks=all[0].map(()=>0);
  for(let i=1;i<all.length;i++){const prev=all[i-1];peaks=all[i].map(p=>Math.min(...prev.map((q,j)=>Math.max(peaks[j],dist2(p.root,q.root)))));}
  const minimum=Math.min(...peaks);if(peakFirst)peakCap=minimum+1e-14;
  if(report)report({minimumPeakStepM:Math.sqrt(minimum),minimumPeakSpeedMps:120*Math.sqrt(minimum),candidateCounts:all.map(layer=>layer.length),fallbackFrames:frames.filter(f=>!f.result.ok).length});
 }
 const back=[],costs=[];
 for(let i=0;i<all.length;i++){
  const layer=all[i],prev=all[i-1],cost=[],link=[];
  for(const p of layer){let best=Infinity,index=-1;if(!prev)best=0;else for(let j=0;j<prev.length;j++){const d=dist2(p.root,prev[j].root);if(d>peakCap)continue;const val=costs[i-1][j]+velocityWeight*d;if(val<best){best=val;index=j;}}cost.push(best+p.unary);link.push(index);}
  costs.push(cost);back.push(link);
 }
 const last=costs.at(-1),minimumCost=Math.min(...last);if(!Number.isFinite(minimumCost))throw Error('no candidate path');let index=last.indexOf(minimumCost),out=[];
 for(let i=all.length-1;i>=0;i--){out[i]=all[i][index].pose;index=back[i][index];}
 return out;
}
export {planRootSequence};
