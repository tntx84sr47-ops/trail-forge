// Temporary offline reuse of existing credited JPEG pairs; never mark missing ORM as scanned.
export function legacyGroundMaps(base,normal,size,normalConvention,roughness){
 if(!["GL","DX"].includes(normalConvention)||!Number.isFinite(roughness)||roughness<0||roughness>1)throw Error("explicit provisional normal convention and roughness required");
 if(!Number.isInteger(size)||size<32||size>1024||(size&(size-1)))throw Error("invalid output size");
 const n=base.width;
 for(const m of [base,normal])if(!Number.isInteger(m.width)||m.width!==n||m.height!==n||m.data.length!==n*n*3)throw Error("square RGB source dimensions must agree");
 if(n<size||n%size!==0)throw Error("only integer downsample, no upsample");
 const albedo=new Uint8Array(size*size*4),normals=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),ratio=n/size,den=ratio*ratio,linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,byte=x=>Math.round(Math.max(0,Math.min(1,x))*255);
 let invalid=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=[0,0,0],v=[0,0,0];
  for(let dy=0;dy<ratio;dy++)for(let dx=0;dx<ratio;dx++){
   const p=3*((y*ratio+dy)*n+x*ratio+dx);
   for(let c=0;c<3;c++)a[c]+=linear(base.data[p+c]/255);
   const nx=normal.data[p]/127.5-1,ny=(normal.data[p+1]/127.5-1)*(normalConvention==="GL"?1:-1),nz=normal.data[p+2]/127.5-1,l=Math.hypot(nx,ny,nz);
   if(l<.5||nz<-.1){invalid++;v[2]+=1;}else{v[0]+=nx/l;v[1]+=ny/l;v[2]+=Math.max(0,nz)/l;}
  }
  const q=4*(y*size+x),len=Math.hypot(...v);
  for(let c=0;c<3;c++){albedo[q+c]=byte(srgb(a[c]/den));normals[q+c]=byte(.5+.5*(len>1e-8?v[c]/len:c===2?1:0));}
  albedo[q+3]=normals[q+3]=255;
  orm.set([255,byte(roughness),0,255],q);
 }
 return {size,albedo,normal:normals,orm,invalidNormalFraction:invalid/(n*n),sourceSize:n,provisional:true,ormSource:"constant AO=1, authored roughness, dielectric metallic=0; not measured source maps",normalConvention};
}
