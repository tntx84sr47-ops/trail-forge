export const finishSource="// House A only: inside-facing finish, original exterior and furniture retained.\nfunction finishPilotRoom(m){\n const bottom=.02,top=2.10,found=.30;\n const door=[-1.56,-.54,0,2.00],frontWindow=[.725,1.275,.87,1.52],sideWindow=[-.25,.25,.87,1.47];\n const faces=[\n  [0,1.51,0,3.60,[door,frontWindow]],\n  [0,-1.51,Math.PI,3.60,[]],\n  [1.80,0,Math.PI/2,3.02,[sideWindow]],\n  [-1.80,0,-Math.PI/2,3.02,[sideWindow]]\n ];\n for(const [x,z,yaw,width,holes] of faces)m.at(x,found,z,yaw,()=>{\n  const wall=m.p('wall'),t=m.p('main');\n  // Local -Z points into room. Match the existing cut aperture coordinates.\n  for(const [l,r,b,h] of facadeSubtract([-width/2,width/2,bottom,top],holes))\n   wall.quad([r,b,0],[l,b,0],[l,h,0],[r,h,0],C.white);\n  // Thin skirting only, segmented at doorway; no false trim across open threshold.\n  for(const [l,r,b,h] of facadeSubtract([-width/2,width/2,.04,.125],holes))\n   t.box((l+r)/2,(b+h)/2,-.012,r-l,h-b,.024,C.timber);\n  for(const [l,r,b,h] of holes){\n   // Inward surround just outside the cutout, without reducing opening width.\n   const side=.045;\n   for(const u of [l-side/2,r+side/2])t.box(u,(Math.max(b,.04)+h)/2,-.018,side,h-Math.max(b,.04),.036,C.trim);\n   t.box((l+r)/2,h+side/2,-.018,r-l+side*2,side,.036,C.trim);\n   if(b>.04)t.box((l+r)/2,b-side/2,-.025,r-l+side*2,side,.05,C.trim);\n  }\n });\n // Close the visible ceiling below the unchanged roof soffit. Seams are backed by it.\n const t=m.p('main'),y=2.415;\n for(let i=0;i<12;i++){\n  const w=.30,x=-1.8+(i+.5)*w;\n  t.box(x,y,0,w-.004,.050,3.02,shade(C.timberLt,.86+.18*hash(800+i)));\n }\n}\n";
export function finishVariant(src,code){
 const at="function cottage(opts) {";
 if(src.split(at).length!==2)throw Error("cottage drift");
 src=src.replace(at,code+"\n"+at);
 const hook="const pilotLayout=furnishHouseA(pilotHouse);";
 if(src.split(hook).length!==2)throw Error("pilot drift");
 return src.replace(hook,hook+"\nfinishPilotRoom(pilotHouse);");
}
export function finishAudit(old,open,closed,doorAudit){
 let checks=0;const ok=(x,m)=>{checks++;if(!x)throw Error(m)};
 for(const [key,p] of old.prims){const q=open.prims.get(key);for(const k of ["pos","nor","col"])ok(p[k].every((x,i)=>Math.fround(x)===Math.fround(q[k][i])),"prefix "+key+" "+k);}
 for(const m of [open,closed])for(const [key,p] of m.prims){ok(p.pos.length===p.nor.length&&p.pos.length===p.col.length,"channel");ok(p.pos.every(Number.isFinite)&&p.nor.every(Number.isFinite)&&p.col.every(Number.isFinite),"finite");for(let i=0;i<p.pos.length;i+=9){const a=p.pos.slice(i,i+3),u=p.pos.slice(i+3,i+6).map((x,j)=>x-a[j]),v=p.pos.slice(i+6,i+9).map((x,j)=>x-a[j]);ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,"degenerate "+key);}}
 const additions=new Map([...open.prims].map(([k,p])=>[k,{pos:p.pos.slice(old.prims.get(k).pos.length),nor:p.nor.slice(old.prims.get(k).nor.length)}]));
 function hit(model,origin,dir){
  let best=null;
  for(const [key,p] of model)for(let i=0;i<p.pos.length;i+=9){
   const a=p.pos.slice(i,i+3),u=p.pos.slice(i+3,i+6).map((x,j)=>x-a[j]),v=p.pos.slice(i+6,i+9).map((x,j)=>x-a[j]);
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0);
   const h=cross(dir,v),det=dot(u,h);if(Math.abs(det)<1e-10)continue;
   const s=origin.map((x,j)=>x-a[j]),b=dot(s,h)/det;if(b< -1e-7||b>1+1e-7)continue;
   const q=cross(s,u),c=dot(dir,q)/det;if(c< -1e-7||b+c>1+1e-7)continue;
   const t=dot(v,q)/det;if(t>=0&&(!best||t<best.t))best={t,key,n:p.nor.slice(i,i+3)};
  }return best;
 }
 let wallSamples=0,ceilingSamples=0,windowSamples=0;
 const faces=[[0,1.51,0,3.60,[[-1.56,-.54,0,2],[.725,1.275,.87,1.52]]],[0,-1.51,Math.PI,3.60,[]],[1.8,0,Math.PI/2,3.02,[[-.25,.25,.87,1.47]]],[-1.8,0,-Math.PI/2,3.02,[[-.25,.25,.87,1.47]]]];
 for(const [x,z,rot,w,holes] of faces){const s=Math.sin(rot),c=Math.cos(rot),v=[s,0,c];
  for(let u=-w/2+.075;u<w/2-.05;u+=.15)for(let y=.18;y<1.95;y+=.13){
   if(holes.some(([l,r,b,h])=>u>=l-.06&&u<=r+.06&&y>=b-.06&&y<=h+.06))continue;
   const p=[x+u*c-.07*s,.3+y,z-u*s-.07*c],a=hit(additions,p,v);
   ok(a&&a.key==="wall"&&Math.abs(a.t-.07)<1e-6,"wall coverage");ok(a.n.reduce((q,k,j)=>q+k*v[j],0)<-.999,"inward normal");wallSamples++;
  }
 }
 // Check solid ceiling boards away from the designed 4mm seams.
 for(let i=0;i<12;i++)for(let j=0;j<9;j++){const x=-1.8+(i+.5)*.30,z=-1.35+j*.3375,a=hit(additions,[x,2.1,z],[0,1,0]);ok(a&&a.key==="main"&&Math.abs(a.t-.29)<1e-6,"ceiling");ok(a.n[1]<-.999,"ceiling normal");ceilingSamples++;}
 for(const [x,z,rot,w,h] of [[1,1.6,0,.55,.65],[1.9,0,Math.PI/2,.5,.6],[-1.9,0,-Math.PI/2,.5,.6]]){const s=Math.sin(rot),c=Math.cos(rot);for(const u of [-.25,.25])for(const v of [.2,.4,.65,.8]){
  const p=[x+u*w*c-.26*s,1.17+v*h,z-u*w*s-.26*c],d=[s,0,c],before=hit(old.prims,p,d),after=hit(open.prims,p,d);
  ok(before&&after&&before.key==="glass"&&after.key==="glass"&&Math.abs(before.t-after.t)<1e-7,"pane blocked");windowSamples++;
 }}
 const door=doorAudit(closed,open);ok(door.blockedOpen===0&&door.blockedClosed>0,"door regression");
 return {checks,wallSamples,ceilingSamples,windowSamples,door,added:Object.fromEntries([...additions].map(([k,p])=>[k,p.pos.length/9]))};
}
