/** Fit trouser cuffs inside the existing boot shaft; no movement of foot or gear pivots. */
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function cuffWeight(y){return 1-smooth((y+.70)/.12);}
export function segmentedCuffPoint(x,y,z){const m=1-smooth((y+.70)/.14),r=Math.hypot(x,z),s=r>1e-9?1+(Math.min(1,.047/r)-1)*m:1;return [x*s,y+.125*(1-smooth((y+.785)/.29)),z*s];}
/** Continuous mesh foot indices 5/6 follow existing ankle pivots. Preserve
 * the source five-bone data and topological weld; use a smooth radial tuck. */
export function connectedCuffFit(cut){
 const positions=cut.positions.slice(),skinIndices=cut.skinIndices.slice(),skinWeights=cut.skinWeights.slice();
 for(let i=0;i<cut.sourceIds.length;i++){
  const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2],side=x<0?-1:1,center=side*.1;
  const m=1-smooth((y-.270)/.105),r=Math.hypot(x-center,z),s=r>1e-9?1+(Math.min(1,.047/r)-1)*m:1;
  positions[i*3]=center+(x-center)*s;positions[i*3+2]=z*s;
  if(m<=0)continue;
  const acc=Array(7).fill(0);for(let j=0;j<4;j++)acc[skinIndices[i*4+j]]+=skinWeights[i*4+j]*(1-m);acc[side>0?5:6]+=m;
  const ranked=acc.map((w,k)=>[k,w]).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ranked.reduce((s,p)=>s+p[1],0);
  for(let j=0;j<4;j++){skinIndices[i*4+j]=ranked[j][0];skinWeights[i*4+j]=ranked[j][1]/sum;}
 }
 return {...cut,positions,skinIndices,skinWeights};
}
