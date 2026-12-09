// V11d.1 original weathered closed-shell limestone candidate. No runtime or placement edits.
export function weatheredStone(seed=42,lod=0,style="fractured"){
 if(!Number.isSafeInteger(seed)||![0,1,2].includes(lod)||!["fractured","rounded","layered"].includes(style))throw Error("invalid stone");
 const sides=[24,12,6][lod],rings=[10,5,2][lod],tau=2*Math.PI,phase=((seed>>>0)%997)/997*tau,positions=[],uv=[],indices=[],seams=[],logical=[];
 const hash=(x,y)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
 const profile=(a,t)=>{
 const s=Math.sin(Math.PI*t),co=Math.cos(a),si=Math.sin(a),broad=1+.085*Math.sin(3*a+phase)+.055*Math.cos(5*a-phase+t*4),chip=Math.max(0,Math.cos(a-phase-.5))**12*Math.exp(-(((t-.69)*5)**2));
 const strata=Math.sin(t*23+Math.sin(a*2+phase)*1.2),rough=style==="rounded"?.025:.055;
 const r=broad*(1+rough*Math.sin(9*a+phase)*s*Math.cos(t*17+phase))-(style==="fractured"?.20:.06)*chip+(style==="layered"?.055:.012)*strata;
 const power=style==="rounded"?.75:.54,rad=t===0||t===1?0:s**power;
 const x=.075*rad*r*Math.sign(co)*Math.abs(co)**(style==="rounded"?.95:.78)+.009*t*Math.sin(phase),z=.056*rad*r*Math.sign(si)*Math.abs(si)**(style==="rounded"?.95:.83)+.005*t*Math.cos(phase);
 const y=.055*t+.004*s*Math.sin(3*a+phase)*(style==="layered"?1.3:1)+.002*s*Math.cos(7*a-t*9);
 return [x,Math.max(0,y),z];
 };
 function add(p,u,v,id){const i=positions.length/3;positions.push(...p);uv.push(u,v);logical.push(id);return i}
 for(let j=1;j<=rings;j++){const t=j/(rings+1),base=positions.length/3;for(let k=0;k<=sides;k++)add(profile(tau*(k%sides)/sides,t),k/sides,t,(j-1)*sides+k%sides);seams.push([base,base+sides])}
 for(let j=0;j<rings-1;j++)for(let k=0;k<sides;k++){const a=j*(sides+1)+k,b=a+1,c=a+sides+1,d=c+1;indices.push(a,c,b,b,c,d)}
 for(let k=0;k<sides;k++){const bottom=add(profile(0,0),(k+.5)/sides,0,rings*sides),top=add(profile(0,1),(k+.5)/sides,1,rings*sides+1),a=(rings-1)*(sides+1)+k;indices.push(bottom,k,k+1,top,a+1,a)}
 const dims=[.15,.055,.112],min=[0,1,2].map(j=>Math.min(...positions.filter((_,i)=>i%3===j))),max=[0,1,2].map(j=>Math.max(...positions.filter((_,i)=>i%3===j)));
 for(let i=0;i<positions.length;i++){const j=i%3;positions[i]=(positions[i]-min[j])/(max[j]-min[j])*dims[j]-(j===1?0:dims[j]/2)}
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,j)=>v-b[j]),dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0),unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("degenerate vector");return a.map(v=>v/l)},p=i=>positions.slice(i*3,i*3+3);
 let volume=0;for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3).map(p);volume+=dot(a,cross(b,c))/6}
 if(volume<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 const accum=Array.from({length:rings*sides+2},()=>[0,0,0]);
 for(let i=0;i<indices.length;i+=3){const ids=indices.slice(i,i+3),[a,b,c]=ids.map(p),N=cross(sub(b,a),sub(c,a));if(Math.hypot(...N)<1e-10)throw Error("degenerate face");for(const id of ids)for(let j=0;j<3;j++)accum[logical[id]][j]+=N[j]}
 const normals=logical.flatMap(id=>unit(accum[id])),colors=logical.flatMap(id=>{const f=.88+.18*hash(id,5);return [.36*f,.33*f,.28*f]});
 return {positions,uv,indices,normals,colors,seams,logical,style,lod,seed};
}
export function auditWeatheredStone(m){
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,j)=>v-b[j]),dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0),p=i=>m.positions.slice(i*3,i*3+3),edges=new Map();let checks=0,volume=0,minArea=Infinity;
 const ok=(v,msg)=>{checks++;if(!v)throw Error(msg)};
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(p),area=Math.hypot(...cross(sub(b,a),sub(c,a)))/2;minArea=Math.min(area,minArea);ok(area>1e-10,"degenerate face");volume+=dot(a,cross(b,c))/6;for(let k=0;k<3;k++){const x=m.logical[ids[k]],y=m.logical[ids[(k+1)%3]],key=[Math.min(x,y),Math.max(x,y)].join(",");if(!edges.has(key))edges.set(key,[]);edges.get(key).push(x<y?1:-1)}}
 for(const v of edges.values())ok(v.length===2&&v[0]+v[1]===0,"nonmanifold edge or winding");
 for(let i=0;i<m.positions.length/3;i++){ok(p(i).every(Number.isFinite),"position");ok(Math.abs(Math.hypot(...m.normals.slice(i*3,i*3+3))-1)<1e-10,"normal");ok(m.uv.slice(i*2,i*2+2).every(v=>v>=0&&v<=1),"UV")}
 for(const [a,b] of m.seams){ok(p(a).every((v,j)=>v===p(b)[j]),"seam position");ok(m.normals.slice(a*3,a*3+3).every((v,j)=>v===m.normals[b*3+j]),"seam normal");ok(m.uv[b*2]-m.uv[a*2]===1,"seam phase")}
 ok(volume>0,"orientation");ok(Math.min(...m.positions.filter((_,i)=>i%3===1))===0,"ground anchor");
 return {checks,triangles:m.indices.length/3,vertices:m.positions.length/3,volume,minArea};
}
