// Offline CPU reference shading, not a Godot/Metal frame or performance benchmark.
import {writeFile} from 'node:fs/promises';
import {WORLD_SURFACES,bakeWorldSurface} from './m35-world-pbr.mjs';
const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sat=x=>Math.max(0,Math.min(1,x));
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const L=unit([-.54,-.30,.52]),V=unit([.50,.28,.75]),H=unit(L.map((x,i)=>x+V[i]));
const F=.04+.96*(1-sat(dot(V,H)))**5;
function shade(base,N,rough,ao){
 const nl=sat(dot(N,L)),nv=sat(dot(N,V)),nh=sat(dot(N,H));
 const a2=Math.max(.04,rough)**4,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den);
 const g=n=>2*n/(n+Math.sqrt(a2+(1-a2)*n*n)+1e-8);
 const spec=D*g(nl)*g(nv)*F/(4*Math.max(1e-6,nl*nv));
 // Same lighting/exposure for every pixel and row; only maps change.
 return base.map(b=>Math.round(sat(srgb(sat(.25*ao*b+2.9*nl*((1-F)*b/Math.PI+spec))))*255));
}
const [, ,out='m35-preview.ppm',sizeArg='256',seedArg='42']=process.argv;
const size=Number(sizeArg),seed=Number(seedArg),ids=Object.keys(WORLD_SURFACES);
const width=size*ids.length,height=size*3,buf=Buffer.alloc(width*height*3);
for(const [col,id] of ids.entries()){
 const d=bakeWorldSurface(id,size,0,seed),w=bakeWorldSurface(id,size,1,seed),avg=[0,0,0];let rough=0;
 for(let i=0;i<d.albedo.length;i+=4){for(let c=0;c<3;c++)avg[c]+=linear(d.albedo[i+c]/255);rough+=d.orm[i+1]/255;}
 for(let c=0;c<3;c++)avg[c]/=size*size;rough/=size*size;
 for(let row=0;row<3;row++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(y*size+x),m=row===2?w:d;
  const rgb=row===0?shade(avg,[0,0,1],rough,1):shade([0,1,2].map(c=>linear(m.albedo[i+c]/255)),unit([0,1,2].map(c=>m.normal[i+c]/127.5-1)),m.orm[i+1]/255,m.orm[i]/255);
  const j=3*((row*size+y)*width+col*size+x);buf.set(rgb,j);
 }
}
await writeFile(out,Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`),buf]));
console.log('CPU reference: rows flat mean / dry PBR / wet PBR; columns '+ids.join(', '));
