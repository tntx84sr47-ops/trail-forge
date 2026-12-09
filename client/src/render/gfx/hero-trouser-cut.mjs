import {waistRadii,WAIST} from './hero-waist-fit.mjs';
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
/** Extract the existing region-0 connected source; no new source assets.
 * Weld topology by source ID for boundary classification, retain UV duplicates. */
export function trouserCut(data,tailoring,build=.5){
 const remap=new Map(),positions=[],uv=[],indices=[],sourceIds=[],skinIndices=[],skinWeights=[],shade=[],edges=new Map(),rep=new Map();
 for(let i=0;i<data.indices.length;i+=3){
  const tri=data.indices.slice(i,i+3);if(!tri.every(v=>data.region[v]===0))continue;
  for(let j=0;j<3;j++){
   const v=tri[j],a=data.sourceIds[v],b=data.sourceIds[tri[(j+1)%3]],key=a<b?a+':'+b:b+':'+a;
   edges.set(key,(edges.get(key)||0)+1);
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
 const top=new Set(waist),r=waistRadii(build),rx=r.x-.007,rz=r.z-.007,target=.92+WAIST.trouserTop;
 const w=.88+Math.max(0,Math.min(1,build))*.30;
 const ids=[0,-1,-1,-1,-1,1,2,3,4];
 for(let i=0;i<sourceIds.length;i++){
  let [x,y,z]=positions.slice(i*3,i*3+3);const f=smooth((y-.77)/.165);
  // Keep lower legs in source metres, lift the upper waist only.
  x*=1+(w/1.03-1)*smooth((y-.55)/.28);
  if(top.has(sourceIds[i])){const a=Math.atan2(z/.15,x/.187);x=rx*Math.cos(a);z=rz*Math.sin(a);y=target;}
  else{y+=.092*f;const q=smooth((y-.91)/.12);x*=1+(.94-1)*q;z*=1+(.90-1)*q;}
  positions.splice(i*3,3,x,y,z);
  const mix=top.has(sourceIds[i])?1:smooth((y-.89)/.13),acc=[mix,0,0,0,0];
  for(let j=0;j<4;j++){const k=ids[skinIndices[i*4+j]],v=skinWeights[i*4+j];if(v>0&&(k===undefined||k<0))return null;if(k>=0)acc[k]+=v*(1-mix);}
  const ranked=acc.map((v,k)=>[k,v]).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ranked.reduce((s,p)=>s+p[1],0);if(sum<=0)return null;
  for(let j=0;j<4;j++){skinIndices[i*4+j]=ranked[j][0];skinWeights[i*4+j]=ranked[j][1]/sum;}
 }
 return {positions,uv,indices,sourceIds,skinIndices,skinWeights,shade,loops,waist:[...waist],target,rx,rz};
}
