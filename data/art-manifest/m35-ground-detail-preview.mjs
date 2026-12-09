// M3.5 V10 CPU orthographic mesh raster, same ground before/after. Not native.
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {makeSurfaceSampler,worldMaterial} from "./m35-world-sampling.mjs";
import {REGIONAL_SURFACES,REGION_PROFILES,regionalWeights,mixRegionalMaterials} from "./m35-regional-ground.mjs";
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
export function renderGeometryBoard(size=160,seed=42){
 if(!Number.isInteger(size)||size<64||size>256)throw Error("invalid size");
 const profiles=Object.keys(REGION_PROFILES),span=2.4,width=profiles.length*size,height=2*size,rgb=new Uint8Array(width*height*3);
 const ss=REGIONAL_SURFACES.map(id=>makeSurfaceSampler(bakeWorldSurface(id,128,0,seed),WORLD_SURFACES[id].meters));
 const sat=x=>Math.max(0,Math.min(1,x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const unit=v=>v.map(x=>x/Math.hypot(...v)),L=unit([-.45,.82,-.35]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const encode=x=>Math.round(sat(srgb(sat(x)))*255),metrics=[];
 for(let col=0;col<profiles.length;col++){
  const profile=profiles[col],depth=new Float64Array(size*size).fill(0);
  function put(x,y,c){const j=3*((size+y)*width+col*size+x);for(let k=0;k<3;k++)rgb[j+k]=encode(c[k]);}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const wx=((x+.5)/size-.5)*span,z=((y+.5)/size-.5)*span;
   const p=mixRegionalMaterials(ss.map(s=>worldMaterial(s,wx,z,span/size,seed)),regionalWeights(profile,wx,z,{},seed));
   const q=p.base.map(v=>v*(.35+.85*Math.max(0,dot([p.normal[0],p.normal[2],p.normal[1]],L)))*p.ao);
   put(x,y,q);const a=3*(y*width+col*size+x),b=3*((size+y)*width+col*size+x);rgb.set(rgb.subarray(b,b+3),a);
  }
  const props=scatterGroundDetails({profile,minX:-span/2,minZ:-span/2,maxX:span/2,maxZ:span/2,seed,density:1});
  let tris=0;
  for(const p of props){
   const mesh=groundDetailMesh(p.kind,p.meshSeed,0),cos=Math.cos(p.yaw),sin=Math.sin(p.yaw),vs=[];
   for(let i=0;i<mesh.positions.length;i+=3){const [x,y,z]=mesh.positions.slice(i,i+3).map(v=>v*p.scale);vs.push([p.x+x*cos-z*sin,y,p.z+x*sin+z*cos]);}
   for(let i=0;i<mesh.indices.length;i+=3){
    const inds=mesh.indices.slice(i,i+3),[a,b,c]=inds.map(j=>vs[j]),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]),N=unit([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
    const [A,B,C]=[a,b,c].map(v=>[(v[0]/span+.5)*size,(v[2]/span+.5)*size,v[1]]);
    const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);tris++;if(Math.abs(den)<1e-9)continue;
    const light=.30+.9*Math.max(0,dot(N[1]<0&&mesh.doubleSided?N.map(v=>-v):N,L));
    for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<Math.min(size,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])));x<Math.min(size,Math.ceil(Math.max(A[0],B[0],C[0])));x++){
     const px=x+.5,py=y+.5,wa=((B[1]-C[1])*(px-C[0])+(C[0]-B[0])*(py-C[1]))/den,wb=((C[1]-A[1])*(px-C[0])+(A[0]-C[0])*(py-C[1]))/den,wc=1-wa-wb;
     if(Math.min(wa,wb,wc)<0)continue;const h=wa*A[2]+wb*B[2]+wc*C[2],j=y*size+x;if(h<=depth[j])continue;depth[j]=h;
     put(x,y,[0,1,2].map(k=>light*(wa*mesh.colors[inds[0]*3+k]+wb*mesh.colors[inds[1]*3+k]+wc*mesh.colors[inds[2]*3+k])));
    }
   }
  }
  metrics.push({profile,instances:props.length,triangles:tris,covered:depth.filter(v=>v>0).length/(size*size)});
 }
 return {width,height,rgb,metrics};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out="m35-geometry.ppm",size="160",seed="42"]=process.argv,b=renderGeometryBoard(Number(size),Number(seed));
 await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));console.log(JSON.stringify(b.metrics));
}
