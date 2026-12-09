// Continuous uncapped rope tube, shared ring frames, no per-segment end caps.
export function ropeTube(points,{radius=.014,sides=6}={}){
 if(!Array.isArray(points)||points.length<2||points.length>34||!points.every(p=>p.length===3&&p.every(Number.isFinite))||!Number.isFinite(radius)||radius<=0||![4,6,8].includes(sides))throw Error("tube input");
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a);if(n<1e-8)throw Error("collapsed rope segment");return mul(a,1/n)};
 const rings=[],norm=[],lengths=[0];let previous=null;
 for(let i=0;i<points.length;i++){
  if(i)lengths.push(lengths[i-1]+Math.hypot(...sub(points[i],points[i-1])));
  const t=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)])),ref=previous??(Math.abs(t[1])<.9?[0,1,0]:[1,0,0]);let v=sub(ref,mul(t,dot(ref,t)));if(Math.hypot(...v)<1e-6){const fallback=Math.abs(t[1])<.9?[0,1,0]:[1,0,0];v=sub(fallback,mul(t,dot(fallback,t)));}const u=unit(v),w=cross(t,u);previous=u;
  const nr=Array.from({length:sides},(_,j)=>add(mul(u,Math.cos(j*2*Math.PI/sides)),mul(w,Math.sin(j*2*Math.PI/sides))));norm.push(nr);rings.push(nr.map(n=>add(points[i],mul(n,radius))));
 }
 const positions=[],normals=[],colors=[],uv=[];function vertex(i,j){positions.push(...rings[i][j%sides]);normals.push(...norm[i][j%sides]);colors.push(.36,.245,.115);uv.push(j/sides,lengths[i]/.14);}
 function tri(a,b,c){const p=rings[a[0]][a[1]%sides],q=rings[b[0]][b[1]%sides],r=rings[c[0]][c[1]%sides],n=cross(sub(q,p),sub(r,p)),mean=add(add(norm[a[0]][a[1]%sides],norm[b[0]][b[1]%sides]),norm[c[0]][c[1]%sides]);if(dot(n,mean)<=0)throw Error("rope bend exceeds tube frame budget");vertex(...a);vertex(...b);vertex(...c);}
 for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){tri([i,j],[i,j+1],[i+1,j+1]);tri([i,j],[i+1,j+1],[i+1,j]);}
 return {positions,normals,colors,uv,sockets:{start:points[0],end:points.at(-1)},triangles:positions.length/9,length:lengths.at(-1)};
}
