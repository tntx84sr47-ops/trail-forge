// V10.15-ART: mature tree silhouette study, meters, independent of world runtime.
// Original stylized anatomy: overlapping branch tubes and explicit foliage cards.
export const TREE_FORMS=["oak","birch","spruce","acacia"];
export const TREE_SEASONS=["spring","summer","autumn","winter"];
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),sub=(a,b)=>a.map((x,i)=>x-b[i]),plus=(a,b)=>a.map((x,i)=>x+b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);if(l<1e-10)throw Error("zero direction");return a.map(x=>x/l);};
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const recipe={oak:{h:13,r:.57,n:10,crown:4.4,wood:[.20,.125,.065]},birch:{h:16,r:.28,n:11,crown:2.6,wood:[.59,.55,.46]},spruce:{h:19,r:.36,n:13,crown:3.7,wood:[.19,.115,.06]},acacia:{h:10,r:.40,n:8,crown:5.1,wood:[.25,.15,.075]}};
export function matureTree(kind,seed=42,lod=0,season="summer",crownMode="standard"){
 if(!TREE_FORMS.includes(kind)||!TREE_SEASONS.includes(season)||!["standard","full"].includes(crownMode)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid tree");
 const p=recipe[kind],r=rng(seed),positions=[],colors=[],uv=[],indices=[],woodIndices=[],leafIndices=[],seams=[],branches=[],clusters=[];
 const h=p.h*(.9+.2*r()),rad=p.r*(.9+.2*r()),lean=[(r()-.5)*1.1,0,(r()-.5)*1.1];
 const add=(q,c,u,v)=>{positions.push(...q);colors.push(...c.map(clamp));uv.push(u,v);return positions.length/3-1;};
 function tube(points,r0,r1,sides,c){
  const first=positions.length/3,rows=[];
  for(let j=0;j<points.length;j++){
   const t=j/(points.length-1),q=points[j],d=unit(sub(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)])),right=unit(cross(d,Math.abs(d[1])>.95?[1,0,0]:[0,1,0])),up=cross(right,d),radius=r0*(1-t)+r1*t,row=[];
   for(let k=0;k<=sides;k++){const a=tau*(k%sides)/sides,rr=radius*(1+.07*Math.sin(a*3+j*.8));row.push(add(q.map((v,i)=>v+rr*(right[i]*Math.cos(a)+up[i]*Math.sin(a))),c.map(v=>v*(.83+.15*Math.sin(a*2+j*.6))),k/sides,t));}
   seams.push([row[0],row.at(-1)]);rows.push(row);
  }
  for(let j=0;j<rows.length-1;j++)for(let k=0;k<sides;k++){const a=rows[j][k],b=rows[j][k+1],c=rows[j+1][k],d=rows[j+1][k+1];woodIndices.push(a,c,b,b,c,d);}
  return {first,count:positions.length/3-first};
 }
 const trunk=t=>[lean[0]*t*t,h*t,lean[2]*t*t];
 tube(Array.from({length:lod?6:12},(_,i)=>trunk(i/(lod?5:11))),rad,.025,lod?6:9,p.wood);
 // Branch positions, seeds and terminal clusters do not depend on season.
 const n=lod?Math.ceil(p.n*.67):p.n,kept=new Set(Array.from({length:n},(_,i)=>Math.round(i*(p.n-1)/(n-1))));
 for(let i=0;i<p.n;i++){
  const a=i*2.3999632297+(r()-.5)*.42,t=kind==="spruce"?.16+.77*i/(p.n-1):kind==="acacia"?.48+.34*i/(p.n-1):.35+.53*i/(p.n-1);
  const length=p.crown*(kind==="spruce"?1-.8*t:kind==="acacia"?.8+.2*r():.62+.38*Math.sin(Math.PI*(i+.5)/p.n))*(.86+.28*r());
  const rise=kind==="spruce"?.30:kind==="acacia"?1.25:kind==="birch"?2.4:1.65,base=trunk(t),mid=plus(base,[Math.cos(a)*length*.52,rise*.57,Math.sin(a)*length*.52]),end=plus(base,[Math.cos(a)*length,rise,Math.sin(a)*length]);
  const bRad=rad*(.19+.08*r())*(1-t*.45),twigs=[];
  for(let j=0;j<3;j++){
   const tt=.42+j*.23,start=tt<=.52?mix(base,mid,tt/.52):mix(mid,end,(tt-.52)/.48),ang=a+(j%2?1:-1)*(.6+.25*r()),len=length*(.27+.14*r())*(1-.3*j/3),tip=plus(start,[Math.cos(ang)*len,rise*(.30+.13*r()),Math.sin(ang)*len]);
   twigs.push({start,tip,ang,len});
  }
  if(!kept.has(i))continue;
  const id=branches.length;branches.push({parent:-1,base,end,radius:bRad});tube([base,mid,end],bRad,.018,lod?4:6,p.wood);
  for(const [j,tw] of twigs.entries()){
   if(lod&&j===2)continue;
   branches.push({parent:id,base:tw.start,end:tw.tip,radius:bRad*.38});tube([tw.start,tw.tip],bRad*.38,.006,lod?3:4,p.wood);
   clusters.push({id:i*4+j,center:tw.tip,size:kind==="spruce"?.65:kind==="acacia"?1.2:kind==="birch"?.9:1.25,angle:tw.ang});
  }
  clusters.push({id:i*4+3,center:end,size:kind==="spruce"?.75:kind==="acacia"?1.4:1.1,angle:a});
 }
 const woodVertexCount=positions.length/3;
 const evergreen=kind==="spruce",retention=evergreen?1:season==="winter"?0:season==="spring"?.66:season==="autumn"?.78:1;
 for(const cl of clusters){
  const f=rng(seed^Math.imul(cl.id+1,0x4781a)),count=lod?5:12;
  for(let i=0;i<count;i++){
   const a=f()*tau,b=f()*tau,spread=cl.size*(.20+.65*f()),width=cl.size*(.22+.20*f()),length=width*(1.3+.6*f()),keep=f(),tone=f(),q=plus(cl.center,[Math.cos(a)*spread,Math.sin(b)*spread*.55,Math.sin(a)*spread]);
   if(keep>=retention)continue;
   const d=unit([Math.cos(b),.15+.7*Math.sin(a),Math.sin(b)]),side=unit(cross(d,[0,1,0])),up=unit(cross(side,d));
   // Fuller spray proxies spread the same triangle budget over more projected area.
   const fullness=crownMode==="full"?(kind==="spruce"?2.7:kind==="birch"?1.75:kind==="acacia"?1.55:1.85):1;
   let c=evergreen?[.055,.16,.085]:kind==="acacia"?[.135,.24,.065]:season==="autumn"?mix([.36,.105,.025],[.57,.36,.065],tone):season==="spring"?[.14,.33,.065]:[.075,.235,.042];
   c=c.map(v=>v*(.76+.42*tone));
   // Crossed pointed leaf sprays, explicit geometry; no alpha cards or canopy blobs.
   const b0=plus(q,d.map(v=>-v*length*.54*fullness)),b1=plus(q,d.map(v=>v*length*.54*fullness)),left=plus(q,side.map(v=>v*width*fullness)),right=plus(q,side.map(v=>-v*width*fullness)),ridge=plus(q,up.map(v=>v*width*.22*fullness));
   const A=add(b0,c,.5,0),B=add(left,c,0,.5),C=add(ridge,c.map(v=>v*1.08),.5,.5),D=add(right,c,1,.5),E=add(b1,c,.5,1);
   leafIndices.push(A,B,C,A,C,D,B,E,C,C,E,D);
  }
 }
 indices.push(...woodIndices,...leafIndices);
 let radius=0,height=0;for(let i=0;i<positions.length;i+=3){radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));height=Math.max(height,positions[i+1]);}
 return {kind,seed,lod,season,crownMode,positions,colors,uv,indices,woodIndices,leafIndices,woodVertexCount,seams,branches,clusters,radius,height,doubleSided:true};
}
