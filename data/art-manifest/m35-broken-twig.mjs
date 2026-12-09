// V11d.4 small broken litter twigs, independent of large deadwood and living-root tasks. Branches overlap; not fused.
export function brokenTwig(seed=42,lod=0){
 if(!Number.isSafeInteger(seed)||![0,1,2].includes(lod))throw Error("invalid twig");
 const sides=[12,8,4][lod],rings=[12,7,4][lod],phase=((seed>>>0)%997)/997*Math.PI*2,positions=[],normals=[],uv=[],colors=[],indices=[],barkIndices=[],cutIndices=[],logical=[],seams=[],parts=[];
 const sub=(a,b)=>a.map((x,j)=>x-b[j]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0),unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("zero frame");return a.map(x=>x/l)},tau=2*Math.PI;
 let nextLogical=0;
 const add=(p,n,c,u,v,l)=>{const i=positions.length/3;positions.push(...p);normals.push(...n);colors.push(...c);uv.push(u,v);logical.push(l);return i};
 const main=t=>[(t-.5)*.22,.012+.009*Math.sin(Math.PI*t)+.006*t,.020*Math.sin(t*4.5+phase)*Math.sin(Math.PI*t)];
 function tube(center,rad,count,offset,broken){
 const start=positions.length/3,firstLogical=nextLogical,frames=[],ringIds=[],radii=[],arc=[0];
 for(let i=0;i<count;i++){const t=i/(count-1),p=center(t),d=unit(sub(center(Math.min(1,t+.001)),center(Math.max(0,t-.001)))),r=unit(cross(d,[0,1,0])),u=cross(d,r);frames.push({p,d,r,u});if(i)arc.push(arc.at(-1)+Math.hypot(...sub(p,frames[i-1].p)));}
 for(let i=0;i<count;i++){const t=i/(count-1),{p,d,r,u}=frames[i],ids=[];for(let k=0;k<=sides;k++){const a=tau*(k%sides)/sides,n=r.map((x,j)=>x*Math.cos(a)+u[j]*Math.sin(a)),ridge=1+.12*Math.sin(3*a+phase+offset+t*4)+.07*Math.cos(5*a-t*8),scar=Math.exp(-(((t-.69)*8)**2))*Math.max(0,Math.cos(a-phase-offset))**8,rr=rad*(1-.63*t)*ridge*(1-.19*scar),jag=broken&&i===count-1?rad*(.48*Math.sin(3*a+phase)+.22*Math.cos(5*a)):0;
 const pos=p.map((x,j)=>x+rr*n[j]+jag*d[j]);const gain=.82+.16*Math.sin(a*3+t*8+phase);ids.push(add(pos,n,[.23*gain,.125*gain,.061*gain],k/sides,arc[i]/.085,nextLogical+k%sides));}nextLogical+=sides;ringIds.push(ids);seams.push([ids[0],ids.at(-1)]);radii.push(rad*(1-.63*t));}
 const sideStart=barkIndices.length;for(let i=0;i<count-1;i++)for(let k=0;k<sides;k++){const a=ringIds[i][k],b=ringIds[i][k+1],c=ringIds[i+1][k],d=ringIds[i+1][k+1];barkIndices.push(a,b,c,b,d,c)}
 for(const end of [0,1]){const i=end?count-1:0,{p,d}=frames[i],N=d.map(x=>x*(end?1:-1)),ring=ringIds[i],rim=[];
 const mid=add(p.map((x,j)=>x+(broken&&end?rad*.12*d[j]:0)),N,[.38,.24,.12],.5,.5,nextLogical++);
 for(let k=0;k<sides;k++){const id=ring[k],a=tau*k/sides;rim.push(add(positions.slice(id*3,id*3+3),N,[.38,.24,.12],.5+.48*Math.cos(a),.5+.48*Math.sin(a)*(end?1:-1),logical[id]))}
 for(let k=0;k<sides;k++)cutIndices.push(mid,...(end?[rim[k],rim[(k+1)%sides]]:[rim[(k+1)%sides],rim[k]]));
 }
 // Area-weighted side normals, sharing the repeat seam but not hard endgrain borders.
 const acc=new Map();for(let i=sideStart;i<barkIndices.length;i+=3){const ids=barkIndices.slice(i,i+3),[a,b,c]=ids.map(id=>positions.slice(id*3,id*3+3)),n=cross(sub(b,a),sub(c,a));for(const id of ids){const l=logical[id],v=acc.get(l)??[0,0,0];acc.set(l,v.map((x,j)=>x+n[j]))}}
 for(const ids of ringIds)for(const id of ids)normals.splice(id*3,3,...unit(acc.get(logical[id])));
 parts.push({firstLogical,logicalCount:nextLogical-firstLogical,startVertex:start,vertexCount:positions.length/3-start,base:center(0),tip:center(1),rad,broken});
 }
 tube(main,.009,rings,0,true);
 const count=[2,1,0][lod];
 for(let j=0;j<count;j++){const at=.40+.30*j,b=main(at),sign=j%2?-1:1,len=.052+.012*Math.sin(phase+j),center=t=>[b[0]+len*.62*t,b[1]+.012*t+.004*Math.sin(Math.PI*t),b[2]+sign*len*t*(.8+.2*t)];tube(center,.0042-j*.0006,[7,4,3][lod],j+1,true)}
 indices.push(...barkIndices,...cutIndices);return {positions,normals,uv,colors,indices,barkIndices,cutIndices,logical,seams,parts,seed,lod};
}
export function auditBrokenTwig(m){
 const p=i=>m.positions.slice(i*3,i*3+3),sub=(a,b)=>a.map((v,j)=>v-b[j]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0),edges=new Map();let checks=0,volume=0;
 const ok=(v,msg)=>{checks++;if(!v)throw Error(msg)};
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(p),N=cross(sub(b,a),sub(c,a));ok(Math.hypot(...N)>1e-10,"degenerate");volume+=dot(a,cross(b,c))/6;for(let k=0;k<3;k++){const x=m.logical[ids[k]],y=m.logical[ids[(k+1)%3]],key=[Math.min(x,y),Math.max(x,y)].join(",");if(!edges.has(key))edges.set(key,[]);edges.get(key).push(x<y?1:-1)}}
 for(const v of edges.values())ok(v.length===2&&v[0]+v[1]===0,"edge winding");
 for(let i=0;i<m.positions.length/3;i++){ok(p(i).every(Number.isFinite),"position");ok(Math.abs(Math.hypot(...m.normals.slice(i*3,i*3+3))-1)<1e-9,"normal")}
 for(const [a,b] of m.seams){ok(p(a).every((v,j)=>v===p(b)[j]),"seam pos");ok(m.normals.slice(a*3,a*3+3).every((v,j)=>v===m.normals[b*3+j]),"seam normal");ok(m.uv[b*2]-m.uv[a*2]===1,"seam phase")}
 ok(volume>0,"orientation");return {checks,triangles:m.indices.length/3,vertices:m.positions.length/3,branches:m.parts.length-1,volume};
}
