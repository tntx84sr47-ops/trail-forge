// V10.13-ART: budget grass silhouettes and explicit fern attachment anchors.
// Original stylized anatomy; offline reference, not a runtime wind shader.
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
const unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("zero vector");return a.map(v=>v/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function attachedBotanicalMesh(kind,seed=42,lod=0){
 if(!["grass","fern"].includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid botanical mesh");
 const r=rng(seed),positions=[],colors=[],uv=[],indices=[],flex=[],parts=[],attachments=[];
 const add=(p,c,u,v,w)=>{positions.push(...p);colors.push(...c.map(clamp));uv.push(u,v);flex.push(clamp(w));return positions.length/3-1;};
 const face=(a,b,c)=>indices.push(a,b,c);
 function ribbon(center,width,color,weight,steps,fold,type,columns=3){
  const start=positions.length/3,rows=[];
  for(let i=0;i<steps;i++){
   const t=i/steps,p=center(t),a=center(Math.max(0,t-.001)),b=center(Math.min(1,t+.001)),v=unit(b.map((x,j)=>x-a[j])),side=unit([-v[2],0,v[0]]),up=unit(cross(side,v)),w=width(t);
   const ids=[];
   for(const j of columns===2?[-1,1]:[-1,0,1]){const q=p.map((x,k)=>x+side[k]*w*j+up[k]*fold*w*(1-Math.abs(j))*Math.min(1,t*4));ids.push(add(q,color(t,j),(j+1)/2,t,weight(t)));}
   rows.push(ids);
  }
  const end=add(center(1),color(1,0),.5,1,weight(1));
  for(let i=0;i<rows.length-1;i++)for(let k=0;k<columns-1;k++){const a=rows[i][k],b=rows[i][k+1],c=rows[i+1][k],d=rows[i+1][k+1];face(a,b,c);face(b,d,c);}
  for(let k=0;k<columns-1;k++)face(rows.at(-1)[k],rows.at(-1)[k+1],end);
  parts.push({type,start,count:positions.length/3-start});return {rows,end};
 }
 if(kind==="grass"){
  const count=8;
  for(let i=0;i<count;i++){
   const a=tau*i/8+r()*.5,c=Math.cos(a),s=Math.sin(a),height=.12+.13*r(),bend=.045+.10*r(),w=.006+.009*r(),x=(r()-.5)*.065,z=(r()-.5)*.065,g=.78+.42*r();
   const center=t=>[x+c*bend*(.12*t+.88*t*t),height*(t-.20*t*t*t),z+s*bend*(.12*t+.88*t*t)];
   ribbon(center,t=>w*(.44+.56*Math.sin(Math.PI*(.15+.85*t)))*(1-.72*t),(t,j)=>[.11*g,.23*g,.055*g].map(v=>v*(.58+.57*t)*(j===0?1.12:.92)),t=>t*t,lod?2:5,.38,"blade",lod?2:3);
  }
 }else{
  const fronds=lod?3:5,pairs=lod?3:6;
  for(let f=0;f<fronds;f++){
   const a=tau*f/5+(r()-.5)*.35,c=Math.cos(a),s=Math.sin(a),len=.23+.12*r(),h=.13+.11*r(),g=.82+.36*r();
   const center=t=>[c*len*t,.008+h*Math.sin(t*Math.PI*.76),s*len*t];
   const stiffness=t=>t*t*.82;
   const steps=lod?4:7,stem=ribbon(center,t=>.0032*(1-.75*t),(t,j)=>[.105*g,.24*g,.045*g],stiffness,steps,0,"rachis");
   for(let i=0;i<pairs;i++){
    const t=(i+1)/steps,p=center(t),spread=.079*Math.sin(Math.PI*t)**.72,forward=.035+.023*t;
    for(const sign of [-1,1]){
     const b=[p[0]+c*forward-s*spread*sign,p[1]-.025*Math.sin(Math.PI*t),p[2]+s*forward+c*spread*sign];
     const curve=u=>p.map((v,j)=>v+(b[j]-v)*u+(j===1?.012*Math.sin(Math.PI*u):0));
     // Starts on the rachis; narrow but nonzero blade base avoids collapsed triangles.
     const pinna=ribbon(curve,u=>.014*(1-.38*t)*(.13+.87*Math.sin(Math.PI*u)**.85),(u,j)=>[.072*g,.26*g,.049*g].map(v=>v*(.81+.22*u)*(j===0?1.13:.95)),u=>stiffness(t)+.12*u*u,lod?2:4,.25,"pinna");
     attachments.push([stem.rows[i+1][1],pinna.rows[0][1]]);
    }
   }
   const start=(steps-1)/steps,p=center(start),b=center(1);
   const terminal=ribbon(u=>p.map((v,j)=>v+(b[j]-v)*u),u=>.008*(.3+.7*Math.sin(Math.PI*u)),()=>[.10*g,.27*g,.05*g],u=>stiffness(start+(1-start)*u),2,.25,"terminal");
   attachments.push([stem.rows.at(-1)[1],terminal.rows[0][1]]);
  }
 }
 let radius=0;for(let i=0;i<positions.length;i+=3)radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));
 return {kind,lod,positions,colors,uv,indices,flex,parts,attachments,radius,doubleSided:true};
}
export function windBotanical(mesh,time,world=[0,0],strength=.5,seed=42){
 if(!Number.isFinite(time)||!Array.isArray(world)||world.length!==2||!world.every(Number.isFinite)||!Number.isFinite(strength)||strength<0||strength>1||!Number.isSafeInteger(seed)||mesh.flex.length!==mesh.positions.length/3)throw Error("invalid wind sample");
 const phase=world[0]*1.6+world[1]*.9+(seed%127)*.031;
 const gust=.65*Math.sin(tau*time*.47+phase)+.25*Math.sin(tau*time*.91+phase*.7)+.10*Math.sin(tau*time*1.37+phase*1.3);
 const direction=.65+.28*Math.sin(tau*time*.12+world[1]*.2),dx=Math.cos(direction),dz=Math.sin(direction);
 const amp=mesh.kind==="grass"?.045:.028,positions=mesh.positions.slice();
 for(let i=0;i<mesh.flex.length;i++){const w=mesh.flex[i],d=amp*strength*w*gust;positions[i*3]+=dx*d;positions[i*3+2]+=dz*d;}
 return {...mesh,positions};
}
export function botanicalNormals(mesh){
 const n=new Float64Array(mesh.positions.length);
 for(let i=0;i<mesh.indices.length;i+=3){const ids=mesh.indices.slice(i,i+3),[a,b,c]=ids.map(j=>mesh.positions.slice(j*3,j*3+3)),q=cross(b.map((x,j)=>x-a[j]),c.map((x,j)=>x-a[j]));for(const id of ids)for(let k=0;k<3;k++)n[3*id+k]+=q[k];}
 const out=[];for(let i=0;i<n.length;i+=3)out.push(...unit(Array.from(n.slice(i,i+3))));return out;
}
