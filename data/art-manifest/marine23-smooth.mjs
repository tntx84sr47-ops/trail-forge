// MARINE-23 optional hull shading refinement, no geometry changes.
export function marine23Smooth(mesh){
 const P=mesh.positions,N=mesh.normals.slice(),h=mesh.tags?.hull??0,rows=new Map(),keys=[];
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>{const n=Math.hypot(...a);if(n<1e-12)throw Error('zero vector');return a.map(v=>v/n);};
 for(let tri=0;tri<h;tri++){
  const i=tri*9,p=[0,3,6].map(k=>P.slice(i+k,i+k+3)),face=N.slice(i,i+3),shell=mesh.kind==='rowboat'&&tri%4>=2?'inner':'outer';
  for(let k=0;k<3;k++){
   const v=p[k],a=unit(sub(p[(k+1)%3],v)),b=unit(sub(p[(k+2)%3],v)),angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
   const key=shell+':'+v.map(x=>Math.round(x*1e8)).join(',');keys.push(key);
   const sum=rows.get(key)??[0,0,0];for(let j=0;j<3;j++)sum[j]+=face[j]*angle;rows.set(key,sum);
  }
 }
 for(let i=0;i<h*3;i++){const n=unit(rows.get(keys[i]));for(let k=0;k<3;k++)N[i*3+k]=n[k];}
 // UV remains face-projected in MARINE-19; project tangent per vertex after smoothing.
 return {...mesh,normals:N,marine23Smooth:true};
}
export function marine23Tangent(n,u){
 const d=n.reduce((s,x,i)=>s+x*u[i],0),v=u.map((x,i)=>x-d*n[i]),l=Math.hypot(...v);if(l<1e-8)throw Error('collapsed projected tangent');return v.map(x=>x/l);
}
