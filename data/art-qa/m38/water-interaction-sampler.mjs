// Offline point sampler for the pinned review meshes, not a gameplay water authority.
export function createWaterSampler(result,{cell=2,epsilon=1e-9}={}){
 if(!Number.isFinite(cell)||cell<=0||!Number.isFinite(epsilon)||epsilon<=0)throw Error('invalid sampler options');
 const grid=new Map();
 for(const kind of ['lake','rivers']){
  const m=result[kind],n=m.p.length/3;if(n%3||m.depth.length!==n||m.flow.length!==2*n)throw Error('mesh layout');
  for(let i=0;i<n;i+=3){
   const v=[i,i+1,i+2].map(j=>[m.p[3*j],m.p[3*j+2],m.p[3*j+1]-.03,m.depth[j],m.flow[2*j],m.flow[2*j+1]]);
   const [a,b,c]=v;if(!v.flat().every(Number.isFinite))throw Error('nonfinite water');
   const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(det)<=epsilon)throw Error('degenerate water triangle');
   const row={kind,v,det};
   for(let z=Math.floor(Math.min(...v.map(q=>q[1]))/cell);z<=Math.floor(Math.max(...v.map(q=>q[1]))/cell);z++)for(let x=Math.floor(Math.min(...v.map(q=>q[0]))/cell);x<=Math.floor(Math.max(...v.map(q=>q[0]))/cell);x++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(row);}
  }
 }
 return function sample(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('invalid sample coordinate');
  const rows=grid.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];let best=null;
  for(const {kind,v,det} of rows){const [a,b,c]=v,dx=x-a[0],dz=z-a[1],u=(dx*(c[1]-a[1])-dz*(c[0]-a[0]))/det,w=((b[0]-a[0])*dz-(b[1]-a[1])*dx)/det;
   if(u< -epsilon||w< -epsilon||u+w>1+epsilon)continue;
   const s=[2,3,4,5].map(k=>a[k]+u*(b[k]-a[k])+w*(c[k]-a[k]));
   // Deterministic lake-first/source-order tie break; interior overlap is audited elsewhere.
   if(!best)best={kind,surface:s[0],depth:s[1],flow:s.slice(2),ground:s[0]-s[1]};
  }
  return best;
 };
}
// A visual mask only: no extra mesh, no particles, no physical current speed.
// World-space phase deliberately avoids independently advecting by discontinuous flow vectors.
export function shorelineFoam({x,z,time,depth,flowMagnitude=0,rain=0,footprint=0}){
 if(![x,z,time,depth,flowMagnitude,rain,footprint].every(Number.isFinite)||depth<0||flowMagnitude<0||rain<0||rain>1||footprint<0)throw Error('invalid foam inputs');
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const shore=1-smooth((depth-.05)/.30),strength=.22+.78*smooth((flowMagnitude-.05)/.85);
 const band=(w,kx,kz,s,p)=>{const f=1-smooth((footprint/w-.22)/.33);return f*Math.sin(2*Math.PI*(kx*x+kz*z)/w-time*s+p);};
 const texture=.5+.28*band(.65,.8,.6,1.7,.3)+.16*band(.24,-.6,.8,2.3,1.2);
 return {coverage:clamp(shore*(strength*(.35+.65*texture)+rain*.12)),eligibility:shore,texture};
}
