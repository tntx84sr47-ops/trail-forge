// V4 versus existing JPEG pairs: same light and UV tile, physical scale unverified.
import {readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {WORLD_SURFACES,bakeWorldSurface} from "./m35-world-pbr.mjs";
import {enrichGround} from "./m35-world-details.mjs";
import {legacyGroundMaps} from "./m35-legacy-ground.mjs";
export const LEGACY_CASES=[{id:"trail_clay",prefix:"dirt",roughness:.78},{id:"limestone_outcrop",prefix:"rock",roughness:.88},{id:"coastal_sand",prefix:"sand",roughness:.91}];
export function renderLegacyBoard(cases,size=192){
 if(!Number.isInteger(size)||size<32||size>512||!cases.length)throw Error("invalid board");
 const width=size*cases.length,height=size*3,rgb=new Uint8Array(width*height*3),unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sat=x=>Math.max(0,Math.min(1,x)),lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const L=unit([-.73,-.32,.65]),V=unit([.50,.28,.75]),H=unit(L.map((x,i)=>x+V[i])),F=.04+.96*(1-sat(dot(V,H)))**5;
 for(let k=0;k<cases.length;k++)for(let row=0;row<3;row++){
  const m=cases[k].maps[row];if(m.size!==size)throw Error("panel size mismatch");
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=4*(y*size+x),N=unit([0,1,2].map(c=>m.normal[i+c]/127.5-1)),nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H)),r=m.orm[i+1]/255,ao=m.orm[i]/255,a2=Math.max(.04,r)**4,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den),g=t=>2*t/(t+Math.sqrt(a2+(1-a2)*t*t)+1e-8),spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));
   const j=3*((row*size+y)*width+k*size+x);
   for(let c=0;c<3;c++){const b=lin(m.albedo[i+c]/255);rgb[j+c]=Math.round(255*sat(srgb(sat(.24*ao*b+2.9*nl*((1-F)*b/Math.PI+spec)))));}
  }
 }
 return {width,height,rgb};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [,,ground,decoderPath,out="legacy.ppm"]=process.argv;
 if(!ground||!decoderPath)throw Error("Usage: node preview.mjs GROUND_DIR LOCAL_JPEG_JS_DECODER OUTPUT.ppm");
 const decode=(await import(pathToFileURL(resolve(decoderPath)).href)).default;
 const cases=[];
 for(const c of LEGACY_CASES){
  const images=await Promise.all(["diff","nor"].map(async k=>decode(await readFile(join(ground,c.prefix+"_"+k+".jpg")),{useTArray:true,formatAsRGBA:false,maxResolutionInMP:20,maxMemoryUsageInMB:256})));
  const config=WORLD_SURFACES[c.id],n=256,prior=enrichGround(c.id,bakeWorldSurface(c.id,n,0,42),config.meters,0,42);
  const gl=legacyGroundMaps(...images,n,"GL",c.roughness),dx=legacyGroundMaps(...images,n,"DX",c.roughness);
  cases.push({id:c.id,maps:[prior,gl,dx]});
 }
 const b=renderLegacyBoard(cases,256);await writeFile(out,Buffer.concat([Buffer.from("P6\n"+b.width+" "+b.height+"\n255\n"),b.rgb]));
}
