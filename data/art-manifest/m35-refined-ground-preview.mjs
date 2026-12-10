// V10.3 fixed top-view comparison of V10.2 clusters and refined shapes.
// CPU planar contact-shadow approximation; not physical ray-traced lighting.
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {groundCluster} from "./m35-ground-cluster.mjs";
import {refinedGroundMesh} from "./m35-refined-ground.mjs";
import {vertexNormals} from "./m35-ground-cluster-gltf.mjs";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {makeSurfaceSampler,worldMaterial} from "./m35-world-sampling.mjs";
export function renderRefinedBoard(size=192,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid size");
 const kinds=["root_fan","leaf_litter"],width=size*3,height=size*2,rgb=new Uint8Array(width*height*3),metrics=[];
 const sat=x=>Math.max(0,Math.min(1,x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,unit=a=>a.map(v=>v/Math.hypot(...a)),L=unit([-.46,.8,-.38]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 for(let row=0;row<2;row++){
  const kind=kinds[row],span=row?.48:1.05,source="forest_loam",sampler=makeSurfaceSampler(bakeWorldSurface(source,128,0,seed),WORLD_SURFACES[source].meters);
  const ground=new Float64Array(size*size*3);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const p=worldMaterial(sampler,((x+.5)/size-.5)*span,((y+.5)/size-.5)*span,span/size,seed);
   const light=.35+.85*Math.max(0,dot([p.normal[0],p.normal[2],p.normal[1]],L));
   ground.set(p.base.map(v=>v*light*p.ao),(y*size+x)*3);
  }
  for(let col=0;col<3;col++){
   const mesh=col===0?groundCluster(kind,seed,0):refinedGroundMesh(kind,seed,0),norm=vertexNormals(mesh),depth=new Float64Array(size*size),shadow=new Float32Array(size*size),surface=new Float64Array(size*size*3);
   function raster(A,B,C,visit){
    const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-10)return;
    for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
     const u=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,v=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,w=1-u-v;
     if(Math.min(u,v,w)>=0)visit(y*size+x,u,v,w);
    }
   }
   const project=(p,cast=false)=>[(p[0]/span+.5-(cast?Math.max(0,p[1])*L[0]/L[1]/span:0))*size,(p[2]/span+.5-(cast?Math.max(0,p[1])*L[2]/L[1]/span:0))*size,p[1]];
   for(let i=0;i<mesh.indices.length;i+=3){
    const ids=mesh.indices.slice(i,i+3),p=ids.map(k=>mesh.positions.slice(k*3,k*3+3)),[A,B,C]=p.map(v=>project(v));
    if(col===2&&p.some(v=>v[1]>0))raster(...p.map(v=>project(v,true)),j=>shadow[j]=1);
    raster(A,B,C,(j,a,b,c)=>{const h=a*A[2]+b*B[2]+c*C[2];if(h<=depth[j])return;depth[j]=h;
     let n=[0,1,2].map(k=>a*norm[ids[0]*3+k]+b*norm[ids[1]*3+k]+c*norm[ids[2]*3+k]);n=Math.hypot(...n)>1e-9?unit(n):[0,1,0];if(mesh.doubleSided&&n[1]<0)n=n.map(v=>-v);
     const light=.32+.88*Math.max(0,dot(n,L));for(let k=0;k<3;k++)surface[j*3+k]=light*(a*mesh.colors[ids[0]*3+k]+b*mesh.colors[ids[1]*3+k]+c*mesh.colors[ids[2]*3+k]);
    });
   }
   let covered=0,shadowed=0;
   const radius=Math.max(1,Math.round(.012/span*size));
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const j=y*size+x;let shade=0;
    if(col===2&&depth[j]===0){let n=0;for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<size&&yy>=0&&yy<size){shade+=shadow[yy*size+xx];n++;}}shade=.45*shade/n;if(shade>.02)shadowed++;}
    if(depth[j]>0)covered++;
    const dst=3*((row*size+y)*width+col*size+x);for(let k=0;k<3;k++)rgb[dst+k]=Math.round(sat(srgb(sat(depth[j]>0?surface[j*3+k]:ground[j*3+k]*(1-shade))))*255);
   }
   metrics.push({kind,mode:["v10.2","refined","refined_shadow"][col],triangles:mesh.indices.length/3,coverage:covered/(size*size),shadowCoverage:shadowed/(size*size)});
  }
 }
 return {width,height,rgb,metrics};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out="m35-refined.ppm",size="192",seed="42"]=process.argv,b=renderRefinedBoard(Number(size),Number(seed));await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));console.log(JSON.stringify(b.metrics));
}
