// M3.8 offline Golden Scene geometry/staging from WORLD's immutable source. No runtime or collision changes.
export function readGolden(meta,bytes){
 const w=meta.window,n=meta.n,c=meta.cell;
 if(meta.format!=="trail-frontier-golden-scene/1"||meta.contract.seed!==42||meta.contract.worldV!==2||!Number.isInteger(n)||n<2||!Number.isFinite(c)||c<=0||!Number.isFinite(meta.hMin)||!(meta.hStep>0)||bytes.length!==n*n*2||w.maxX-w.minX!==(n-1)*c||w.maxZ-w.minZ!==(n-1)*c)throw Error("golden height contract");
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),h=new Float64Array(n*n);
 for(let i=0;i<h.length;i++)h[i]=meta.hMin+dv.getUint16(i*2,true)*meta.hStep;
 const at=(x,z)=>h[z*n+x];
 function heightAt(x,z){
  const fx=(x-w.minX)/c,fz=(z-w.minZ)/c;
  if(!Number.isFinite(fx)||!Number.isFinite(fz)||fx<0||fz<0||fx>n-1||fz>n-1)throw Error("outside window");
  const ix=Math.min(n-2,Math.floor(fx)),iz=Math.min(n-2,Math.floor(fz)),u=fx-ix,v=fz-iz;
  return (at(ix,iz)*(1-u)+at(ix+1,iz)*u)*(1-v)+(at(ix,iz+1)*(1-u)+at(ix+1,iz+1)*u)*v;
 }
 function normal(ix,iz){
  const a=Math.max(0,ix-1),b=Math.min(n-1,ix+1),d=Math.max(0,iz-1),e=Math.min(n-1,iz+1);
  const dx=(at(b,iz)-at(a,iz))/((b-a)*c),dz=(at(ix,e)-at(ix,d))/((e-d)*c),l=Math.hypot(dx,1,dz);
  return [-dx/l,1/l,-dz/l];
 }
 return {meta,n,c,w,at,heightAt,normal};
}
export function terrainPatch(g,{x0=0,z0=0,x1=g.n-1,z1=g.n-1,step=1}={}){
 if(![x0,z0,x1,z1,step].every(Number.isInteger)||step<1||x0<0||z0<0||x1>=g.n||z1>=g.n||x1<=x0||z1<=z0||(x1-x0)%step||(z1-z0)%step)throw Error("invalid patch");
 const nx=(x1-x0)/step+1,nz=(z1-z0)/step+1,p=[],norm=[],uv=[],indices=[];
 for(let z=z0;z<=z1;z+=step)for(let x=x0;x<=x1;x+=step){
  const wx=g.w.minX+x*g.c,wz=g.w.minZ+z*g.c;
  p.push(wx,g.at(x,z),wz);norm.push(...g.normal(x,z));uv.push(wx,-wz);
 }
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;indices.push(a,c,b,b,c,d);}
 return {p,norm,uv,indices,nx,nz,step,bounds:{x0,z0,x1,z1},triangles:indices.length/3};
}
export function checkpointPatches(g,half=20){
 if(!Number.isInteger(half)||half<4||half>100)throw Error("half extent");
 const cells=Math.ceil(half/g.c);
 return g.meta.checkpoints.map(q=>{
  const x=Math.round((q.x-g.w.minX)/g.c),z=Math.round((q.z-g.w.minZ)/g.c);
  const x0=Math.max(0,x-cells),z0=Math.max(0,z-cells),x1=Math.min(g.n-1,x+cells),z1=Math.min(g.n-1,z+cells);
  return {id:q.id,anchor:{...q,y:g.heightAt(q.x,q.z)},patch:terrainPatch(g,{x0,z0,x1,z1})};
 });
}
export function lodError(g,step){
 if(!Number.isInteger(step)||step<1||(g.n-1)%step)throw Error("unsupported lod");
 let max=0,sum=0,where=null,count=0;
 for(let z=0;z<g.n;z++)for(let x=0;x<g.n;x++){
  const a=Math.min(g.n-1-step,Math.floor(x/step)*step),b=Math.min(g.n-1-step,Math.floor(z/step)*step);
  const u=(x-a)/step,v=(z-b)/step,h00=g.at(a,b),h10=g.at(a+step,b),h01=g.at(a,b+step),h11=g.at(a+step,b+step);
  // Same diagonal and planar triangles as the glTF mesh, not bilinear.
  const h=u+v<=1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
  const err=Math.abs(h-g.at(x,z));if(err>max){max=err;where=[g.w.minX+x*g.c,g.w.minZ+z*g.c];}sum+=err*err;count++;
 }
 return {step,triangles:2*((g.n-1)/step)**2,maxHeightErrorM:max,rmsHeightErrorM:Math.sqrt(sum/count),maxErrorAt:where,sourceSamples:count};
}
export function stageGolden(g){
 const loc=(id,x,z,extra={})=>({id,x,z,y:g.heightAt(x,z),...extra});
 return {seed:42,window:g.w,checkpoints:g.meta.checkpoints.map(q=>loc(q.id,q.x,q.z,{heading:q.heading})),buildings:g.meta.village.buildings.map((b,i)=>loc(b.type+"_"+i,b.x,b.z,{type:b.type,rot:b.rot,r:b.r})),stable:loc("stable",g.meta.stable.x,g.meta.stable.z,{yaw:g.meta.stable.yaw,w:g.meta.stable.w,d:g.meta.stable.d}),trees:g.meta.trees.map(([x,z],i)=>loc("tree_"+i,x,z)),rocks:g.meta.rocks.map(([x,z],i)=>loc("rock_"+i,x,z)),lake:g.meta.lake,waterLevel:g.meta.waterLevel,riverCenterlines:g.meta.rivers};
}
