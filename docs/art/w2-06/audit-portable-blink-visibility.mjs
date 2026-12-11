// CPU orthographic front-depth diagnostic, no texture or renderer.
export function auditBlinkVisibility(face,eyes){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function read(g){const b=new Uint8Array(g.buffers[0].byteLength);let n=0,a=0,k=0;for(const c of g.buffers[0].uri.split(",")[1]){if(c==="=")break;a=(a<<6)|abc.indexOf(c);k+=6;if(k>=8){k-=8;b[n++]=(a>>>k)&255;}}if(n!==b.length)throw Error("buffer");return i=>{const x=g.accessors[i],v=g.bufferViews[x.bufferView],o=(v.byteOffset||0)+(x.byteOffset||0),l=x.count*(x.type==="VEC3"?3:x.type==="VEC2"?2:1);return Array.from(x.componentType===5126?new Float32Array(b.buffer,o,l):new Uint16Array(b.buffer,o,l));};}
 const F=read(face),E=read(eyes),pr=face.meshes[0].primitives[0],p=F(pr.attributes.POSITION),ix=F(pr.indices),d=pr.targets.map(t=>F(t.POSITION));
 const rows=[];
 function raster(pos,idx,center,angle,N){
  const depth=new Float64Array(N*N);depth.fill(-Infinity);
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),scale=N/.05;
  const pts=[];for(let i=0;i<pos.length;i+=3){const x=pos[i]-center[0],y=pos[i+1]-center[1],z=pos[i+2]-center[2];pts.push([N*.5+scale*(x*c-z*s),N*.5-scale*y,x*s+z*c]);}
  for(let j=0;j<idx.length;j+=3){const [A,B,C]=idx.slice(j,j+3).map(i=>pts[i]);const xmin=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),xmax=Math.min(N-1,Math.floor(Math.max(A[0],B[0],C[0])-.5)),ymin=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])-.5)),ymax=Math.min(N-1,Math.floor(Math.max(A[1],B[1],C[1])-.5));
   if(xmin>xmax||ymin>ymax)continue;
   const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-12)continue;
   for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){const u=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,v=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-9)continue;const z=u*A[2]+v*B[2]+w*C[2],i=y*N+x;if(z>depth[i])depth[i]=z;}
  }return depth;
 }
 for(const N of [128,256])for(const angle of [-15,0,15])for(const n of eyes.nodes){
  const ep=eyes.meshes[n.mesh].primitives[0],eye=E(ep.attributes.POSITION).map((x,i)=>x+n.translation[i%3]),eyeDepth=raster(eye,E(ep.indices),n.translation,angle,N);
  const silhouette=eyeDepth.reduce((a,x)=>a+Number(Number.isFinite(x)),0);
  for(const closure of [0,.25,.5,.75,1]){
   const fp=p.map((x,i)=>x+closure*(d[0][i]+d[1][i])),skin=raster(fp,ix,n.translation,angle,N);
   let visible=0,clear=0;
   for(let i=0;i<skin.length;i++)if(Number.isFinite(eyeDepth[i])&&eyeDepth[i]>skin[i]+1e-6){visible++;if(!Number.isFinite(skin[i]))clear++;}
   rows.push({N,angle,eye:n.name,closure,silhouette,visible,clear,visibleFraction:visible/silhouette});
  }
 }
 const end=rows.filter(r=>r.N===256&&r.closure===1).map(r=>({...r,neutral:rows.find(b=>b.N===r.N&&b.angle===r.angle&&b.eye===r.eye&&b.closure===0).visibleFraction}));const agreement=rows.filter(r=>r.N===256).map(r=>Math.abs(r.visibleFraction-rows.find(b=>b.N===128&&b.angle===r.angle&&b.eye===r.eye&&b.closure===r.closure).visibleFraction));
 return {rows,summary:{observations:rows.length,maxResolutionDifference:Math.max(...agreement),fullClosure:end.map(r=>({eye:r.eye,angle:r.angle,neutral:r.neutral,full:r.visibleFraction,remainingVsNeutral:r.visibleFraction/r.neutral}))}};
}
