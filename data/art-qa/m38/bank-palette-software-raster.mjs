// Actual triangle raster of linear vertex colours under identical simple diffuse light.
// No textures, PBR, reflections, shadows or native Godot renderer.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const srgb=v=>Math.round(255*clamp(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
export function renderBankComparison(terrain,water,before,after,{minX,minZ,widthM,heightM,pixels=250,waterAfter=water}){
 const W=pixels,H=Math.round(pixels*heightM/widthM),N=W*H;
 if(!Number.isInteger(W)||W<32||W>512||H<32||H>512||!Number.isFinite(minX)||!Number.isFinite(minZ)||!(widthM>0&&heightM>0)||before.length!==terrain.p.length||after.length!==terrain.p.length)throw Error('bank raster');
 function render(colors,wet){
  const zbuf=new Float64Array(N).fill(-Infinity),rgb=new Uint8Array(N*3),mask=new Uint8Array(N);
  function paint(m,col,kind){
   for(let i=0;i<m.indices.length;i+=3){
    const ids=m.indices.slice(i,i+3).map(j=>j*3),[A,B,C]=ids.map(j=>[(Math.fround(m.p[j])-minX)/widthM*W,Math.fround(m.p[j+1]),(Math.fround(m.p[j+2])-minZ)/heightM*H]);
    const ux=B[0]-A[0],uz=B[2]-A[2],vx=C[0]-A[0],vz=C[2]-A[2],det=ux*vz-uz*vx;if(Math.abs(det)<1e-12)continue;
    const x0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),x1=Math.min(W-1,Math.floor(Math.max(A[0],B[0],C[0])-.5)),z0=Math.max(0,Math.ceil(Math.min(A[2],B[2],C[2])-.5)),z1=Math.min(H-1,Math.floor(Math.max(A[2],B[2],C[2])-.5));
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
     const dx=x+.5-A[0],dz=z+.5-A[2],u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;if(u< -1e-9||v< -1e-9||u+v>1+1e-9)continue;
     const h=A[1]+u*(B[1]-A[1])+v*(C[1]-A[1]),j=z*W+x;if(h<=zbuf[j])continue;
     zbuf[j]=h;mask[j]=kind;
     const [a,b,c]=ids,interp=(arr,k)=>Math.fround(arr[a+k])+u*(Math.fround(arr[b+k])-Math.fround(arr[a+k]))+v*(Math.fround(arr[c+k])-Math.fround(arr[a+k]));
     const normal=[0,1,2].map(k=>interp(m.norm,k)),l=Math.hypot(...normal),dot=(-.35*normal[0]+.84*normal[1]-.41*normal[2])/l,light=.38+.72*Math.max(0,dot);
     for(let k=0;k<3;k++)rgb[j*3+k]=srgb(clamp(interp(col,k)*light));
    }
   }
  }
  paint(terrain,colors,0);const uncovered=zbuf.reduce((n,x)=>n+Number(!Number.isFinite(x)),0);
  paint(wet.lake,wet.lake.col,1);paint(wet.rivers,wet.rivers.col,2);
  return {rgb,mask,zbuf,uncovered};
 }
 const a=render(before,water),b=render(after,waterAfter),width=2*W+4,out=new Uint8Array(width*H*3).fill(226);
 let waterPixels=0,changedDryPixels=0,waterPixelChanges=0,depthChanges=0;
 for(let i=0;i<N;i++){if(a.mask[i]!==b.mask[i]||a.zbuf[i]!==b.zbuf[i])depthChanges++;
  const changed=[0,1,2].some(k=>a.rgb[i*3+k]!==b.rgb[i*3+k]);
  if(a.mask[i]){waterPixels++;if(changed)waterPixelChanges++;}else if(changed)changedDryPixels++;
 }
 for(let y=0;y<H;y++){out.set(a.rgb.subarray(y*W*3,(y+1)*W*3),y*width*3);out.set(b.rgb.subarray(y*W*3,(y+1)*W*3),(y*width+W+4)*3);}
 return {width,height:H,pixels:out,stats:{waterPixels,changedDryPixels,waterPixelChanges,depthChanges,uncovered:[a.uncovered,b.uncovered]},region:{minX,minZ,widthM,heightM},metresPerPixel:widthM/W};
}
export function bankRGBPNG({width,height,pixels}){
 const be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255],crc=bytes=>{let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 const chunk=(name,data)=>{const body=[...Array.from(name,c=>c.charCodeAt(0)),...data];return [...be(data.length),...body,...be(crc(body))];};
 const raw=new Uint8Array((width*3+1)*height);for(let y=0;y<height;y++)raw.set(pixels.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);
 let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521;}
 const z=[0x78,0x01];for(let i=0;i<raw.length;){const n=Math.min(65535,raw.length-i),inv=(~n)&65535;z.push(i+n===raw.length?1:0,n&255,n>>8,inv&255,inv>>8);for(let j=0;j<n;j++)z.push(raw[i+j]);i+=n;}z.push(...be((b<<16)|a));
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...be(width),...be(height),8,2,0,0,0]),...chunk('IDAT',z),...chunk('IEND',[])]);
}
