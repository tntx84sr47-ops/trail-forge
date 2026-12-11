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
 for(let i=0;i<h*3;i++){const avg=unit(rows.get(keys[i])),face=mesh.normals.slice(i*3,i*3+3),n=dot(avg,face)>=Math.cos(Math.PI/6)?avg:face;for(let k=0;k<3;k++)N[i*3+k]=n[k];}
 // Hull chart: transverse section angle, longitudinal metres. Separate inner/outer charts.
 const U=[],T=[],ferry=mesh.kind==='ferry',L=mesh.L,W=mesh.W,depth=ferry?.78:.69,top=ferry?.35:.30,profile=ferry?[[0,.72],[.10,.90],[.22,1],[.78,1],[.90,.90],[1,.72]]:[[0,.76],[.16,.98],[.39,1],[.63,.91],[.82,.67],[.94,.31],[1,.075]];
 function width(t){for(let i=1;i<profile.length;i++){const [a,x]=profile[i-1],[b,y]=profile[i];if(t<=b)return W/2*(x+(y-x)*(t-a)/(b-a));}return W/2*profile.at(-1)[1];}
 for(let i=0;i<h*3;i++){
  const inner=!ferry&&Math.floor(i/3)%4>=2,[x,y,z]=P.slice(i*3,i*3+3),n=N.slice(i*3,i*3+3);let t=z/L+.5;
  if(inner&&Math.abs(z+L/2-.025)<1e-8)t=0;if(inner&&Math.abs(z-L/2+.025)<1e-8)t=1;
  const half=width(t),lift=ferry?.025*Math.abs(2*t-1)**5:.11*Math.max(0,2*t-1)**3+.035*Math.max(0,1-2*t)**3;
  const r=half-(inner?Math.min(.038,half*.36):0),theta=Math.atan2(x/r,(top+lift-y)/(depth*(inner?.9:1))),u=theta*(W/2+depth)*.5/.6,v=z/.6;
  U.push(u,v);
  const long=unit([0,0,1].map((a,k)=>a-n[2]*n[k])),tangent=unit(cross(long,n)).map(x=>x*(inner?-1:1));T.push(...tangent,inner?-1:1);
 }
 return {...mesh,normals:N,marine23Smooth:true,marine23HullUV:U,marine23HullTangents:T};
}
export function marine23Tangent(n,u){
 const d=n.reduce((s,x,i)=>s+x*u[i],0),v=u.map((x,i)=>x-d*n[i]),l=Math.hypot(...v);if(l<1e-8)throw Error('collapsed projected tangent');return v.map(x=>x/l);
}
