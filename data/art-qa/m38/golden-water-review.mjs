// M3.8 static water review from pinned source heights; no physics, shader or runtime changes.
export function waterReview(g,defs){
 const mesh=()=>({p:[],norm:[],uv:[],col:[],indices:[],depth:[],flow:[],triangles:0});
 const lake=mesh(),rivers=mesh(),stats={lakeArea:0,riverArea:0,riverSections:[],ford:null};
 const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
 // Polygon clipping keeps interpolated water surface, source ground and along/across metadata.
 function clip(poly,f){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b);if(fa>=0)out.push(a);if((fa>=0)!==(fb>=0))out.push(mix(a,b,fa/(fa-fb)));}return out;}
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 // Vertex representation x,z,surface,ground,along,across,flowX,flowZ.
 function emit(m,poly,kind){
  let area=0;
  for(let i=1;i+1<poly.length;i++){
   let tri=[poly[0],poly[i],poly[i+1]],a=cross(...tri);
   if(Math.abs(a)<1e-8)continue;
   if(a>0)tri=[tri[0],tri[2],tri[1]];
   const base=m.p.length/3;
   for(const v of tri){
    const depth=Math.max(0,v[2]-v[3]),t=Math.min(1,depth/1.3);
    m.p.push(v[0],v[2]+.03,v[1]);m.norm.push(0,1,0);m.uv.push(kind==="lake"?v[0]/6:v[5],kind==="lake"?-v[1]/6:v[4]/6);
    m.col.push(.11*(1-t)+.025*t,.31*(1-t)+.105*t,.25*(1-t)+.13*t);m.depth.push(depth);m.flow.push(v[6],v[7]);
   }
   m.indices.push(base,base+1,base+2);area+=Math.abs(a)/2;
  }
  m.triangles=m.indices.length/3;return area;
 }
 const L=g.meta.lake,N=96,disc=Array.from({length:N},(_,i)=>[L.x+L.r*Math.cos(i*2*Math.PI/N),L.z+L.r*Math.sin(i*2*Math.PI/N)]);
 const groundTri=(x,z)=>{const a=[g.w.minX+x*g.c,g.w.minZ+z*g.c,g.at(x,z)],b=[a[0]+g.c,a[1],g.at(x+1,z)],c=[a[0],a[1]+g.c,g.at(x,z+1)],d=[b[0],c[1],g.at(x+1,z+1)];return [[a,b,c],[b,d,c]];};
 // Ground triangles match protected 2m terrain. Lake clipped against actual triangle height and authored 92m disc.
 for(let z=0;z<g.n-1;z++)for(let x=0;x<g.n-1;x++){
  const wx=g.w.minX+x*g.c+g.c/2,wz=g.w.minZ+z*g.c+g.c/2,dist=Math.hypot(wx-L.x,wz-L.z);
  if(dist>L.r+g.c/Math.SQRT2)continue;
  for(const tri of groundTri(x,z)){
   let poly=tri.map(v=>[v[0],v[1],g.meta.waterLevel,v[2],0,0,0,0]);
   poly=clip(poly,v=>v[2]-v[3]-.05);
   if(dist>L.r*Math.cos(Math.PI/N)-g.c/Math.SQRT2)for(let k=0;k<N&&poly.length>=3;k++)poly=clip(poly,v=>cross(disc[k],disc[(k+1)%N],v));
   stats.lakeArea+=emit(lake,poly,"lake");
  }
 }
 // Physical authored width, not the widened 6m live shader ribbon (the protected terrain is 2m).
 for(const r of g.meta.rivers){
  const def=defs.find(d=>d.id===r.id);if(!def||!(def.width>0))throw Error("missing river width");
  const pts=r.pts,half=def.width/2;let along=0,sectionArea=0,previous=null,rises=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)throw Error("river tangent");
   if(i){along+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);if(p[2]>pts[i-1][2]+.011)rises++;}
   const nx=-dz/len,nz=dx/len,ux=dx/len,uz=dz/len;
   const pair=[-1,1].map(sign=>[p[0]+nx*half*sign,p[1]+nz*half*sign,p[2],0,along,(sign+1)/2,ux,uz]);
   if(previous)for(const tr of [[previous[0],previous[1],pair[0]],[previous[1],pair[1],pair[0]]]){
    const xmin=Math.max(0,Math.floor((Math.min(...tr.map(v=>v[0]))-g.w.minX)/g.c)),xmax=Math.min(g.n-2,Math.floor((Math.max(...tr.map(v=>v[0]))-g.w.minX)/g.c)),zmin=Math.max(0,Math.floor((Math.min(...tr.map(v=>v[1]))-g.w.minZ)/g.c)),zmax=Math.min(g.n-2,Math.floor((Math.max(...tr.map(v=>v[1]))-g.w.minZ)/g.c));
    for(let z=zmin;z<=zmax;z++)for(let x=xmin;x<=xmax;x++)for(const gt of groundTri(x,z)){
     let poly=tr;for(let k=0;k<3&&poly.length>=3;k++)poly=clip(poly,v=>cross(gt[k],gt[(k+1)%3],v));
     if(poly.length<3)continue;
     const [a,b,c]=gt,A=cross(a,b,c);
     poly=poly.map(v=>{const q=[...v],u=cross(a,v,c)/A,w=cross(a,b,v)/A;q[3]=a[2]+u*(b[2]-a[2])+w*(c[2]-a[2]);return q;});
     poly=clip(poly,v=>v[2]-v[3]-.05);
     // Lake overlap remains a review item; do not alter authoritative surfaces.
     sectionArea+=emit(rivers,poly,"river");
    }
   }
   previous=pair;
  }
  stats.riverArea+=sectionArea;stats.riverSections.push({id:r.id,width:def.width,points:pts.length,areaM2:sectionArea,downstreamRises:rises});
 }
 const f=g.meta.ford,r=g.meta.rivers.find(r=>r.id==="lake_outflow"),q=r.pts.find(p=>p[0]===f.x&&p[1]===f.z);
 if(!q)throw Error("ford missing");stats.ford={x:f.x,z:f.z,surfaceM:q[2],groundBilinearM:g.heightAt(f.x,f.z),depthM:q[2]-g.heightAt(f.x,f.z),exportDepthM:f.depth};
 return {lake,rivers,stats};
}
export function auditWaterReview(g,result){
 const out={};
 for(const key of ["lake","rivers"]){
  const m=result[key],n=m.p.length/3;let minDepth=Infinity,maxDepth=0,area=0;
  if(m.indices.length!==n||m.norm.length!==m.p.length||m.uv.length!==n*2||m.depth.length!==n||m.flow.length!==n*2)throw Error("water attribute count");
  for(let i=0;i<n;i++){const x=m.p[i*3],z=m.p[i*3+2],depth=m.depth[i];if(x<g.w.minX-1e-7||x>g.w.maxX+1e-7||z<g.w.minZ-1e-7||z>g.w.maxZ+1e-7||depth<.05-1e-7||![x,z,depth,m.p[i*3+1]].every(Number.isFinite))throw Error("invalid water vertex");minDepth=Math.min(minDepth,depth);maxDepth=Math.max(maxDepth,depth);}
  for(let i=0;i<n;i+=3){const [a,b,c]=[i,i+1,i+2].map(j=>m.p.slice(j*3,j*3+3));const y=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);if(y<=0)throw Error("water winding");area+=y/2;}
  out[key]={vertices:n,triangles:m.triangles,minDepthM:minDepth,maxDepthM:maxDepth,areaM2:area};
 }
 return out;
}

export function appendWaterReview(doc,result,encode){
 const d=JSON.parse(JSON.stringify(doc)),report={};
 for(const k of ["nodes","meshes","materials","buffers","bufferViews","accessors"])d[k]??=[];
 for(const key of ["lake","rivers"]){
  const m=result[key],p=[],uv=[],col=[],dep=[],flow=[],idx=[],ids=new Map(),norm=[];
  for(let i=0;i<m.p.length/3;i++){
   const v=[...m.p.slice(i*3,i*3+3),...m.uv.slice(i*2,i*2+2),...m.col.slice(i*3,i*3+3),m.depth[i],...m.flow.slice(i*2,i*2+2)].map(Math.fround);
   const k=v.join(",");let j=ids.get(k);
   if(j===undefined){j=p.length/3;ids.set(k,j);p.push(...v.slice(0,3));uv.push(...v.slice(3,5));col.push(...v.slice(5,8));dep.push(v[8]);flow.push(...v.slice(9,11));norm.push(0,1,0);}
   idx.push(j);
  }
  const n=p.length/3,put=(a,type,count,component=5126,target=34962,bounds=false)=>{
   const bytes=new Uint8Array(a.length*(component===5123?2:4)),dv=new DataView(bytes.buffer);
   a.forEach((v,i)=>{if(!Number.isFinite(v))throw Error("bad attribute");if(component===5123)dv.setUint16(i*2,v,true);else if(component===5125)dv.setUint32(i*4,v,true);else dv.setFloat32(i*4,v,true);});
   const b=d.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encode(bytes)})-1,view=d.bufferViews.push({buffer:b,byteLength:bytes.length,target})-1,a0={bufferView:view,componentType:component,count,type};
   if(bounds){const k=type==="VEC3"?3:1,min=Array(k).fill(Infinity),max=Array(k).fill(-Infinity);for(let i=0;i<a.length;i++){const v=component===5126?Math.fround(a[i]):a[i];min[i%k]=Math.min(min[i%k],v);max[i%k]=Math.max(max[i%k],v);}a0.min=min;a0.max=max;}
   return d.accessors.push(a0)-1;
  };
  // Keep glTF compatible diagnostic channels; depth and flow are custom attributes, not shader implementations.
  const POSITION=put(p,"VEC3",n,5126,34962,true),NORMAL=put(norm,"VEC3",n),TEXCOORD_0=put(uv,"VEC2",n),COLOR_0=put(col,"VEC3",n),_DEPTH=put(dep,"SCALAR",n),_FLOW=put(flow,"VEC2",n),indices=put(idx,"SCALAR",idx.length,n<=65536?5123:5125,34963,true);
  const material=d.materials.push({name:key+"_static_water_review",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.22},doubleSided:false})-1;
  const mesh=d.meshes.push({primitives:[{attributes:{POSITION,NORMAL,TEXCOORD_0,COLOR_0,_DEPTH,_FLOW},indices,material}]})-1;
  d.scenes[d.scene].nodes.push(d.nodes.push({name:key+"_water_review",mesh})-1);
  report[key]={vertices:n,triangles:idx.length/3,originalVertices:m.p.length/3};
 }
 d.extras={...d.extras,waterReview:report,waterVisual:"opaque diagnostic PBR, depth palette and flat up normals; no reflection, current or physics",waterOverlapUnresolved:true};
 return d;
}

export function waterTerrainFit(g,result,tiles,buildTile){
 const tileSize=10,cache=new Map(tiles.map(t=>[t.x+","+t.z,t]));
 function sample(x,z){
  const fx=(x-g.w.minX)/g.c,fz=(z-g.w.minZ)/g.c;
  const ix=Math.min(g.n-1-tileSize,Math.max(0,Math.floor(fx/tileSize)*tileSize)),iz=Math.min(g.n-1-tileSize,Math.max(0,Math.floor(fz/tileSize)*tileSize)),key=ix+","+iz;
  const row=cache.get(key);if(!row)throw Error("missing tile");
  if(!row.mesh)row.mesh=buildTile(g,ix,iz,tileSize,row.step);
  const m=row.mesh;
  for(let i=0;i<m.indices.length;i+=3){
   const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.p.slice(j*3,j*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]),d=[x-a[0],z-a[2]],det=u[0]*v[2]-u[2]*v[0];
   const s=(d[0]*v[2]-d[1]*v[0])/det,t=(u[0]*d[1]-u[2]*d[0])/det;
   if(s>=-1e-8&&t>=-1e-8&&s+t<=1+1e-8)return a[1]+s*u[1]+t*v[1];
  }
  throw Error("uncovered water sample");
 }
 const out={};
 for(const key of ["lake","rivers"]){
  const m=result[key],seen=new Set();let samples=0,maxDelta=0,hidden=0,belowDry=0,minDepth=Infinity;
  for(let i=0;i<m.p.length/3;i++){
   const [x,y,z]=m.p.slice(i*3,i*3+3),id=[x,y,z].map(Math.fround).join(",");if(seen.has(id))continue;seen.add(id);
   const surface=y-.03,depth=surface-sample(x,z);samples++;maxDelta=Math.max(maxDelta,Math.abs(depth-m.depth[i]));minDepth=Math.min(minDepth,depth);if(depth<-.03)hidden++;if(depth<.05-1e-7)belowDry++;
  }
  out[key]={samples,maxDepthChangeM:maxDelta,minDepthM:minDepth,hiddenVertices:hidden,belowOriginalWetThreshold:belowDry};
 }
 // Vertex diagnostic only, not a continuous overlap or visibility proof.
 return out;
}
