// V10.3: authored root and leaf shapes with metric UV coordinates.
// Root branches overlap at junctions: not a watertight fused branching mesh.
const tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function refinedGroundMesh(kind,seed=42,lod=0){
 if(!["root_fan","leaf_litter"].includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid refined ground mesh");
 const rand=rng(seed),positions=[],indices=[],colors=[],uv=[];
 const vertex=(p,c,u,v)=>{positions.push(...p);colors.push(...c.map(clamp));uv.push(u,v);return positions.length/3-1;};
 const tri=(a,b,c)=>indices.push(a,b,c);
 if(kind==="root_fan"){
  const branch=(x,z,yaw,len,radius,phase,baseY)=>{
   const count=lod?5:10,sides=lod?5:9,start=positions.length/3,c=Math.cos(yaw),s=Math.sin(yaw);
   const center=t=>{const bend=len*.12*Math.sin(t*3+phase)*t,along=len*t;return [x+along*c-bend*s,baseY+.045*Math.sin(Math.PI*t)-.018*t,z+along*s+bend*c];};
   for(let i=0;i<count;i++){
    const t=i/(count-1),p=center(t),a=center(Math.max(0,t-.001)),b=center(Math.min(1,t+.001)),dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
    for(let k=0;k<=sides;k++){
     const angle=tau*(k%sides)/sides,relief=1+.11*Math.sin(angle*3+t*11+phase)+.07*Math.sin(angle*5-t*9);
     const r=radius*(1-.87*t)**1.15*relief,grain=.78+.22*Math.sin(angle*3+t*19+phase)+.07*Math.cos(t*53);
     vertex([p[0]-dz/l*r*Math.cos(angle),p[1]+r*Math.sin(angle),p[2]+dx/l*r*Math.cos(angle)],[.20*grain,.115*grain,.056*grain],k/sides,t*len/.25);
    }
   }
   // UV seam duplicates the first ring vertex; caps intentionally separate UV islands.
   for(let i=0;i<count-1;i++)for(let k=0;k<sides;k++){const a=start+i*(sides+1)+k,b=a+1,c=a+sides+1,d=c+1;tri(a,c,b);tri(b,c,d);}
   const first=vertex(center(0),[.13,.075,.036],.5,0),last=vertex(center(1),[.13,.075,.036],.5,len/.25);
   for(let k=0;k<sides;k++){tri(first,start+k,start+k+1);const a=start+(count-1)*(sides+1)+k;tri(last,a+1,a);}
  };
  const p=rand()*tau;
  branch(-.33,0,.10,.72,.058,p,.014);
  branch(-.16,.025,1.0,.37,.035,p+1,.036);
  branch(.01,.04,-.94,.32,.026,p+2,.047);
  if(!lod){branch(.13,.06,.76,.24,.018,p+3,.036);branch(-.07,.10,1.8,.17,.013,p+4,.025);}
 }else{
  const count=lod?4:9,segments=lod?4:9,columns=lod?3:5;
  for(let i=0;i<count;i++){
   const yaw=rand()*tau,c=Math.cos(yaw),s=Math.sin(yaw),x=(rand()-.5)*.26,z=(rand()-.5)*.24,len=.075+rand()*.075,w=.018+rand()*.018,baseY=.006+i*.002,curl=.008+rand()*.015,hue=.65+.55*rand(),phase=rand()*tau;
   const start=positions.length/3;
   const put=(t,u)=>{const edge=Math.sin(Math.PI*t)**.8*(1+.09*Math.sin(t*23+phase)),a=(t-.5)*len,b=u*w*edge,y=baseY+curl*(.45*Math.sin(Math.PI*t)+u*u*.7*edge)+.004*Math.sin(t*8+phase),vein=Math.abs(u)<.01?1.25:.85+.12*Math.cos(t*40+u*12);
    return vertex([x+a*c-b*s,y,z+a*s+b*c],[.34*hue*vein,.18*hue*vein,.055*hue*vein],t,(u+1)/2);};
   const tip0=put(0,0);
   for(let j=1;j<segments;j++)for(let k=0;k<columns;k++)put(j/segments,k/(columns-1)*2-1);
   const tip1=put(1,0);
   for(let k=0;k<columns-1;k++){
    tri(tip0,start+1+k,start+2+k);
    for(let j=0;j<segments-2;j++){const a=start+1+j*columns+k,b=a+1,d=a+columns,e=d+1;tri(a,d,b);tri(b,d,e);}
    const a=start+1+(segments-2)*columns+k;tri(a,tip1,a+1);
   }
  }
 }
 if(kind==="leaf_litter")for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 return {kind,lod,positions,indices,colors,uv,doubleSided:kind==="leaf_litter"};
}
