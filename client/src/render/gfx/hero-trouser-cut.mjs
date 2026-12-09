import {waistRadii,WAIST} from './hero-waist-fit.mjs';
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
/** Extract the existing region-0 connected source; no new source assets.
 * Weld topology by source ID for boundary classification, retain UV duplicates. */
export function trouserCut(data,tailoring,build=.5){
 const remap=new Map(),positions=[],uv=[],indices=[],sourceIds=[],skinIndices=[],skinWeights=[],shade=[],edges=new Map(),directed=new Map(),rep=new Map();
 for(let i=0;i<data.indices.length;i+=3){
  const tri=data.indices.slice(i,i+3);if(!tri.every(v=>data.region[v]===0))continue;
  for(let j=0;j<3;j++){
   const v=tri[j],a=data.sourceIds[v],b=data.sourceIds[tri[(j+1)%3]],key=a<b?a+':'+b:b+':'+a;
   edges.set(key,(edges.get(key)||0)+1);directed.set(key,[a,b]);
   if(!remap.has(v)){const k=positions.length/3;remap.set(v,k);positions.push(...tailoring.positions.slice(v*3,v*3+3));uv.push(...data.uv.slice(v*2,v*2+2));sourceIds.push(a);rep.set(a,k);shade.push(tailoring.shade[v]);skinIndices.push(...data.skinIndices.slice(v*4,v*4+4));skinWeights.push(...data.skinWeights.slice(v*4,v*4+4));}
   indices.push(remap.get(v));
  }
 }
 const adj=new Map();
 for(const [key,n] of edges){if(n>2)return null;if(n===1){const [a,b]=key.split(':').map(Number);if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);}}
 if([...adj.values()].some(x=>x.length!==2))return null;
 const seen=new Set(),loops=[];
 for(const start of adj.keys())if(!seen.has(start)){const loop=[];let at=start,prev=-1;do{if(seen.has(at))return null;seen.add(at);loop.push(at);const next=adj.get(at).find(v=>v!==prev);prev=at;at=next;}while(at!==start);loops.push(loop);}
 const waist=loops.find(l=>l.every(v=>positions[rep.get(v)*3+1]>.8));if(loops.length!==3||!waist||waist.length<12)return null;
 // Keep the original trousers unwarped vertically. Extend the irregular
 // source waist with a separate welded band instead of flattening source faces.
 const r=waistRadii(build),rx=r.x-.007,rz=r.z-.007,target=.92+WAIST.trouserTop;
 const w=.88+Math.max(0,Math.min(1,build))*.30,ids=[0,-1,-1,-1,-1,1,2,3,4];
 for(let i=0;i<sourceIds.length;i++){
  const y=positions[i*3+1];positions[i*3]*=1+(w/1.03-1)*smooth((y-.55)/.28);
  // Source cuffs were designed for a different shoe; pull them inside the
  // existing boot shaft (.1m foot anchor + .185m shaft) with a monotone warp.
  const cuff=1-smooth((y-.14)/.12),side=positions[i*3]<0?-1:1;
  positions[i*3]=side*.1+(positions[i*3]-side*.1)*(1-.14*cuff);
  positions[i*3+2]*=1-.14*cuff;
  positions[i*3+1]+=.16*(1-smooth((y-.058)/.342));
  let sum=0;for(let j=0;j<4;j++){const k=ids[skinIndices[i*4+j]],v=skinWeights[i*4+j];if(v>0&&(k===undefined||k<0))return null;skinIndices[i*4+j]=Math.max(0,k??0);sum+=v;}
  if(sum<=0)return null;for(let j=0;j<4;j++)skinWeights[i*4+j]/=sum;
 }
 const pair=waist[0]<waist[1]?waist[0]+':'+waist[1]:waist[1]+':'+waist[0];
 if(directed.get(pair)[0]!==waist[0])waist.reverse();
 const n=waist.length,rest=waist.map(id=>positions.slice(rep.get(id)*3,rep.get(id)*3+3)),lengths=[0];
 for(let j=1;j<=n;j++)lengths.push(lengths[j-1]+Math.hypot(...rest[j%n].map((v,k)=>v-rest[j-1][k])));
 const start=Math.atan2(rest[0][2]/.15,rest[0][0]/.187),area=rest.reduce((s,p,j)=>{const q=rest[(j+1)%n];return s+p[0]*q[2]-q[0]*p[2];},0),sign=area>=0?1:-1;
 const offset=positions.length/3,nextID=Math.max(...data.sourceIds)+1,steps=4,waistTop=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,b=smooth(t);
  for(let j=0;j<=n;j++){
   const k=j%n,p=rest[k],a=start+sign*2*Math.PI*lengths[k]/lengths[n],x=p[0]*(1-b)+rx*Math.cos(a)*b,z=p[2]*(1-b)+rz*Math.sin(a)*b,y=p[1]+(target-p[1])*t;
   positions.push(x,y,z);uv.push(lengths[j]/lengths[n],t*.12);
   const id=i===0?waist[k]:nextID+(i-1)*n+k;sourceIds.push(id);if(i===steps&&j<n)waistTop.push(id);
   const src=rep.get(waist[k]),acc=[b,0,0,0,0];for(let l=0;l<4;l++)acc[skinIndices[src*4+l]]+=skinWeights[src*4+l]*(1-b);
   const ranked=acc.map((v,k)=>[k,v]).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ranked.reduce((s,p)=>s+p[1],0);for(const [id,w] of ranked){skinIndices.push(id);skinWeights.push(w/sum);}
   shade.push(shade[src]*(1-b)+.96*b);

  }
 }
 // Pick the diagonal with the strongest outward face normals. The boundary
 // ordering remains unchanged, including the irregular source waist edge.
 const score=tri=>{const p=tri.map(j=>positions.slice(j*3,j*3+3)),u=p[1].map((v,k)=>v-p[0][k]),v=p[2].map((v,k)=>v-p[0][k]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],c=p.reduce((a,q)=>[a[0]+q[0],a[1]+q[2]],[0,0]);return (normal[0]*c[0]+normal[2]*c[1])/Math.max(1e-12,Math.hypot(...normal)*Math.hypot(...c));};
 for(let i=0;i<steps;i++)for(let j=0;j<n;j++){const q=offset+i*(n+1)+j,first=[[q+1,q,q+n+1],[q+1,q+n+1,q+n+2]],second=[[q+1,q,q+n+2],[q,q+n+1,q+n+2]];indices.push(...(Math.min(...first.map(score))>=Math.min(...second.map(score))?first:second).flat());}
 return {positions,uv,indices,sourceIds,skinIndices,skinWeights,shade,loops,waist:waistTop,target,rx,rz,sourceVertexCount:offset};
}
