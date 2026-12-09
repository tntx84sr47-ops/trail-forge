// Independent denser sampled contact audit; no native collision claim.
export function auditFit(anchor,lods,fit,terrain,step=.004){
 if(!fit.accepted||!Number.isFinite(step)||step<=0)throw Error("audit input");
 let minGap=Infinity,samples=0,maxRadius=0;const rows=[];
 for(const ts of lods){let min=Infinity;for(const tri of ts){const t=tri.map(p=>fit.position.map((v,k)=>v+anchor.scale*p.reduce((s,q,j)=>s+q*fit.basis[j][k],0)));const n=Math.max(1,Math.ceil(Math.max(...[0,1,2].map(i=>Math.hypot(...t[i].map((v,k)=>v-t[(i+1)%3][k]))))/step));if(n>256)throw Error("audit cap");for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const a=i/n,b=j/n,c=1-a-b,p=[0,1,2].map(k=>t[0][k]*a+t[1][k]*b+t[2][k]*c);const gap=p[1]-terrain.height(p[0],p[2]);min=Math.min(min,gap);maxRadius=Math.max(maxRadius,Math.hypot(p[0]-anchor.x,p[2]-anchor.z));samples++}}rows.push(min);minGap=Math.min(minGap,min)}
 return {minGap,samples,maxRadius,lodMinGaps:rows};
}
