// Partition the existing welded review mesh without changing any triangles.
// Offline geometry and conservative camera-frustum estimates, no live renderer.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);if(!(l>1e-9))throw Error('zero axis');return a.map(v=>v/l);};
export function partitionCorridor(mesh,window,span){
 if(!Number.isFinite(span)||span<=0||mesh.p.length%3||mesh.indices.length%3||mesh.norm.length!==mesh.p.length||mesh.uv.length!==mesh.p.length/3*2||![window.minX,window.minZ,window.maxX,window.maxZ].every(Number.isFinite)||window.maxX<=window.minX||window.maxZ<=window.minZ)throw Error('partition contract');
 const cells=new Map(),count=mesh.p.length/3,nx=Math.ceil((window.maxX-window.minX)/span),nz=Math.ceil((window.maxZ-window.minZ)/span);
 for(let i=0;i<mesh.indices.length;i+=3){
  const tri=mesh.indices.slice(i,i+3);if(tri.some(j=>!Number.isInteger(j)||j<0||j>=count))throw Error('index');
  const xyz=tri.map(j=>mesh.p.slice(j*3,j*3+3).map(Math.fround));
  if(xyz.some(v=>!v.every(Number.isFinite)||v[0]<window.minX-1e-5||v[0]>window.maxX+1e-5||v[2]<window.minZ-1e-5||v[2]>window.maxZ+1e-5))throw Error('position');
  const center=[0,2].map(k=>xyz.reduce((s,v)=>s+v[k],0)/3);
  const x=Math.max(0,Math.min(nx-1,Math.floor((center[0]-window.minX)/span))),z=Math.max(0,Math.min(nz-1,Math.floor((center[1]-window.minZ)/span))),key=x+','+z;
  let c=cells.get(key);if(!c){c={x,z,p:[],norm:[],uv:[],indices:[],sourceVertices:[],sourceTriangles:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],ids:new Map()};cells.set(key,c);}
  c.sourceTriangles.push(i/3);
  for(let k=0;k<3;k++){const j=tri[k],v=xyz[k];if(!c.ids.has(j)){c.ids.set(j,c.sourceVertices.length);c.sourceVertices.push(j);c.p.push(...v);c.norm.push(...mesh.norm.slice(j*3,j*3+3).map(Math.fround));c.uv.push(...mesh.uv.slice(j*2,j*2+2).map(Math.fround));for(let d=0;d<3;d++){c.min[d]=Math.min(c.min[d],v[d]);c.max[d]=Math.max(c.max[d],v[d]);}}
   c.indices.push(c.ids.get(j));
  }
 }
 return [...cells.values()].sort((a,b)=>a.z-b.z||a.x-b.x).map(({ids,...c})=>({...c,triangles:c.indices.length/3,vertices:c.p.length/3}));
}
export function benchCamera(g,spot,contract,phase,aspect=956/440){
 const c=contract.camera,h=spot.heading+phase*contract.orbitTurns*2*Math.PI,dx=Math.sin(h),dz=Math.cos(h),gy=g.heightAt(spot.px,spot.pz),ly=g.heightAt(spot.px+dx*c.look,spot.pz+dz*c.look);
 return {eye:[spot.px-dx*c.back,gy+c.up,spot.pz-dz*c.back],target:[spot.px+dx*c.look,Math.max(gy+c.lookUp,ly+c.lookUp),spot.pz+dz*c.look],fovY:c.fovY,aspect,near:c.near,far:c.far};
}
export function cameraPlanes(camera){
 const {eye,target,fovY,aspect,near,far}=camera;if(![...eye,...target,fovY,aspect,near,far].every(Number.isFinite)||!(fovY>0&&fovY<180&&aspect>0&&near>0&&far>near))throw Error('camera');
 const f=unit(sub(target,eye)),r=unit(cross(f,[0,1,0])),u=cross(r,f),v=Math.tan(fovY*Math.PI/360),h=v*aspect;
 const plane=(axis,scale,sign)=>f.map((x,i)=>x*scale+axis[i]*sign);
 return [{n:f,d:-near},{n:f.map(x=>-x),d:far},{n:plane(r,h,1),d:0},{n:plane(r,h,-1),d:0},{n:plane(u,v,1),d:0},{n:plane(u,v,-1),d:0}].map(p=>({...p,d:p.d-dot(p.n,eye)}));
}
export function boxPossiblyVisible(box,planes,epsilon=1e-5){
 // Support vertex gives maximum signed distance. Reject only if whole box lies outside a plane.
 return planes.every(({n,d})=>dot(n,n.map((v,i)=>v>=0?box.max[i]:box.min[i]))+d>=-epsilon);
}
export function corridorView(chunks,camera){
 const planes=cameraPlanes(camera),visible=chunks.filter(c=>boxPossiblyVisible(c,planes));
 return {blocks:visible.length,triangles:visible.reduce((s,c)=>s+c.triangles,0),vertices:visible.reduce((s,c)=>s+c.vertices,0)};
}
