// Conservative endpoint collapse; original surviving normals and skin weights retained.
export function simplifyFauna(mesh,{ratio=.65,canAccept=()=>true}={}){
 if(!(ratio>=.25&&ratio<=.9))throw Error("ratio");
 const P=mesh.positions,N=P.length/3,F=Array.from({length:mesh.indices.length/3},(_,i)=>mesh.indices.slice(i*3,i*3+3)),target=Math.ceil(F.length*ratio),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],p=i=>P.slice(i*3,i*3+3),normal=f=>cross(sub(p(f[1]),p(f[0])),sub(p(f[2]),p(f[0]))),dominant=i=>mesh.joints[i*4],skin=i=>new Map(Array.from({length:4},(_,k)=>[mesh.joints[i*4+k],mesh.weights[i*4+k]]).filter(x=>x[1]>0)),skinDiff=(a,b)=>{let u=skin(a),v=skin(b);return [...new Set([...u.keys(),...v.keys()])].reduce((s,j)=>s+Math.abs((u.get(j)??0)-(v.get(j)??0)),0);};
 const extent=[0,1,2].map(k=>Math.max(...P.filter((_,i)=>i%3===k))-Math.min(...P.filter((_,i)=>i%3===k))),scale=Math.max(...extent);let count=F.length,collapses=0,rejections=0;
 const important=i=>{const [x,y,z]=p(i);return y<.035*scale?10:z>(mesh.kind==="deer"?.62:mesh.kind==="boar"?.53:.215)?4:z<(mesh.kind==="raccoon"?-.24:-.55)?3:1;};
 while(count>target){const edges=new Map(),near=Array.from({length:N},()=>new Set()),incident=Array.from({length:N},()=>[]);
 for(let t=0;t<F.length;t++){const f=F[t];if(!f)continue;for(let k=0;k<3;k++){let a=f[k],b=f[(k+1)%3];incident[a].push(t);near[a].add(b);near[b].add(a);let key=Math.min(a,b)+":"+Math.max(a,b);if(!edges.has(key))edges.set(key,{a:Math.min(a,b),b:Math.max(a,b),faces:[]});edges.get(key).faces.push(t);}}
 const candidates=[];for(const e of edges.values()){const {a,b,faces}=e;if(faces.length!==2||dominant(a)!==dominant(b)||skinDiff(a,b)>.45)continue;const common=[...near[a]].filter(i=>near[b].has(i));if(common.length!==2||near[a].size<=3||near[b].size<=3)continue;const len=dot(sub(p(a),p(b)),sub(p(a),p(b))),cost=len*(1+skinDiff(a,b)*5);for(const [keep,drop] of [[a,b],[b,a]]){if(p(drop)[1]<.035*scale||mesh.kind==="boar"&&p(drop)[2]>.72&&p(drop)[1]<.55)continue;let q=cost*important(drop);for(const t of incident[drop]){if(faces.includes(t))continue;const f=F[t],n=normal(f),v=normal(f.map(i=>i===drop?keep:i)),nl=Math.hypot(...n),vl=Math.hypot(...v);if(vl<1e-10||dot(n,v)/(nl*vl)<.72){q=Infinity;break;}q+=.015*dot(sub(n,v),sub(n,v))/Math.max(nl,1e-9);}
 if(Number.isFinite(q))candidates.push({keep,drop,cost:q,faces});}}
 if(!candidates.length)break;candidates.sort((a,b)=>a.cost-b.cost||a.keep-b.keep||a.drop-b.drop);let accepted=false;
 for(const {keep,drop,faces} of candidates){const changed=incident[drop].map(t=>[t,F[t]]);for(const [t,f] of changed)F[t]=faces.includes(t)?null:f.map(i=>i===drop?keep:i);
 if(canAccept(F,changed.map(x=>x[0]))){count-=2;collapses++;accepted=true;break;}for(const [t,f] of changed)F[t]=f;rejections++;}
 if(!accepted)break;
 }
 const used=[...new Set(F.filter(Boolean).flat())].sort((a,b)=>a-b),map=new Map(used.map((i,j)=>[i,j])),indices=F.filter(Boolean).flat().map(i=>map.get(i)),positions=used.flatMap(p);
 const parts=mesh.parts?.map(q=>({...q,start:F.slice(0,q.start).filter(Boolean).length,count:F.slice(q.start,q.start+q.count).filter(Boolean).length}));
 return {...mesh,tier:"far",positions,normals:used.flatMap(i=>mesh.normals.slice(i*3,i*3+3)),indices,colors:used.flatMap(i=>mesh.colors.slice(i*3,i*3+3)),joints:used.flatMap(i=>mesh.joints.slice(i*4,i*4+4)),weights:used.flatMap(i=>mesh.weights.slice(i*4,i*4+4)),parts,sourceVertices:used,collapses,rejections,sourceTriangles:mesh.indices.length/3};
}
