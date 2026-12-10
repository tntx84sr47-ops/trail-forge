// Orthographic software material review; NOT a Godot BRDF or GPU capture.
// Same camera, light, wave inputs and geometry for baseline and candidate.
import {waveSample,waveNormal} from './water-wave-model.mjs';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const srgb=v=>Math.round(255*clamp(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
export function obliqueMaterialPair(terrain,water,before,after,wetAfter,lighting,{target,azimuth=0,elevation=35,widthM=40,width=240,height=144,time=5,wind=.6,heading=.7,foam=.6}){
 if(![...target,azimuth,elevation,widthM,width,height,time,wind,heading,foam].every(Number.isFinite)||elevation<=0||elevation>90||widthM<=0||!Number.isInteger(width)||!Number.isInteger(height)||width<32||width>512||height<32||height>512)throw Error('camera');
 const rad=Math.PI/180,az=azimuth*rad,el=elevation*rad,view=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],right=[Math.cos(az),0,-Math.sin(az)],up=[-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el)],scale=width/widthM,N=width*height;
 const project=p=>{const d=p.map((v,i)=>Math.fround(v)-target[i]);return [width/2+dot(d,right)*scale,height/2-dot(d,up)*scale,dot(d,view)];};
 function render(colors,wet){
  const zbuf=new Float64Array(N).fill(-Infinity),kindMap=new Uint8Array(N).fill(255),rgb=new Uint8Array(N*3),linear=new Float64Array(N*3);let maxSpec=0;
  function paint(m,col,kind){
   for(let i=0;i<m.indices.length;i+=3){
    const ids=m.indices.slice(i,i+3),[A,B,C]=ids.map(j=>project(m.p.slice(j*3,j*3+3))),ux=B[0]-A[0],uy=B[1]-A[1],vx=C[0]-A[0],vy=C[1]-A[1],det=ux*vy-uy*vx;
    if(det>=-1e-10)continue; // front-facing glTF CCW becomes negative screen determinant
    const x0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),x1=Math.min(width-1,Math.floor(Math.max(A[0],B[0],C[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])-.5)),y1=Math.min(height-1,Math.floor(Math.max(A[1],B[1],C[1])-.5));
    if(x1<x0||y1<y0)continue;
    const footprint=Math.max(Math.hypot(...[0,2].map(k=>((m.p[ids[1]*3+k]-m.p[ids[0]*3+k])*vy-(m.p[ids[2]*3+k]-m.p[ids[0]*3+k])*uy)/det)),Math.hypot(...[0,2].map(k=>(-(m.p[ids[1]*3+k]-m.p[ids[0]*3+k])*vx+(m.p[ids[2]*3+k]-m.p[ids[0]*3+k])*ux)/det)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const dx=x+.5-A[0],dy=y+.5-A[1],u=(dx*vy-dy*vx)/det,v=(ux*dy-uy*dx)/det;if(u< -1e-9||v< -1e-9||u+v>1+1e-9)continue;
     const z=A[2]+u*(B[2]-A[2])+v*(C[2]-A[2]),j=y*width+x;if(z<=zbuf[j])continue;
     zbuf[j]=z;kindMap[j]=kind;
     const interp=(arr,k,stride=3,quant=false)=>{const read=id=>quant?Math.round(arr[id*stride+k]*255)/255:Math.fround(arr[id*stride+k]),a=read(ids[0]);return a+u*(read(ids[1])-a)+v*(read(ids[2])-a);};
     let n=unit([0,1,2].map(k=>interp(m.norm,k))),albedo=[0,1,2].map(k=>interp(col,k)),rough=.95;
     if(kind){const depth=Math.max(0,interp(m.depth,0,1)),wx=interp(m.p,0),wz=interp(m.p,2);
      n=waveNormal(n,waveSample({x:wx,z:wz,time,depth,wind,heading,quality:4,footprint}));
      rough=clamp(interp(m.roughness,0,1,true),.04,1);
      const band=(w,kx,kz,s,p)=>(1-smooth(.22,.55,footprint/w))*Math.sin(2*Math.PI*(kx*wx+kz*wz)/w-time*s+p);
      const f=clamp(Math.min(1-smooth(.05,.35,depth),interp(m.foam,0,1,true))*(.35+.65*(.5+.28*band(.65,.8,.6,1.7,.3)+.16*band(.24,-.6,.8,2.3,1.2)))*foam);
      albedo=albedo.map((v,k)=>v+( [.68,.76,.72][k]-v)*f);rough=rough+(.65-rough)*f;
     }
     const nv=Math.max(.001,dot(n,view)),f0=.04,a2=rough**4;
     let radiance=albedo.map((c,k)=>c*lighting.sky*lighting.skyColor[k]/Math.PI);
     for(const [dir,gain,tint] of [[lighting.sunDirection,lighting.sun,lighting.sunColor],[lighting.moonDirection,lighting.moon,lighting.moonColor]]){
      const nl=Math.max(0,dot(n,dir));if(!nl||!gain)continue;const h=unit(dir.map((v,k)=>v+view[k])),nh=clamp(dot(n,h)),vh=clamp(dot(view,h)),D=a2/(Math.PI*(nh*nh*(a2-1)+1)**2),g=(rough+1)**2/8,G=nv/(nv*(1-g)+g)*nl/(nl*(1-g)+g),F=f0+(1-f0)*(1-vh)**5;
      const spec=Math.min(4,D*G*F/(4*nv));maxSpec=Math.max(maxSpec,spec*gain);radiance=radiance.map((v,k)=>v+gain*tint[k]*(albedo[k]*nl/Math.PI+spec));
     }
     for(let k=0;k<3;k++){const l=Math.max(0,radiance[k]*lighting.exposureGain);linear[j*3+k]=l;rgb[j*3+k]=srgb(l/(1+l));}
    }
   }
  }
  paint(terrain,colors,0);paint(wet.lake,wet.lake.col,1);paint(wet.rivers,wet.rivers.col,2);
  for(let i=0;i<N;i++)if(kindMap[i]===255)for(let k=0;k<3;k++)rgb[i*3+k]=srgb(clamp(lighting.horizonColor[k]*lighting.exposureGain));
  return {rgb,linear,zbuf,kindMap,maxSpec};
 }
 const a=render(before,water),b=render(after,wetAfter),W=width*2+4,out=new Uint8Array(W*height*3).fill(220),stats={waterPixels:0,dryPixels:0,backgroundPixels:0,changedWater:0,changedDry:0,coverageDifferences:0,meanWaterRGBDelta:0,maxWaterRGBDelta:0,maxSpec:[a.maxSpec,b.maxSpec]};
 for(let i=0;i<N;i++){
  if(a.kindMap[i]!==b.kindMap[i]||a.zbuf[i]!==b.zbuf[i])stats.coverageDifferences++;
  const delta=Math.hypot(...[0,1,2].map(k=>a.rgb[i*3+k]-b.rgb[i*3+k]));
  if(a.kindMap[i]===255)stats.backgroundPixels++;
  else if(a.kindMap[i]){stats.waterPixels++;if(delta)stats.changedWater++;stats.meanWaterRGBDelta+=delta;stats.maxWaterRGBDelta=Math.max(stats.maxWaterRGBDelta,delta);}
  else{stats.dryPixels++;if(delta)stats.changedDry++;}
 }
 if(stats.waterPixels)stats.meanWaterRGBDelta/=stats.waterPixels;
 for(let y=0;y<height;y++){out.set(a.rgb.subarray(y*width*3,(y+1)*width*3),y*W*3);out.set(b.rgb.subarray(y*width*3,(y+1)*width*3),(y*W+width+4)*3);}
 return {width:W,height,pixels:out,stats,camera:{target,azimuth,elevation,widthM},time,scope:'CPU orthographic raster, approximate Lambert/GGX and shared M3.7 light; no environment reflections, native fog, shadows or Godot.'};
}
