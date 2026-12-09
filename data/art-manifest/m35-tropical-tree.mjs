// V10.20-ART original tropical buttress tree, meters. Independent art prototype.
const tau=2*Math.PI,sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function tropicalTree(seed=42,lod=0){
 if(!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid tropical tree");
 const r=rng(seed),positions=[],colors=[],uv=[],woodIndices=[],leafIndices=[],seams=[],branches=[],vines=[],clusters=[];
 const h=12.2+2.6*r(),rad=.38+.19*r(),phase=r()*tau,lean=[(r()-.5)*.8,0,(r()-.5)*.8],trunk=t=>[lean[0]*t*t,h*t,lean[2]*t*t];
 const push=(p,c,u,v)=>{positions.push(...p);colors.push(...c);uv.push(u,v);return positions.length/3-1;};
 function bridge(a,b){for(let k=0;k<a.length-1;k++)woodIndices.push(a[k],b[k],a[k+1],a[k+1],b[k],b[k+1]);}
 const sides=lod?16:32,levels=lod?[0,.055,.16,.42,.72,1]:[0,.018,.045,.085,.15,.25,.42,.60,.78,.91,1],rows=[];
 for(const t of levels){
  const row=[],q=trunk(t),flare=Math.max(0,1-t/.17)**2;
  for(let j=0;j<=sides;j++){
   // Rotate sampling with root phase so both LODs retain all four root peaks.
   const a=tau*(j%sides)/sides-phase/4,fin=Math.max(0,Math.cos(4*a+phase))**5,rr=rad*(1-.92*t)*(1+.065*Math.cos(3*a+phase))+flare*(.20+1.1*fin);
   row.push(push([q[0]+rr*Math.cos(a),q[1]-.035*flare,q[2]+rr*Math.sin(a)],[.21,.16,.095].map(v=>v*(.80+.16*Math.cos(a*3+phase))),j/sides,t));
  }
  seams.push([row[0],row.at(-1)]);if(rows.length)bridge(rows.at(-1),row);rows.push(row);
 }
 function tube(points,r0,r1,sides,c){
  let previous=null;
  for(let j=0;j<points.length;j++){
   const t=j/(points.length-1),d=unit(sub(points[Math.min(j+1,points.length-1)],points[Math.max(j-1,0)])),right=unit(cross(d,Math.abs(d[1])>.94?[1,0,0]:[0,1,0])),up=cross(right,d),row=[],rr=r0+(r1-r0)*t;
   for(let k=0;k<=sides;k++){const a=tau*(k%sides)/sides;row.push(push(add(points[j],add(mul(right,rr*Math.cos(a)),mul(up,rr*Math.sin(a)))),c,k/sides,t));}
   seams.push([row[0],row.at(-1)]);if(previous)bridge(previous,row);previous=row;
  }
 }
 for(let i=0;i<8;i++){
  const a=phase+i*2.399963,t=.58+.35*i/7,len=(3.8+1.4*r())*(1-.30*i/7),rise=1.25+.65*r(),base=trunk(t),mid=add(base,[Math.cos(a)*len*.45,rise*.55,Math.sin(a)*len*.45]),end=add(base,[Math.cos(a)*len,rise,Math.sin(a)*len]),twig=[];
  for(let j=0;j<3;j++){const b=a+(j-1)*.86,tip=add(mid,[Math.cos(b)*len*.65,.8+.25*r(),Math.sin(b)*len*.65]);twig.push({tip,angle:b});}
  const vineLength=1.8+2.5*r(),vineSwing=.20+.25*r();
  if(lod&&i%3===1&&i!==7)continue;
  tube([base,mid,end],rad*.30,.025,lod?4:6,[.19,.15,.09]);branches.push({base,end});clusters.push({center:end,angle:a,size:1.55});
  for(let j=0;j<twig.length;j++){if(lod&&j===1)continue;const q=twig[j];tube([mid,q.tip],rad*.13,.009,lod?3:4,[.18,.14,.085]);clusters.push({center:q.tip,angle:q.angle,size:1.15});}
  if(i%2===0){const points=Array.from({length:lod?5:10},(_,j)=>{const t=j/((lod?5:10)-1);return add(end,[vineSwing*Math.sin(t*4)*t,-vineLength*t,.16*Math.sin(t*6)*t]);});tube(points,.027,.012,lod?3:5,[.095,.145,.053]);vines.push({anchor:end,points});}
 }
 const woodVertexCount=positions.length/3;
 for(const [i,cl] of clusters.entries()){
  const rr=rng(seed^Math.imul(i+1,1274126177)),n=lod?5:10;
  for(let j=0;j<n;j++){
   const a=cl.angle+tau*j/n,center=add(cl.center,[Math.cos(a)*cl.size*.48,(rr()-.5)*cl.size*.7,Math.sin(a)*cl.size*.48]),d=unit([Math.cos(a),.12+.42*rr(),Math.sin(a)]),side=unit(cross(d,[0,1,0])),up=cross(side,d),len=cl.size*(2.4+.65*rr()),width=len*.56,start=positions.length/3,c=[.81,.94,.79];
   for(let k=0;k<2;k++)for(let s=-1;s<=1;s++)push(add(add(add(center,mul(d,(k-.5)*len)),mul(side,s*width*.5)),mul(up,(1-Math.abs(s))*width*.13)),c,(s+1)/2,k);
   leafIndices.push(start,start+1,start+3,start+1,start+4,start+3,start+1,start+2,start+4,start+2,start+5,start+4);
  }
 }
 let radius=0,height=0,footprint=0;for(let i=0;i<positions.length;i+=3){const rr=Math.hypot(positions[i],positions[i+2]);radius=Math.max(radius,rr);height=Math.max(height,positions[i+1]);if(positions[i+1]<1.8)footprint=Math.max(footprint,rr);}
 return {kind:"tropical_buttress",lod,positions,colors,uv,indices:[...woodIndices,...leafIndices],woodIndices,leafIndices,woodVertexCount,seams,branches,vines,radius,height,footprint,doubleSided:true};
}
