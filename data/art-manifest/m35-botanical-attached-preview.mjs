// Matched close-up CPU perspective comparison of actual meshes.
import {attachedBotanicalMesh} from "./m35-botanical-attached.mjs";
import {bakeGreen} from "./m35-green-material.mjs";
import {buildRefinedTangents} from "./m35-refined-tangent.mjs";
import {botanicalMesh,botanicalNormals,windBotanical} from "./m35-botanical.mjs";
import {plantLight} from "./m35-botanical-light.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>a.map(x=>x/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sat=x=>Math.max(0,Math.min(1,x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function attachedBotanicalBoard(size=208,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid size");
 const width=size*3,height=size*2,rgba=new Uint8Array(width*height*4),metrics=[];
 for(const [row,kind] of ["grass","fern"].entries())for(let col=0;col<3;col++){
  const lod=col===2?0:1,mesh=col?attachedBotanicalMesh(kind,seed,lod):botanicalMesh(kind,seed,lod),m=windBotanical(mesh,.75,[0,0],.7,seed),normals=botanicalNormals(m),maps=bakeGreen(kind,128,seed);
  const eye=kind==="grass"?[.26,.22,.40]:[.38,.29,.54],target=[0,.075,0],view=unit(eye.map((x,j)=>x-target[j])),right=unit(cross([0,1,0],view)),up=cross(view,right),light=unit([-.4,.65,-.55]),focal=size*1.18;
  const project=p=>{const q=p.map((x,j)=>x-eye[j]),d=-dot(q,view);return [size*.5+focal*dot(q,right)/d,size*.5-focal*dot(q,up)/d,d];};
  const depth=new Float64Array(size*size).fill(Infinity),rgb=new Float64Array(size*size*3),ground=new Array(size*size),shadow=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const ray=view.map((v,k)=>-v+right[k]*(x+.5-size*.5)/focal-up[k]*(y+.5-size*.5)/focal),t=-eye[1]/ray[1],j=y*size+x;
   if(t>0){const p=eye.map((v,k)=>v+t*ray[k]);ground[j]=p;depth[j]=t;const g=.047+.006*Math.sin(p[0]*13)*Math.sin(p[2]*11);rgb.set([g*1.28,g,g*.67],j*3);}else rgb.set([.032,.04,.029],j*3);
  }
  function raster(p,fn){
   const [A,B,C]=p.map(project),den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if([A,B,C].some(v=>v[2]<=0)||Math.abs(den)<1e-9)return;
   for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
    const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;
    if(Math.min(a,b,c)<0)continue;const q=[a/A[2],b/B[2],c/C[2]],s=q.reduce((x,y)=>x+y,0);fn(y*size+x,1/s,q.map(v=>v/s));
   }
  }
  for(let i=0;i<m.indices.length;i+=3){const p=m.indices.slice(i,i+3).map(j=>m.positions.slice(3*j,3*j+3));raster(p.map(v=>[v[0]-light[0]*v[1]/light[1],0,v[2]-light[2]*v[1]/light[1]]),j=>shadow[j]=1);}
  for(let j=0;j<shadow.length;j++)if(shadow[j]&&ground[j])for(let k=0;k<3;k++)rgb[3*j+k]*=.52;
  const visible=new Uint8Array(size*size),tangents=col?buildRefinedTangents({...m,normals,seams:[]}).tangents:[];
  for(let i=0;i<m.indices.length;i+=3){
   const ids=m.indices.slice(i,i+3),p=ids.map(j=>m.positions.slice(j*3,j*3+3));
   raster(p,(j,d,w)=>{if(d>=depth[j])return;depth[j]=d;visible[j]=1;const interp=(a,s,k)=>ids.reduce((v,id,i)=>v+w[i]*a[id*s+k],0);
    let n=unit([0,1,2].map(k=>interp(normals,3,k))),base=[0,1,2].map(k=>interp(m.colors,3,k)),uv=[interp(m.uv,2,0),interp(m.uv,2,1)];
    if(col){const ix=Math.min(maps.size-1,Math.max(0,Math.floor(uv[0]*maps.size))),iy=Math.min(maps.size-1,Math.max(0,Math.floor(uv[1]*maps.size))),o=4*(iy*maps.size+ix),lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
      base=base.map((v,k)=>.30*v+.70*lin(maps.albedo[o+k]/255));
      const t=unit([0,1,2].map(k=>interp(tangents,4,k))),b=cross(n,t).map(x=>x*(interp(tangents,4,3)<0?-1:1)),q=unit([0,1,2].map(k=>maps.normal[o+k]/127.5-1));n=unit(n.map((x,k)=>t[k]*q[0]+b[k]*q[1]+x*q[2]));
      const back=Math.max(0,-dot(dot(n,view)<0?n.map(x=>-x):n,light)),trans=back*(1-maps.thickness[o]/255)*.10;const c=plantLight(base,n,light,view,uv,kind,.25);rgb.set(c.map((x,k)=>sat(x+trans*base[k]*[.7,1,.4][k])),3*j);
    }else rgb.set(plantLight(base,n,light,view,uv,kind,.25),3*j);
   });
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const j=y*size+x,o=4*((row*size+y)*width+col*size+x);for(let k=0;k<3;k++)rgba[o+k]=Math.round(sat(srgb(sat(rgb[3*j+k])))*255);rgba[o+3]=255;}
  metrics.push({kind,variant:["previous low","attached low","attached near"][col],triangles:m.indices.length/3,visiblePixels:visible.reduce((s,v)=>s+v,0),shadowPixels:shadow.reduce((s,v)=>s+v,0)});
 }
 const uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(width,height,rgba,true)),w=width+36,h=height+74;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#242822"/><g fill="#efe8d8" font-family="sans-serif" font-size="12"><text x="12" y="19">V10.13-ART | green botanical surface study</text>${["V10.12 low","V10.13 low","V10.13 near"].map((v,i)=>`<text x="${24+(i+.5)*size}" y="36" text-anchor="middle">${v}</text>`).join("")}<text x="6" y="${42+size/2}" writing-mode="tb">Grass</text><text x="6" y="${42+size*1.5}" writing-mode="tb">Fern</text><text x="12" y="${h-12}" font-size="10">Matched wind/light. CPU reference, not native.</text></g><image x="24" y="42" width="${width}" height="${height}" xlink:href="${uri}"/></svg>\n`;
 return {svg,metrics};
}
