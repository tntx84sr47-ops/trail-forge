// V10.11-ART matched top and oblique orthographic CPU study. Not a native render.
import {PATCH,compositionTerrain,compositionWeights} from "./m35-woodland-composition.mjs";
import {understoryMesh,buildUnderstory,carpetAt} from "./m35-woodland-understory.mjs";
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {bakeWorldSurface,WORLD_SURFACES} from "./m35-world-pbr.mjs";
import {makeSurfaceSampler,worldMaterial} from "./m35-world-sampling.mjs";
import {bakeWeatherMaterial} from "./m35-weather-material.mjs";
import {buildRefinedTangents} from "./m35-refined-tangent.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const sat=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);return l>1e-12?a.map(v=>v/l):[0,1,0];};
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const H=(x,z)=>compositionTerrain(x,z).height,L=unit([-.55,.76,-.38]),half=unit([L[0],L[1]+1,L[2]]);
function shade(base,n,ao,rough){
 const nl=Math.max(0,dot(n,L)),nh=Math.max(0,dot(n,half)),nv=Math.max(0,n[1]),a2=rough**4,k=(rough+1)**2/8;
 const D=a2/(Math.PI*(nh*nh*(a2-1)+1)**2),G=nl/(nl*(1-k)+k)*nv/(nv*(1-k)+k),F=.04+.96*(1-half[1])**5;
 const spec=nl>0&&nv>0?D*G*F/(4*nv)*.72:0;
 return base.map(v=>sat(v*(.32*ao+.75*nl)+spec));
}
function sampleMap(m,map,u,v){
 const s=m.size,wrap=m.kind==="bark",coord=x=>wrap?((x%s)+s)%s:Math.max(0,Math.min(s-1,x));
 const x=u*s-.5,y=v*s-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
 return [0,1,2].map(c=>{const f=(x,y)=>{const q=map[4*(coord(y)*s+coord(x))+c]/255;return map===m.albedo?lin(q):q;};return (1-b)*((1-a)*f(ix,iy)+a*f(ix+1,iy))+b*((1-a)*f(ix,iy+1)+a*f(ix+1,iy+1));});
}
function worldMesh(o){
 const plant=["grass","fern","moss"].includes(o.kind);
 const m=plant?understoryMesh(o.kind,o.meshSeed,o.lod):o.kind==="stone"?groundCluster("stone_group",o.meshSeed,o.lod):livingGroundMesh(o.kind==="root"?"root_fan":"leaf_litter",o.meshSeed,o.lod);
 const p=[],c=Math.cos(o.yaw),s=Math.sin(o.yaw);
 for(let i=0;i<m.positions.length;i+=3){
  const q=m.positions.slice(i,i+3).map(v=>v*o.scale);
  if(o.kind==="root"){
   const f=o.placement;p.push(...f.position.map((v,j)=>v+q.reduce((sum,x,k)=>sum+x*f.basis[k][j],0)));
  }else{
   const x=o.x+q[0]*c-q[2]*s,z=o.z+q[0]*s+q[2]*c;
   p.push(x,H(x,z)+q[1]-.002,z);
  }
 }
 const n=new Float64Array(p.length);
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(j=>p.slice(j*3,j*3+3)),q=cross(b.map((v,j)=>v-a[j]),c.map((v,j)=>v-a[j]));for(const id of ids)for(let k=0;k<3;k++)n[id*3+k]+=q[k];}
 for(const [a,b] of m.seams||[])for(let k=0;k<3;k++)n[a*3+k]=n[b*3+k]=n[a*3+k]+n[b*3+k];
 const normals=[];for(let i=0;i<n.length;i+=3)normals.push(...unit(Array.from(n.slice(i,i+3))));
 const result={...m,positions:p,normals};
 return plant||o.kind==="stone"?result:{...result,tangents:buildRefinedTangents(result).tangents};
}
export function renderUnderstoryBoard(size=192,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid board size");
 const study=buildUnderstory(seed),base=study.base.objects.map(o=>({o,m:worldMesh(o)})),plants=study.objects.map(o=>({o,m:worldMesh(o)})),meshes=[base,[...base,...plants]];
 const width=size*2,height=size*2,rgba=new Uint8Array(width*height*4),metrics=[];
 const groundIds=["forest_loam","trail_clay","limestone_outcrop"],samplers=groundIds.map(id=>makeSurfaceSampler(bakeWorldSurface(id,128,0,seed),WORLD_SURFACES[id].meters));
 const materials={};
 for(const kind of ["bark","leaf"])for(let wet=0;wet<3;wet++)materials[kind+wet]=bakeWeatherMaterial(kind,128,{age:.8,wet:wet*.5,moss:.65},seed);
 for(let row=0;row<2;row++)for(let col=0;col<2;col++){
  const span=row?2.3:PATCH,cx=row?-1.22:0,cz=row?-.52:0,palette="spatial",geometry=meshes[col],elevation=row?40*Math.PI/180:Math.PI/2,se=Math.sin(elevation),ce=Math.cos(elevation),centerY=H(cx,cz),view=[0,se,ce];
  const ground=new Float64Array(size*size*3),rgb=new Float64Array(size*size*3),depth=new Float64Array(size*size),objectDepth=new Uint8Array(size*size);
  const screen=(x,y,z)=>[(x-cx)/span*size+size/2,((z-cz)*se-(y-centerY)*ce)/(span*se)*size+size/2,y*se+z*ce];
  let carpetPixels=0,mossPixels=0,terrainPixels=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const wx=cx+((x+.5)/size-.5)*span,target=((y+.5)/size-.5)*span,j=y*size+x;let wz=cz+target;
   for(let i=0;i<12;i++)wz=cz+target+(H(wx,wz)-centerY)*ce/se;
   depth[j]=H(wx,wz)*se+wz*ce;
   if(Math.abs(wx)>PATCH/2||Math.abs(wz)>PATCH/2){rgb.set([.025,.029,.024],j*3);continue;}
   terrainPixels++;const a=compositionWeights(wx,wz,palette),samples=samplers.map(s=>worldMaterial(s,wx,wz,span/size,seed,"repeat"));
   const base=[0,0,0],n=[0,0,0];let ao=0,rough=0;
   for(let k=0;k<3;k++){const q=samples[k],w=a.weights[k];for(let c=0;c<3;c++){base[c]+=q.base[c]*w;n[c]+=q.normal[c]*w;}ao+=q.ao*w;rough+=q.roughness**2*w;}
   // Wetness is a reference modulation of one set, not a water simulation.
   const dx=(H(wx+.01,wz)-H(wx-.01,wz))/.02,dz=(H(wx,wz+.01)-H(wx,wz-.01))/.02;
   let surface=base.map(x=>x*(1-.3*a.wet));
   if(col){const c=carpetAt(wx,wz,seed,span/size);if(c.leaf>.5)carpetPixels++;if(c.moss>.25)mossPixels++;
    surface=surface.map((v,k)=>v*(1-c.leaf)+c.color[k]*(1-.27*a.wet)*c.leaf).map((v,k)=>v*(1-c.moss)+[.075,.13,.032][k]*c.moss);}
   const normal=unit([n[0]-dx,n[2],n[1]-dz]),v=shade(surface,normal,ao,Math.max(.3,Math.sqrt(rough)-.24*a.wet));
   ground.set(v,j*3);rgb.set(v,j*3);
  }
  for(const {o,m} of geometry){
   const plant=["grass","fern","moss"].includes(o.kind),wet=o.signals.moisture,mat=plant||o.kind==="stone"?null:materials[(o.kind==="root"?"bark":"leaf")+Math.round(wet*2)];
   for(let i=0;i<m.indices.length;i+=3){
    const ids=m.indices.slice(i,i+3),p=ids.map(k=>m.positions.slice(k*3,k*3+3)),[A,B,C]=p.map(v=>screen(v[0],v[1],v[2]));
    const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-10)continue;
    for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
     const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<0)continue;
     const j=y*size+x,z=a*A[2]+b*B[2]+c*C[2];if(z<=depth[j])continue;depth[j]=z;objectDepth[j]=1;
     const interp=(ar,stride,k)=>a*ar[ids[0]*stride+k]+b*ar[ids[1]*stride+k]+c*ar[ids[2]*stride+k];
     let n=unit([0,1,2].map(k=>interp(m.normals,3,k))),base=[0,1,2].map(k=>interp(m.colors,3,k)),ao=1,rough=.88;
     if(mat){
      const u=interp(m.uv,2,0),v=interp(m.uv,2,1),t0=[0,1,2].map(k=>interp(m.tangents,4,k)),t=unit(t0.map((x,k)=>x-dot(t0,n)*n[k])),b=cross(n,t).map(x=>x*(interp(m.tangents,4,3)<0?-1:1)),q=unit(sampleMap(mat,mat.normal,u,v).map(x=>2*x-1));
      n=unit(n.map((x,k)=>t[k]*q[0]+b[k]*q[1]+x*q[2]));base=sampleMap(mat,mat.albedo,u,v);[ao,rough]=sampleMap(mat,mat.orm,u,v);
     }else{base=base.map(x=>x*(1-.28*wet));rough=.9-.2*wet;}
     if(plant&&dot(n,view)<0)n=n.map(x=>-x);
     rgb.set(shade(base,n,ao,rough),j*3);
    }
   }
  }
  let visible=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const j=y*size+x,o=4*((row*size+y)*width+col*size+x);if(objectDepth[j])visible++;
   // Cheap contact-darkening diagnostic only, not cast shadow or AO bake.
   let count=0,total=0;if(!objectDepth[j])for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<size&&yy>=0&&yy<size){count+=objectDepth[yy*size+xx];total++;}}
   const dark=total?1-.34*count/total:1;
   for(let k=0;k<3;k++)rgba[o+k]=Math.round(sat(srgb(sat(rgb[j*3+k]*dark)))*255);rgba[o+3]=255;
  }
  metrics.push({row,col,visiblePixels:visible,terrainPixels,carpetPixels,mossPixels});
 }
 return {width,height,rgba,metrics};
}
export function understoryBoardSvg(size=192,seed=42){
 const b=renderUnderstoryBoard(size,seed),uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(b.width,b.height,b.rgba,true)),w=b.width+48,h=b.height+88;
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#242522"/><g fill="#eee9dc" font-family="sans-serif" font-size="11"><text x="12" y="18" font-size="13">M3.5 V10.11-ART | ground cover and understory</text>${["V10.10 dense","V10.11 understory"].map((v,i)=>`<text x="${34+(i+.5)*size}" y="40" text-anchor="middle">${v}</text>`).join("")}<text x="7" y="${48+size/2}" writing-mode="tb">Top 4.8m</text><text x="7" y="${48+size*1.5}" writing-mode="tb">40° detail</text><text x="12" y="${h-12}" font-size="10">Same camera/light per row. CPU, not native.</text></g><image x="34" y="48" width="${b.width}" height="${b.height}" xlink:href="${uri}"/></svg>\n`,metrics:b.metrics};
}
