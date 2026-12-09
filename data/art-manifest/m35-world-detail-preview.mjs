// Actual source-map before/after: fixed light, 3 columns x 4 rows.
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {enrichGround} from "./m35-world-details.mjs";
export function detailBoard(n=256,seed=42){
 const ids=Object.keys(WORLD_SURFACES),width=n*3,height=n*4,rgb=new Uint8Array(width*height*3),unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sat=x=>Math.max(0,Math.min(1,x)),lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const L=unit([-.73,-.32,.65]),V=unit([.50,.28,.75]),H=unit(L.map((x,i)=>x+V[i])),F=.04+.96*(1-sat(dot(V,H)))**5,stats=[];
 for(let k=0;k<ids.length;k++){
  const id=ids[k],s=WORLD_SURFACES[id],base=bakeWorldSurface(id,n,0,seed),after=enrichGround(id,base,s.meters,0,seed);
  let covered=0,delta=0;
  for(let i=0;i<n*n;i++){if(after.coverage[i]>0)covered++;for(let c=0;c<3;c++)delta+=Math.abs(after.albedo[i*4+c]-base.albedo[i*4+c]);}
  stats.push({id,coverage:covered/(n*n),meanColorDelta:delta/(n*n*3)});
  for(let v=0;v<2;v++){const m=v?after:base,row=Math.floor(k/3)*2+v,col=k%3;
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),N=unit([0,1,2].map(c=>m.normal[i+c]/127.5-1)),nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H)),r=m.orm[i+1]/255,ao=m.orm[i]/255,a2=Math.max(.04,r)**4,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den),g=t=>2*t/(t+Math.sqrt(a2+(1-a2)*t*t)+1e-8),spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));
    const j=3*((row*n+y)*width+col*n+x);
    for(let c=0;c<3;c++){const b=lin(m.albedo[i+c]/255);rgb[j+c]=Math.round(255*sat(srgb(sat(.24*ao*b+2.9*nl*((1-F)*b/Math.PI+spec)))));}
   }
  }
 }
 return {width,height,rgb,stats,ids};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,out="m35-detail.ppm",size="256",seed="42"]=process.argv;
 const b=detailBoard(Number(size),Number(seed));
 await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));
 console.log(JSON.stringify(b.stats,null,2));
}
