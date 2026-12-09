// Presentation-only reprojection of existing MARINE effect triangles.
// Never creates contact events, never writes authoritative water or actor state.
export function alignWaterFx(mesh,source,visual,{offset=.018,maxLift=.12,tolerance=1e-6}={}){
 if(!mesh||!Array.isArray(mesh.positions)||!Array.isArray(mesh.alpha)||mesh.positions.length%9||mesh.alpha.length!==mesh.positions.length/3||![offset,maxLift,tolerance].every(Number.isFinite)||offset<=0||maxLift<0||tolerance<=0||typeof source!=='function'||typeof visual!=='function')throw Error('invalid water FX');
 const positions=[],alpha=[],stats={accepted:0,rejected:0,maxLiftM:0};
 for(let i=0;i<mesh.positions.length;i+=9){
  const out=[],a=mesh.alpha.slice(i/3,i/3+3);let valid=a.every(v=>Number.isFinite(v)&&v>=0&&v<=1),lift=0;
  const p=[0,3,6].map(k=>mesh.positions.slice(i+k,i+k+3));
  if(!p.flat().every(Number.isFinite))valid=false;
  if(valid)for(const [x,y,z] of p){
   const s=source(x,z),v=visual(x,z),delta=v&&s?v.surface-s.surface:NaN;
   if(!s||!v||!Number.isFinite(delta)||s.depth<=.07||v.depth<=.07||Math.abs(y-s.surface-offset)>tolerance||delta< -tolerance||delta>maxLift){valid=false;break;}
   // Visual geometry carries +.03m bias, which sampler strips. Restore it here.
   out.push(x,v.surface+.03+offset,z);lift=Math.max(lift,delta+.03);
  }
  // Verify projected edges and center remain wet; fail closed for invalid receivers.
  if(valid){const probes=[[0,1],[1,2],[2,0]].map(([a,b])=>[(p[a][0]+p[b][0])/2,(p[a][2]+p[b][2])/2]);probes.push([p.reduce((s,v)=>s+v[0],0)/3,p.reduce((s,v)=>s+v[2],0)/3]);
   for(const [x,z] of probes){const s=source(x,z),v=visual(x,z);if(!s||!v||s.depth<=.07||v.depth<=.07||!Number.isFinite(v.surface-s.surface)||v.surface-s.surface>maxLift||v.surface-s.surface< -tolerance){valid=false;break;}}
  }
  if(!valid){stats.rejected++;continue;}positions.push(...out);alpha.push(...a);stats.accepted++;stats.maxLiftM=Math.max(stats.maxLiftM,lift);
 }
 return {positions,alpha,stats};
}
