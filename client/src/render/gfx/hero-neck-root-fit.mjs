/** Neck-root only: source-welded geodesic falloff keeps the upper head intact.
 * No changes to the face source assets or skeletal transforms. */
export function neckRootFit(positions,indices,sourceMap,opening,radius=.06){
 const p=Array.from(positions),graph=new Map(),dist=new Map(),queue=[];
 for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
  const a=indices[i+j],b=indices[i+(j+1)%3],x=sourceMap[a],y=sourceMap[b];
  if(x===y)continue;
  const l=Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]);
  for(const [u,v] of [[x,y],[y,x]]){const row=graph.get(u)??new Map();row.set(v,Math.min(row.get(v)??Infinity,l));graph.set(u,row);}
 }
 for(const i of opening){const id=sourceMap[i];dist.set(id,0);queue.push([id,0]);}
 while(queue.length){queue.sort((a,b)=>b[1]-a[1]);const [id,v]=queue.pop();if(v!==dist.get(id)||v>=radius)continue;
  for(const [j,l] of graph.get(id)??[]){const n=v+l;if(n<radius&&n<(dist.get(j)??Infinity)){dist.set(j,n);queue.push([j,n]);}}
 }
 const out=p.slice();let changed=0,maxMove=0;
 for(let i=0;i<p.length;i+=3){const u=Math.max(0,1-(dist.get(sourceMap[i/3])??radius)/radius),w=u*u*(3-2*u);
  out[i]=p[i]*(1-.24*w);out[i+2]=p[i+2]+(-.004-p[i+2])*.20*w;
  const d=Math.hypot(out[i]-p[i],out[i+2]-p[i+2]);if(d>0)changed++;maxMove=Math.max(maxMove,d);
 }
 const width=a=>Math.max(...opening.map(i=>a[i*3]))-Math.min(...opening.map(i=>a[i*3]));
 return {positions:out,changed,maxMove,originalWidth:width(p),width:width(out)};
}
