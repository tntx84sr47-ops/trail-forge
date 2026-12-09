// Fixed-light CPU regional palette study, not a world screenshot.
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {enrichGround} from "./m35-world-details.mjs";
import {makeSurfaceSampler,worldMaterial} from "./m35-world-sampling.mjs";
import {REGIONAL_SURFACES,REGION_PROFILES,regionalWeights,mixRegionalMaterials} from "./m35-regional-ground.mjs";
export function renderRegionalBoard(size=96,seed=42){
 if(!Number.isInteger(size)||size<32||size>256)throw Error("invalid board size");
 const profiles=Object.keys(REGION_PROFILES),width=size*profiles.length,height=size*2,rgb=new Uint8Array(width*height*3),span=5;
 const ss=REGIONAL_SURFACES.map(id=>{const c=WORLD_SURFACES[id];return makeSurfaceSampler(enrichGround(id,bakeWorldSurface(id,128,0,seed),c.meters,0,seed),c.meters);});
 const sat=x=>Math.max(0,Math.min(1,x)),unit=v=>v.map(x=>x/Math.hypot(...v)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const L=unit([-.54,-.30,.52]),V=unit([.50,.28,.75]),H=unit(L.map((x,i)=>x+V[i])),F=.04+.96*(1-sat(dot(V,H)))**5;
 const metrics=profiles.map(profile=>({profile,weights:Array(6).fill(0),meanColorDelta:0}));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wx=((x+.5)/size-.5)*span,z=((y+.5)/size-.5)*span;
  const samples=ss.map(s=>worldMaterial(s,wx,z,span/size,seed));
  const baseline=mixRegionalMaterials(samples,regionalWeights(profiles[0],wx,z,{},seed,"uniform"));
  for(let col=0;col<profiles.length;col++){
   const w=regionalWeights(profiles[col],wx,z,{},seed),candidate=mixRegionalMaterials(samples,w);
   w.forEach((v,i)=>metrics[col].weights[i]+=v/(size*size));
   metrics[col].meanColorDelta+=candidate.base.reduce((s,v,i)=>s+Math.abs(v-baseline.base[i]),0)/(3*size*size);
   for(let row=0;row<2;row++){
    const p=row?candidate:baseline,N=p.normal,nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H)),a2=Math.max(.04,p.roughness)**4,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den),g=n=>2*n/(n+Math.sqrt(a2+(1-a2)*n*n)+1e-8),spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));
    const j=3*((row*size+y)*width+col*size+x);
    for(let c=0;c<3;c++)rgb[j+c]=Math.round(sat(srgb(sat(.25*p.ao*p.base[c]+2.9*nl*((1-F)*p.base[c]/Math.PI+spec))))*255);
   }
  }
 }
 return {width,height,rgb,metrics};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out="m35-regional.ppm",size="96",seed="42"]=process.argv,b=renderRegionalBoard(Number(size),Number(seed));
 await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));console.log(JSON.stringify(b.metrics));
}
