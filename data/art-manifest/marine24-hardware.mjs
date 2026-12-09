// MARINE-24 optional sculpted fittings; baseline hull and authoritative sockets preserved.
export function marine24Hardware(mesh){
 if(!mesh.sockets?.oarL||!mesh.sockets?.oarR)return mesh;
 const P=[],N=[],C=[],U=[],tags={};let tag="";
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const wood=[.19,.095,.038],iron=[.10,.11,.115],near=mesh.lod==="near";
 function triangle(a,b,c,color){const v=cross(sub(b,a),sub(c,a)),d=Math.hypot(...v);if(d<1e-10)throw Error("degenerate fitting");for(const p of [a,b,c]){P.push(...p);N.push(...v.map(x=>x/d));C.push(...color);U.push(p[0],p[2]);}tags[tag]=(tags[tag]||0)+1;}
 // Closed axisymmetric forged parts. Rings ordered along +axis; circular basis right-handed.
 function turned(origin,axis,rings,K,color){
  const u=axis===0?[0,1,0]:[0,0,1],v=axis===0?[0,0,1]:[1,0,0],a=axis===0?[1,0,0]:[0,1,0];
  const points=rings.map(([height,r])=>Array.from({length:K},(_,j)=>origin.map((x,i)=>x+a[i]*height+r*(u[i]*Math.cos(j*2*Math.PI/K)+v[i]*Math.sin(j*2*Math.PI/K)))));
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<K;j++){let k=(j+1)%K;triangle(points[i][j],points[i][k],points[i+1][k],color);triangle(points[i][j],points[i+1][k],points[i+1][j],color);}
  for(const i of [0,rings.length-1]){const center=origin.map((x,j)=>x+a[j]*rings[i][0]);for(let j=0;j<K;j++){let k=(j+1)%K;if(i===0)triangle(center,points[i][k],points[i][j],color);else triangle(center,points[i][j],points[i][k],color);}}
 }
 // Chamfered rectangular shoe, axis Y. Bevels explicit; flat deck contact.
 function shoe([x,y,z],w,l,h,bevel,color){const poly=[[-w/2+bevel,-l/2],[w/2-bevel,-l/2],[w/2,-l/2+bevel],[w/2,l/2-bevel],[w/2-bevel,l/2],[-w/2+bevel,l/2],[-w/2,l/2-bevel],[-w/2,-l/2+bevel]],bottom=poly.map(([a,b])=>[x+a,y,z+b]),top=poly.map(([a,b])=>[x+a,y+h,z+b]);for(let j=0;j<8;j++){let k=(j+1)%8;triangle(bottom[j],top[j],top[k],color);triangle(bottom[j],top[k],bottom[k],color);triangle([x,y,z],bottom[j],bottom[k],color);triangle([x,y+h,z],top[k],top[j],color);}}
 let start=0;for(const [name,count] of Object.entries(mesh.tags)){if(!["rowlocks","cleats"].includes(name)){for(let j=start*9;j<(start+count)*9;j++){P.push(mesh.positions[j]);N.push(mesh.normals[j]);C.push(mesh.colors[j]);}for(let j=start*6;j<(start+count)*6;j++)U.push(mesh.uv[j]);tags[name]=count;}start+=count;}
 const fittings=[];
 // Low-profile forged swivel sockets. Open bearing insert is deferred; shaft clearance, not grip/support.
 tag="rowlocks-iron";for(const key of ["oarL","oarR"]){const p=mesh.sockets[key],from=P.length/9;shoe([p[0],p[1]-.105,p[2]],.092,.108,.025,.014,iron);turned(p,1,[[-.080,.033],[-.064,.032],[-.052,.021]],near?8:4,iron);fittings.push({kind:"socket",key,pivot:p,start:from,count:P.length/9-from});}
 if(mesh.kind==="ferry"){
 tag="cleats-wood";for(const z of [-2.8,2.8])for(const side of [-1,1])shoe([side*.59,.344,z],.118,.116,.031,.012,wood);
 tag="cleats-iron";for(const z of [-2.8,2.8])for(const side of [-1,1]){const x=side*.59,from=P.length/9;turned([x,.375,z],1,[[0,.037],[.025,.026],[.067,.03]],near?8:4,iron);turned([x,.447,z],0,near?[[-.099,.010],[-.077,.022],[-.033,.029],[.033,.029],[.077,.022],[.099,.010]]:[[-.099,.010],[-.045,.029],[.045,.029],[.099,.010]],near?8:4,iron);fittings.push({kind:"cleat",start:from,count:P.length/9-from,pivot:[x,.447,z]});}
 }
 return {...mesh,positions:P,normals:N,colors:C,uv:U,tags,fittings,marine24Hardware:true};
}
