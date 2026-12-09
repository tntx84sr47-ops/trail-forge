// Offline tolerance-aware triangle SAT. Not a continuous-time or exact-predicate certificate.
export function triangleContact(a,b,eps=1e-8){
 if(!Number.isFinite(eps)||eps<=0||![a,b].every(t=>Array.isArray(t)&&t.length===3&&t.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))))throw Error('invalid triangle or tolerance');
 const sub=(x,y)=>x.map((v,i)=>v-y[i]),dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0),cross=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],norm=x=>Math.hypot(...x),unit=x=>{const l=norm(x);return l>0?x.map(v=>v/l):[0,0,0]},edges=t=>t.map((p,i)=>sub(t[(i+1)%3],p));
 const ea=edges(a),eb=edges(b),ra=cross(ea[0],ea[1]),rb=cross(eb[0],eb[1]);
 if(norm(ra)<=eps*Math.max(...ea.map(norm))||norm(rb)<=eps*Math.max(...eb.map(norm)))return 'degenerate';
 const na=unit(ra),nb=unit(rb),ua=ea.map(unit),ub=eb.map(unit);
 // Translate before projection to reduce cancellation under a common offset.
 const aa=a.map(p=>sub(p,a[0])),bb=b.map(p=>sub(p,a[0]));
 const margin=ax=>{const u=unit(ax),p=aa.map(v=>dot(v,u)),q=bb.map(v=>dot(v,u));return Math.min(Math.max(...p),Math.max(...q))-Math.max(Math.min(...p),Math.min(...q));};
 const coplanar=norm(cross(na,nb))<=1e-7&&bb.every(p=>Math.abs(dot(p,na))<=eps)&&aa.every(p=>Math.abs(dot(sub(p,bb[0]),nb))<=eps);
 if(coplanar){
  const m=[...ua,...ub].map(e=>margin(cross(na,e)));
  if(m.some(v=>v< -eps))return 'none';
  return m.some(v=>v<=eps)?'coplanar-boundary':'coplanar-area';
 }
 const axes=[na,nb,...ua.flatMap(e=>ub.map(f=>cross(e,f)))].filter(x=>norm(x)>1e-12);
 return axes.some(x=>margin(x)< -eps)?'none':'noncoplanar-contact';
}
