// V10.16-ART: layered crown cards and original leaf/needle masks.
import {matureTree,TREE_FORMS} from "./m35-mature-trees.mjs";
const tau=2*Math.PI,sat=x=>Math.max(0,Math.min(1,x)),sub=(a,b)=>a.map((x,i)=>x-b[i]),plus=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.hypot(...a));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const palette={oak:[.085,.235,.045],birch:[.13,.28,.055],spruce:[.042,.145,.075],acacia:[.145,.255,.065]};
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export function crownAtlas(kind,size=128,seed=42,season="summer"){
 if(!TREE_FORMS.includes(kind)||!Number.isInteger(size)||size<32||size>512||!Number.isSafeInteger(seed)||!["spring","summer","autumn","winter"].includes(season))throw Error("invalid atlas");
 const r=rng(seed),rgba=new Uint8Array(size*size*4),leaves=[],retention=kind==="spruce"?1:season==="winter"?0:season==="spring"?.65:season==="autumn"?.8:1;
 const base=kind!=="spruce"&&season==="autumn"?[.42,.19,.035]:kind!=="spruce"&&season==="spring"?[.15,.32,.065]:palette[kind];
 // Central spray with alternating side branches. Needles use slender ellipses.
 for(let j=0;j<13;j++){
  const v=.12+j*.062,spread=.39*Math.sin(Math.PI*(j+1)/15);
  for(const sign of [-1,1])for(let k=0;k<(kind==="spruce"?10:5);k++){
   const t=(k+.5)/(kind==="spruce"?10:5),u=.5+sign*spread*t, y=v+.13*t+(r()-.5)*.035,theta=sign*(kind==="spruce"?1.1: .85)+(r()-.5)*.5,len=(kind==="spruce"?.075:.064)*(1-.35*t)*(.82+.36*r()),width=kind==="spruce"?.009:.028,keep=r(),tone=r();
   if(keep<retention)leaves.push({u,v:y,theta,len,width,tone});
  }
 }
 const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,i=4*(y*size+x);let coverage=0,c=base;
  for(const leaf of leaves){const dx=u-leaf.u,dy=v-leaf.v,co=Math.cos(leaf.theta),si=Math.sin(leaf.theta),a=(dx*co+dy*si)/leaf.len,b=(-dx*si+dy*co)/leaf.width,d=Math.hypot(a,b),alpha=sat((1-d)*size*leaf.width+.5);
   if(alpha>coverage){coverage=alpha;const vein=Math.exp(-Math.abs(b)*9)*.08;c=base.map((v,k)=>v*(.73+.45*leaf.tone)+vein*[.22,.31,.09][k]);}}
  // RGB dilation: transparent pixels retain a plausible leaf color.
  for(let k=0;k<3;k++)rgba[i+k]=Math.round(sat(srgb(sat(c[k])))*255);rgba[i+3]=Math.round(coverage*255);
 }
 return {kind,size,rgba,leafCount:leaves.length};
}
export function layeredTree(kind,seed=42,lod=0,season="summer"){
 const old=matureTree(kind,seed,lod,season,"full"),positions=old.positions.slice(0,old.woodVertexCount*3),colors=old.colors.slice(0,old.woodVertexCount*3),uv=old.uv.slice(0,old.woodVertexCount*2),leafIndices=[],cards=[];
 const add=(p,u,v,c)=>{positions.push(...p);uv.push(u,v);colors.push(...c);return positions.length/3-1;};
 if(kind==="spruce"||season!=="winter"){
  // Conifer cards distributed along primary branches, not just at twig tips.
  const groups=kind==="spruce"?old.branches.filter(b=>b.parent===-1).flatMap((b,i)=>Array.from({length:lod?4:7},(_,j)=>({id:i*16+j,center:mix(b.base,b.end,.17+.79*j/((lod?4:7)-1)),size:Math.hypot(...sub(b.end,b.base))*(.39-.18*j/((lod?4:7)-1)),angle:Math.atan2(b.end[2]-b.base[2],b.end[0]-b.base[0])}))):old.clusters;
  for(const cl of groups){
   const r=rng(seed^Math.imul(cl.id+1,0x49ab1)),n=kind==="spruce"?(lod?3:5):(lod?5:9);
   for(let j=0;j<n;j++){
    const a=cl.angle+tau*j/n+(r()-.5)*.45,spread=cl.size*.32*r(),q=plus(cl.center,[Math.cos(a)*spread,(r()-.5)*cl.size*.5,Math.sin(a)*spread]);
    const length=cl.size*(kind==="spruce"?1.85:2.5)*(.88+.24*r()),width=length*(kind==="spruce"?.40:.52),d=unit([Math.cos(a),kind==="spruce"?-.12-.28*r():.15+.6*r(),Math.sin(a)]),side=unit(cross(d,[0,1,0])),up=unit(cross(side,d)),start=positions.length/3;
    // Folded quad, two strips (4 tris); UV 0..1 with spray base at V=0.
    const c=[.78+.18*r(),.78+.18*r(),.78+.18*r()];
    for(let k=0;k<2;k++)for(let i=-1;i<=1;i++){const p=plus(plus(plus(q,mul(d,(k-.5)*length)),mul(side,i*width*.5)),mul(up,(1-Math.abs(i))*width*.11));add(p,(i+1)/2,k,c);}
    leafIndices.push(start,start+1,start+3,start+1,start+4,start+3,start+1,start+2,start+4,start+2,start+5,start+4);cards.push({first:start,clusterId:cl.id});
   }
  }
 }
 const indices=[...old.woodIndices,...leafIndices];
 let radius=0,height=0;for(let i=0;i<positions.length;i+=3){radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));height=Math.max(height,positions[i+1]);}
 return {...old,positions,colors,uv,indices,leafIndices,cards,radius,height,crownMode:"layered"};
}
