// V10.7: living root and mixed-species litter prototypes, +Y up, meters.
// Root junctions overlap inside their parent tube; not a fused manifold.
// Local y=0 is an intentional ground datum, not the minimum mesh vertex.
export const LEAF_FORMS=["oak_lobed","magnolia","gum_lobed","willow"];
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("zero vector");return a.map(v=>v/l);};
export function leafHalfWidth(form,t){
 if(!LEAF_FORMS.includes(form)||!Number.isFinite(t)||t<0||t>1)throw Error("invalid leaf profile");
 if(t===0||t===1)return 0;
 const s=Math.sin(Math.PI*t);
 if(form==="oak_lobed")return s**.7*(.73+.24*Math.cos(tau*(t*3.5+.12)));
 if(form==="magnolia")return s**.85*(.78+.24*t);
 if(form==="gum_lobed")return s**.6*(.52+.48*Math.exp(-(((t-.43)*10)**2))+.25*Math.exp(-(((t-.75)*13)**2)));
 return s**1.45*(.85+.15*Math.cos(Math.PI*t));
}
export function livingGroundMesh(kind,seed=42,lod=0){
 if(!["root_fan","leaf_litter"].includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid living ground mesh");
 const random=rng(seed),positions=[],uv=[],colors=[],sideIndices=[],capIndices=[],seams=[],branches=[],leaves=[];
 const add=(p,c,u,v)=>{positions.push(...p);colors.push(...c.map(clamp));uv.push(u,v);return positions.length/3-1;};
 if(kind==="root_fan"){
  // Parent-first list. Child centers start at a sampled parent center.
  // All distal tips are intentionally below the local ground datum.
  const phase=random()*tau;
  const plan=[{parent:-1,t:0,yaw:.1,len:.72,r:.058,phase}, {parent:0,t:.24,yaw:1.08,len:.40,r:.029,phase:phase+1}, {parent:0,t:.49,yaw:-1.02,len:.34,r:.022,phase:phase+2}, {parent:1,t:.47,yaw:1.9,len:.21,r:.011,phase:phase+3}, {parent:0,t:.67,yaw:.63,len:.20,r:.010,phase:phase+4}];
  for(const [index,q] of plan.slice(0,lod?3:5).entries()){
   const parent=branches[q.parent],start=parent?parent.center(q.t):[-.34,-.075,0],yaw=q.yaw+(random()-.5)*.16,c=Math.cos(yaw),s=Math.sin(yaw);
   const len=q.len*(.94+random()*.12),radius=q.r*(.94+random()*.12),bend=.17*len*(random()>.5?1:-1),endY=-.038-radius*.15;
   const center=t=>{const side=bend*Math.sin(Math.PI*t)+len*.035*Math.sin(t*tau+q.phase)*t;return [start[0]+len*t*c-side*s,start[1]*(1-t)+endY*t+(index===0?.135:.065)*Math.sin(Math.PI*t),start[2]+len*t*s+side*c];};
   const rad=t=>radius*(.025+.975*(1-t)**1.1);
   const rings=lod?5:10,sides=lod?5:8,base=positions.length/3;
   for(let i=0;i<rings;i++){
    const t=i/(rings-1),p=center(t),a=center(Math.max(0,t-.0001)),b=center(Math.min(1,t+.0001)),forward=unit(b.map((v,j)=>v-a[j]));
    // Match the previous UV winding: U advances from horizontal right to upward.
    const right=unit([-forward[2],0,forward[0]]),up=unit(cross(right,forward));
    for(let j=0;j<=sides;j++){
     const angle=tau*(j%sides)/sides,r=rad(t)*(1+.10*Math.sin(angle*3+q.phase+t*9)),g=.85+.12*Math.sin(angle*3+t*17+q.phase);
     add(p.map((v,k)=>v+r*(right[k]*Math.cos(angle)+up[k]*Math.sin(angle))),[.23*g,.135*g,.065*g],j/sides,t*len/.25);
    }
    seams.push([base+i*(sides+1),base+i*(sides+1)+sides]);
   }
   for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){const a=base+i*(sides+1)+j,b=a+1,c=a+sides+1,d=c+1;sideIndices.push(a,c,b,b,c,d);}
   // Closed geometry for offline validation. Ends share bark material in a future
   // import; cap UVs are separate, and exposed endgrain is not appropriate here.
   for(let end=0;end<2;end++){
    const t=end,ring=base+(end?rings-1:0)*(sides+1),p=center(t),centerId=add(p,[.16,.09,.04],.5,.5),ids=[];
    for(let j=0;j<sides;j++){const old=ring+j,angle=tau*j/sides;ids.push(add(positions.slice(old*3,old*3+3),colors.slice(old*3,old*3+3),.5+.48*Math.cos(angle),.5+.48*Math.sin(angle)));}
    for(let j=0;j<sides;j++){const a=ids[j],b=ids[(j+1)%sides];capIndices.push(centerId,end?b:a,end?a:b);}
    if(end===1&&ids.some(i=>positions[i*3+1]>=0))throw Error("unburied root tip");
   }
   branches.push({parent:q.parent,t:q.t,center,rad,start,end:center(1),tipRadius:rad(1),radius});
  }
 }else{
  const count=lod?4:9,segments=lod?4:9,columns=lod?3:5;
  for(let i=0;i<count;i++){
   const form=LEAF_FORMS[(i+(seed>>>0)%LEAF_FORMS.length)%LEAF_FORMS.length],yaw=random()*tau,c=Math.cos(yaw),s=Math.sin(yaw),x=(random()-.5)*.29,z=(random()-.5)*.25;
   const len=(.09+random()*.065)*(form==="willow"?1.2:1),width=len*({oak_lobed:.29,magnolia:.24,gum_lobed:.36,willow:.09}[form]),curl=.009+random()*.019,skew=(random()-.5)*.32,phase=random()*tau,age=random(),baseY=.007+i*.0025;
   const put=(t,u)=>{const edge=leafHalfWidth(form,t),a=(t-.5)*len,b=(u+skew*Math.sin(Math.PI*t))*width*edge,y=baseY+curl*(.25*Math.sin(Math.PI*t)+.72*u*u*edge)+.004*Math.sin(t*8+phase);return add([x+a*c-b*s,y,z+a*s+b*c],[.20+.18*age,.095+.10*age,.027+.03*age],t,(u+1)/2);};
   const base=positions.length/3,tip0=put(0,0);
   for(let j=1;j<segments;j++)for(let k=0;k<columns;k++)put(j/segments,k/(columns-1)*2-1);
   const tip1=put(1,0);
   for(let k=0;k<columns-1;k++){
    sideIndices.push(tip0,base+2+k,base+1+k);
    for(let j=0;j<segments-2;j++){const a=base+1+j*columns+k,b=a+1,d=a+columns,e=d+1;sideIndices.push(a,b,d,b,e,d);}
    const a=base+1+(segments-2)*columns+k;sideIndices.push(a,a+1,tip1);
   }
   leaves.push({form,len,width,age,base,vertexCount:positions.length/3-base});
  }
 }
 const indices=[...sideIndices,...capIndices],n=new Float64Array(positions.length);
 for(let i=0;i<indices.length;i+=3){const ids=indices.slice(i,i+3),[a,b,c]=ids.map(j=>positions.slice(j*3,j*3+3)),q=cross(b.map((x,j)=>x-a[j]),c.map((x,j)=>x-a[j]));for(const id of ids)for(let k=0;k<3;k++)n[id*3+k]+=q[k];}
 for(const [a,b] of seams)for(let k=0;k<3;k++)n[a*3+k]=n[b*3+k]=n[a*3+k]+n[b*3+k];
 const normals=[];for(let i=0;i<n.length;i+=3)normals.push(...unit(Array.from(n.slice(i,i+3))));
 const info=branches.map(({parent,t,start,end,tipRadius,radius},i)=>({parent,t,start,end,tipRadius,radius,parentRadius:parent<0?null:branches[parent].rad(t)}));
 return {kind,lod,positions,uv,colors,normals,indices,sideIndices,capIndices,seams,branches:info,leaves,doubleSided:kind==="leaf_litter",groundDatum:0};
}
