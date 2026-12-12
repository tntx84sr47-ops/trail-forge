// H08 original walnut leather, 64 mm repeat, no external imagery. Review only.
function leather(){
 const N=256,tile=.064,mod=(x,n)=>((x%n)+n)%n,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),byte=x=>Math.round(clamp(x)*255),smooth=t=>t*t*(3-2*t);
 const hash=(x,y,s)=>{let h=Math.imul(x+173,374761393)^Math.imul(y+97,668265263)^Math.imul(s+11,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
 function value(u,v,n,s){let x=mod(u,1)*n,y=mod(v,1)*n,i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j),h=(i,j)=>hash(mod(i,n),mod(j,n),s);return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b}
 function field(u,v){
  u=mod(u,1);v=mod(v,1);
  // Irregular closed grain cells. Distances calculated in a toroidal lattice.
  const n=38,x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);let first=Infinity,second=Infinity;
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){let k=i+a,l=j+b,dx=x-k-.15-.7*hash(mod(k,n),mod(l,n),1),dy=y-l-.15-.7*hash(mod(k,n),mod(l,n),2),d=Math.hypot(dx,dy);if(d<first){second=first;first=d}else if(d<second)second=d}
  const crease=1-smooth(clamp((second-first)/.19)),grain=value(u,v,82,3),dye=.55*value(u,v,5,4)+.3*value(u,v,13,5)+.15*value(u,v,24,6),polish=smooth(clamp((value(u,v,9,7)-.3)/.55));
  // Grain height only; no large seams, stitch shadows or directional light in albedo.
  const h=.000034*(1-crease)+.000012*(grain-.5)+.000009*(dye-.5);
  const tone=.064*(dye-.5)+.022*(grain-.5)+.022*(polish-.5)-.014*crease;
  return {h,rgb:[.335+tone,.224+tone*.8,.155+tone*.65],rough:.77-.13*polish+.045*crease+.025*(grain-.5)};
 }
 const H=new Float64Array(N*N),C=new Uint8Array(N*N*3),R=new Uint8Array(N*N*3),M=new Uint8Array(N*N*3),P=new Uint8Array(N*N*3);let minH=Infinity,maxH=-Infinity,minZ=1,minR=1,maxR=0,sumR=0,maxSlope=0,period=0;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let k=y*N+x,f=field((x+.5)/N,(y+.5)/N);H[k]=f.h;C.set(f.rgb.map(byte),3*k);R.set([255,byte(f.rough),0],3*k);minR=Math.min(minR,f.rough);maxR=Math.max(maxR,f.rough);sumR+=f.rough;minH=Math.min(minH,f.h);maxH=Math.max(maxH,f.h)}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let k=y*N+x,at=(a,b)=>H[mod(b,N)*N+mod(a,N)],dx=(at(x+1,y)-at(x-1,y))/(2*tile/N),dy=(at(x,y+1)-at(x,y-1))/(2*tile/N),len=Math.hypot(dx,dy,1),nx=-dx/len,ny=dy/len,nz=1/len;M.set([byte(.5+.5*nx),byte(.5+.5*ny),byte(.5+.5*nz)],3*k);minZ=Math.min(minZ,nz);maxSlope=Math.max(maxSlope,Math.hypot(dx,dy));let shade=.45+.55*Math.max(0,nx*.55+ny*.4+nz*Math.sqrt(1-.55**2-.4**2));for(let j=0;j<3;j++)P[k*3+j]=byte(C[k*3+j]/255*shade**(1/2.2))}
 for(let i=0;i<512;i++){let u=(i+.25)/512,v=(i*.61803398875)%1,f=field(u,v);for(let g of [field(u+1,v),field(u,v+1)])period=Math.max(period,Math.abs(f.h-g.h),Math.abs(f.rough-g.rough),...f.rgb.map((z,j)=>Math.abs(z-g.rgb[j])))}
 if(period>1e-10||minR<.45||maxR>.95||minZ<.8||!Number.isFinite(maxSlope))throw Error("material bound");
 return {C,R,M,P,stats:{resolution:N,tile_m:tile,grain_cells_per_axis:38,physical_sample_m:tile/N,height_range_m:[minH,maxH],roughness_range:[minR,maxR],roughness_mean:sumR/(N*N),normal_min_z:minZ,max_slope:maxSlope,period_error:period,metallic:0,ao:1,basecolor_color_space:"sRGB",normal_convention:"+Y tangent / OpenGL",orm_channels:"R=1 G=roughness B=0"}};
}
const N=256;
 const crc=a=>{let c=-1;for(const v of a){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^-1)>>>0;},be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255],cat=parts=>{let o=new Uint8Array(parts.reduce((s,p)=>s+p.length,0)),i=0;for(const p of parts){o.set(p,i);i+=p.length;}return o;},chunk=(n,a)=>{const d=cat([Uint8Array.from([...n].map(s=>s.charCodeAt(0))),a]);return cat([Uint8Array.from(be(a.length)),d,Uint8Array.from(be(crc(d)))]);};
 function png(pixels,c,srgb=false){const row=N*c+1,raw=new Uint8Array(N*row);for(let y=0;y<N;y++)raw.set(pixels.subarray(y*N*c,(y+1)*N*c),y*row+1);let blocks=[Uint8Array.of(120,1)],a=1,b=0;for(let p=0;p<raw.length;){const n=Math.min(65535,raw.length-p);blocks.push(Uint8Array.of(p+n===raw.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255),raw.subarray(p,p+n));p+=n;}for(const x of raw){a=(a+x)%65521;b=(b+a)%65521;}blocks.push(Uint8Array.from(be((b<<16)|a)));return cat([Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',Uint8Array.from([...be(N),...be(N),8,c===1?0:2,0,0,0])),...(srgb?[chunk('sRGB',Uint8Array.of(0))]:[]),chunk('IDAT',cat(blocks)),chunk('IEND',new Uint8Array())]);}

import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const out=process.argv[2];if(!out)throw Error('usage: node generate.mjs OUTPUT_DIR');mkdirSync(out,{recursive:true});const v=leather();for(const [n,p,s] of [['basecolor.png',v.C,true],['normal-gl.png',v.M,false],['orm.png',v.R,false],['preview.png',v.P,true]])writeFileSync(join(out,n),png(p,3,s));console.log(JSON.stringify(v.stats,null,2));
