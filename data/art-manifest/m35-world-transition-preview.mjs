// M3.5 V8 matched CPU reference: top view, fixed light, same material samples.
import {writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {enrichGround} from "./m35-world-details.mjs";
import {makeSurfaceSampler,worldMaterial,blendWorldMaterials} from "./m35-world-sampling.mjs";
import {transitionWeight} from "./m35-world-transition.mjs";
export function renderTransitionBoard(size=128,seed=42){
 if(!Number.isInteger(size)||size<32||size>512)throw Error("invalid panel size");
 const pairs=[["forest_loam","trail_clay","woodland"],["river_gravel","coastal_sand","shoreline"],["limestone_outcrop","mossy_stone","rock_moss"]];
 const spans=[2,6],width=size*6,height=size*2,rgb=new Uint8Array(width*height*3);
 const samplers=Object.fromEntries(Object.entries(WORLD_SURFACES).map(([id,c])=>[id,makeSurfaceSampler(enrichGround(id,bakeWorldSurface(id,128,0,seed),c.meters,0,seed),c.meters)]));
 const sat=x=>Math.max(0,Math.min(1,x)),unit=v=>v.map(x=>x/Math.hypot(...v)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const L=unit([-.54,-.30,.52]),V=unit([.50,.28,.75]),H=unit(L.map((x,i)=>x+V[i])),F=.04+.96*(1-sat(dot(V,H)))**5;
 const metrics=[];
 for(let row=0;row<spans.length;row++)for(let col=0;col<pairs.length;col++){
  const [aId,bId,profile]=pairs[col],span=spans[row],footprint=span/size;
  let sum=0,changed=0,mid=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const wx=((x+.5)/size-.5)*span,z=((y+.5)/size-.5)*span;
   // Demonstration uses straight authoritative edge; world must supply its own SDF.
   const a=worldMaterial(samplers[aId],wx,z,footprint,seed),b=worldMaterial(samplers[bId],wx,z,footprint,seed);
   const w0=transitionWeight(wx,wx,z,footprint,profile,seed,"plain"),w1=transitionWeight(wx,wx,z,footprint,profile,seed,"natural");
   sum+=Math.abs(w1-w0);if(Math.abs(w1-w0)>.05)changed++;if(w1>0&&w1<1)mid++;
   for(let mode=0;mode<2;mode++){
    const p=blendWorldMaterials(a,b,mode?w1:w0),N=p.normal,nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H)),a2=Math.max(.04,p.roughness)**4,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den),g=n=>2*n/(n+Math.sqrt(a2+(1-a2)*n*n)+1e-8),spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));
    const j=3*((row*size+y)*width+(col*2+mode)*size+x);
    for(let c=0;c<3;c++)rgb[j+c]=Math.round(sat(srgb(sat(.25*p.ao*p.base[c]+2.9*nl*((1-F)*p.base[c]/Math.PI+spec))))*255);
   }
  }
  metrics.push({profile,span,meanWeightDelta:sum/(size*size),changedFraction:changed/(size*size),naturalMixedFraction:mid/(size*size)});
 }
 return {width,height,rgb,pairs,spans,metrics};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out="m35-transition.ppm",size="128",seed="42"]=process.argv,b=renderTransitionBoard(Number(size),Number(seed));
 await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));
 console.log(JSON.stringify(b.metrics));
}
