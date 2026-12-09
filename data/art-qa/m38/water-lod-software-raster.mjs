// Actual orthographic software raster of the reviewed meshes, not Godot.
// Identical camera/lighting/water for coarse and protected terrain; highest Y wins.
// Palette intentionally diagnostic rather than native material appearance.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function rasterWaterLOD(g,coarse,adaptive,water,{minX=g.w.minX,minZ=g.w.minZ,widthM=500,heightM=500,pixels=250}={}){
 const W=pixels,H=Math.round(pixels*heightM/widthM),N=W*H;
 if(!Number.isInteger(W)||W<32||W>512||H<32||H>512||!(widthM>0&&heightM>0))throw Error('raster extent');
 const palette=[];
 for(const base of [[91,127,71],[156,137,91],[80,91,61],[116,109,94],[38,139,157],[48,169,192]])for(let j=0;j<32;j++){const s=.55+j*.028;palette.push(base.map(v=>Math.round(clamp(v*s,0,255))));}
 palette.push([235,232,220]);
 function paint(mesh,heights,picture,kindMap,kind){
  const p=mesh.p,indices=mesh.indices;
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
   const v=[a,b,c].map(j=>[Math.fround(p[j]),Math.fround(p[j+1]),Math.fround(p[j+2])]);
   const [A,B,C]=v.map(([x,y,z])=>[(x-minX)/widthM*W,y,(z-minZ)/heightM*H]);
   const ux=B[0]-A[0],uz=B[2]-A[2],vx=C[0]-A[0],vz=C[2]-A[2],det=ux*vz-uz*vx;if(Math.abs(det)<1e-12)continue;
   const x0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),x1=Math.min(W-1,Math.floor(Math.max(A[0],B[0],C[0])-.5)),z0=Math.max(0,Math.ceil(Math.min(A[2],B[2],C[2])-.5)),z1=Math.min(H-1,Math.floor(Math.max(A[2],B[2],C[2])-.5));
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const dx=x+.5-A[0],dz=z+.5-A[2],u=(dx*vz-dz*vx)/det,w=(ux*dz-uz*dx)/det;if(u< -1e-9||w< -1e-9||u+w>1+1e-9)continue;
    const h=A[1]+u*(B[1]-A[1])+w*(C[1]-A[1]),id=z*W+x;
    if(h<=heights[id])continue;
    heights[id]=h;kindMap[id]=kind;
    const normal=mesh.norm?[0,1,2].map(k=>mesh.norm[a+k]+u*(mesh.norm[b+k]-mesh.norm[a+k])+w*(mesh.norm[c+k]-mesh.norm[a+k])):[0,1,0];
    const light=clamp(.78+normal[0]*.34+normal[1]*.38-normal[2]*.32,.55,1.418);
    let family=0,shade=Math.round((light-.55)/.028);
    if(kind===0){const slope=1-normal[1];family=h<g.meta.waterLevel-.4?2:h<g.meta.waterLevel+.6?1:slope>.12?3:0;}
    else {family=kind===1?4:5;const depth=mesh.depth[a/3]+u*(mesh.depth[b/3]-mesh.depth[a/3])+w*(mesh.depth[c/3]-mesh.depth[a/3]);shade=Math.round(27-13*clamp(depth/1.3,0,1));}
    picture[id]=family*32+clamp(shade,0,31);
   }
  }
 }
 const views=[];
 for(const t of [coarse,adaptive]){
  const heights=new Float64Array(N).fill(-Infinity),picture=new Uint8Array(N).fill(192),kindMap=new Uint8Array(N);
  paint(t,heights,picture,kindMap,0);
  const uncovered=heights.reduce((s,h)=>s+Number(!Number.isFinite(h)),0);
  paint(water.lake,heights,picture,kindMap,1);paint(water.rivers,heights,picture,kindMap,2);
  const count=k=>kindMap.reduce((s,v)=>s+Number(v===k),0);
  views.push({picture,kindMap,uncovered,lakePixels:count(1),riverPixels:count(2)});
 }
 const combined=new Uint8Array((W*2+4)*H).fill(192);
 for(let z=0;z<H;z++){combined.set(views[0].picture.subarray(z*W,(z+1)*W),z*(2*W+4));combined.set(views[1].picture.subarray(z*W,(z+1)*W),z*(2*W+4)+W+4);}
 return {width:W*2+4,height:H,pixels:combined,palette,views:views.map(({picture,kindMap,...v})=>v),metresPerPixel:widthM/W,region:{minX,minZ,widthM,heightM}};
}
// Indexed PNG with stored DEFLATE, no external image libraries.
export function rasterPNG({width,height,pixels,palette}){
 const be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255],crc=bytes=>{let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const chunk=(name,data)=>{const a=Array.from(name,c=>c.charCodeAt(0)),body=[...a,...data];return [...be(data.length),...body,...be(crc(body))];};
 const raw=new Uint8Array((width+1)*height);for(let y=0;y<height;y++)raw.set(pixels.subarray(y*width,(y+1)*width),y*(width+1)+1);
 let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521;}
 const z=[0x78,0x01];for(let i=0;i<raw.length;){const n=Math.min(65535,raw.length-i),inv=(~n)&65535;z.push(i+n===raw.length?1:0,n&255,n>>8,inv&255,inv>>8);for(let j=0;j<n;j++)z.push(raw[i+j]);i+=n;}z.push(...be((b<<16)|a));
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...be(width),...be(height),8,3,0,0,0]),...chunk('PLTE',palette.flat()),...chunk('IDAT',z),...chunk('IEND',[])]);
}
