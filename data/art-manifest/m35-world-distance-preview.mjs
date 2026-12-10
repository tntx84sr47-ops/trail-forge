// Matched-light CPU comparison: each pair repeat/multiscale, rows 1/5/15m.
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {makeSurfaceSampler,worldMaterial,blendWorldMaterials} from "./m35-world-sampling.mjs";
export function renderDistanceBoard(size=96,seed=42){
 if(!Number.isInteger(size)||size<32||size>512)throw Error("invalid panel size");
 const pairs=[["forest_loam","trail_clay"],["river_gravel","coastal_sand"],["limestone_outcrop","mossy_stone"]],distances=[1,5,15],modes=["repeat","multiscale"],width=size*6,height=size*3,rgb=new Uint8Array(width*height*3);
 const samplers=Object.fromEntries(Object.entries(WORLD_SURFACES).map(([id,c])=>[id,makeSurfaceSampler(bakeWorldSurface(id,128,0,seed),c.meters)]));
 const unit=v=>{const len=Math.hypot(...v);return v.map(x=>x/len);},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sat=x=>Math.max(0,Math.min(1,x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const L=unit([-.54,-.30,.52]),V=unit([.50,.28,.75]),H=unit(L.map((x,i)=>x+V[i])),F=.04+.96*(1-sat(dot(V,H)))**5;
 for(let row=0;row<3;row++)for(let pair=0;pair<3;pair++)for(let mode=0;mode<2;mode++){
  const span=2*distances[row]*Math.tan(Math.PI/6),footprint=span/size;
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
   const x=((px+.5)/size-.5)*span,z=((py+.5)/size-.5)*span;
   const edge=.24*Math.sin(z*2.1)+.11*Math.sin(z*4.7),w=sat(.5+(x-edge)/.45);
   const a=worldMaterial(samplers[pairs[pair][0]],x,z,footprint,seed,modes[mode]),b=worldMaterial(samplers[pairs[pair][1]],x,z,footprint,seed,modes[mode]),p=blendWorldMaterials(a,b,w),N=p.normal;
   const nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H)),alpha2=Math.max(.04,p.roughness)**4,den=nh*nh*(alpha2-1)+1,D=alpha2/(Math.PI*den*den),g=n=>2*n/(n+Math.sqrt(alpha2+(1-alpha2)*n*n)+1e-8),spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));
   const j=3*((row*size+py)*width+(pair*2+mode)*size+px);
   for(let c=0;c<3;c++)rgb[j+c]=Math.round(sat(srgb(sat(.25*p.ao*p.base[c]+2.9*nl*((1-F)*p.base[c]/Math.PI+spec))))*255);
  }
 }
 return {width,height,rgb,pairs,distances,modes,footprintNote:"orthographic reference patches; not actual camera perspective or GPU mip selection"};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out="m35-distance.ppm",size="96",seed="42"]=process.argv;
 const b=renderDistanceBoard(Number(size),Number(seed));
 await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));
 console.log(JSON.stringify({pairs:b.pairs,distances:b.distances,modes:b.modes,footprintNote:b.footprintNote}));
}
