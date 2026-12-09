// Sampled adjacent normal reversal proxy, not an intersection certificate.
export function adjacentAudit(head,weights,{areaFloor=1e-12,foldCos=-.95}={}){
 if(weights.length!==head.d.length||weights.some(w=>!Number.isFinite(w)||w<0||w>1)||!(areaFloor>0)||!(foldCos>=-1&&foldCos<0))throw Error('invalid audit input');
 const map=new Map(),ids=[],p=[];for(let i=0;i<head.p.length;i+=3){const v=head.p.slice(i,i+3),k=v.join(',');if(!map.has(k))map.set(k,map.size);ids.push(map.get(k));p.push(v.map((x,j)=>x+head.d.reduce((s,d,k)=>s+d[i+j]*weights[k],0)));}
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const edges=new Map(),normals=[],degenerate=[];for(let f=0;f<head.ix.length/3;f++){const t=head.ix.slice(3*f,3*f+3),v=t.map(i=>p[i]),n=cross(sub(v[1],v[0]),sub(v[2],v[0])),l=Math.hypot(...n);normals.push(l>areaFloor?n.map(x=>x/l):null);if(l<=areaFloor)degenerate.push(f);for(let j=0;j<3;j++){const a=ids[t[j]],b=ids[t[(j+1)%3]],k=Math.min(a,b)+':'+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);edges.get(k).push({f,dir:a<b?1:-1});}}
 const folded=new Set(),orientation=[],nonmanifold=[];let boundary=0,manifold=0,minCos=1;for(const [k,e] of edges){if(e.length===1){boundary++;continue;}if(e.length!==2){nonmanifold.push(k);continue;}manifold++;if(e[0].dir===e[1].dir){orientation.push(k);continue;}const a=normals[e[0].f],b=normals[e[1].f];if(!a||!b)continue;const c=dot(a,b);minCos=Math.min(minCos,c);if(c<=foldCos)folded.add(k);}
 return {manifold,boundary,nonmanifold,orientation,degenerate,folded,minCos};
}
