// M3.5 V10 portable low-poly ground detail prototypes. Local +Y up, meters.
// No engine imports, physics, world mutation or texture dependency.
const tau=2*Math.PI;
const palette={stone:[.34,.32,.27],root:[.19,.105,.047],twig:[.26,.15,.07],leaf:[.34,.19,.055],needle:[.30,.22,.09]};
function rng(seed){let a=seed>>>0;return()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296;};}
export function groundDetailMesh(kind,seed=42,lod=0){
 if(!Object.hasOwn(palette,kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid ground detail mesh");
 const r=rng(seed),positions=[],indices=[],colors=[];
 const v=(x,y,z)=>{positions.push(x,y,z);const gain=.82+.36*r();colors.push(...palette[kind].map(c=>Math.min(1,c*gain)));return positions.length/3-1;};
 const tri=(a,b,c)=>indices.push(a,b,c);
 function tube(points,radii,sides){
  const start=positions.length/3;
  for(let i=0;i<points.length;i++){
   const [x,y,z]=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],dx=next[0]-prev[0],dz=next[2]-prev[2],l=Math.hypot(dx,dz);
   for(let k=0;k<sides;k++){const t=tau*k/sides,rr=radii[i];v(x-dz/l*rr*Math.cos(t),y+rr*Math.sin(t),z+dx/l*rr*Math.cos(t));}
  }
  for(let i=0;i<points.length-1;i++)for(let k=0;k<sides;k++){const a=start+i*sides+k,b=start+i*sides+(k+1)%sides,c=a+sides,d=b+sides;tri(a,c,b);tri(b,c,d);}
  const first=v(...points[0]),last=v(...points.at(-1));for(let k=0;k<sides;k++){tri(first,start+k,start+(k+1)%sides);const a=start+(points.length-1)*sides+k,b=start+(points.length-1)*sides+(k+1)%sides;tri(last,b,a);}
 }
 if(kind==="stone"){
  const n=lod?6:9,angles=Array.from({length:n},(_,i)=>tau*(i+(.5-r())*.3)/n),radii=angles.map(()=>.78+.22*r());
  const bottom=v(0,0,0),top=v(.008,.055,0);
  for(let ring=0;ring<2;ring++)for(let k=0;k<n;k++){const a=angles[k],s=radii[k]*(ring?.65:1);v(.075*s*Math.cos(a),ring?.039+.009*r():.006,.056*s*Math.sin(a));}
  for(let k=0;k<n;k++){const a=2+k,b=2+(k+1)%n,c=a+n,d=b+n;tri(bottom,a,b);tri(a,c,b);tri(b,c,d);tri(top,d,c);}
 }else if(kind==="root"||kind==="twig"){
  const n=lod?4:7,len=kind==="root"?.68:.22,rad=kind==="root"?.045:.009,points=[],radii=[];
  for(let i=0;i<n;i++){const t=i/(n-1);points.push([(t-.5)*len,kind==="root"?.012+.038*Math.sin(Math.PI*t):.012+.008*Math.sin(Math.PI*t),Math.sin(t*4+seed%5)*len*.11]);radii.push(rad*(.32+.68*(1-t)));}
  tube(points,radii,lod?4:6);
 }else if(kind==="leaf"){
  const n=lod?3:6;
  const start=v(-.055,.004,0),end=v(.055,.009,0);
  for(let i=1;i<n;i++){const t=i/n,x=(t-.5)*.11,w=.026*Math.sin(Math.PI*t);v(x,.003+.006*Math.sin(t*5),-w);v(x,.015*Math.sin(Math.PI*t)+.006,0);v(x,.006+.005*Math.sin(t*6),w);}
  for(let k=0;k<2;k++){tri(start,2+k,3+k);for(let i=0;i<n-2;i++){const a=2+3*i+k;tri(a,a+3,a+1);tri(a+1,a+3,a+4);}const a=2+3*(n-2)+k;tri(a,end,a+1);}
 }else{
  const count=lod?3:5;for(let i=0;i<count;i++){const t=r()*tau,x=Math.cos(t),z=Math.sin(t),l=.06+.06*r();const a=v(-z*.001,.004,x*.001),b=v(z*.001,.004,-x*.001),c=v(x*l,.006+.014*r(),z*l);tri(a,b,c);}
 }
 return {kind,lod,positions,indices,colors,doubleSided:kind==="leaf"||kind==="needle"};
}
