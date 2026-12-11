/** NG04 offline/CPU depth raster of existing regional mid LOD recipe. No browser/Three dependency. Rows bottom-up for DataTexture. */
export function regionalAtlasView(parts, palette, axis, tile=64) {
 if(!Number.isInteger(tile)||tile<16||tile>256||!['front','side','top'].includes(axis)||!parts.length)throw new Error('bad atlas view');
 const triangles=[];
 for(const part of parts){
  const [w,h,d]=part.size,[x,y,z]=part.p, a=w/2,b=d/2;
  let verts,faces;
  if(part.shape==='gable'){
   verts=[[-a,0,b],[a,0,b],[0,h,b],[-a,0,-b],[a,0,-b],[0,h,-b]];
   faces=[[0,1,2],[3,5,4],[0,2,5],[0,5,3],[1,4,5],[1,5,2],[0,3,4],[0,4,1]];
  }else if(part.shape==='box'){
   const c=h/2;verts=[[-a,-c,b],[a,-c,b],[a,c,b],[-a,c,b],[-a,-c,-b],[a,-c,-b],[a,c,-b],[-a,c,-b]];
   faces=[[0,1,2],[0,2,3],[4,7,6],[4,6,5],[0,3,7],[0,7,4],[1,5,6],[1,6,2],[3,2,6],[3,6,7],[0,4,5],[0,5,1]];
  }else throw new Error('unknown shape');
  const projected=verts.map(v=>axis==='front'?[v[0]+x,v[1]+y,v[2]+z]:axis==='side'?[-v[2]-z,v[1]+y,v[0]+x]:[v[0]+x,-v[2]-z,v[1]+y]);
  const hex=palette[part.key];if(!Number.isInteger(hex)||hex<0||hex>0xffffff)throw new Error('bad palette');
  const rgb=[hex>>16&255,hex>>8&255,hex&255];
  for(const f of faces)triangles.push({v:f.map(i=>projected[i]),rgb});
 }
 const all=triangles.flatMap(t=>t.v);
 const u0=Math.min(...all.map(v=>v[0])),u1=Math.max(...all.map(v=>v[0])),y0=Math.min(...all.map(v=>v[1])),y1=Math.max(...all.map(v=>v[1]));
 if(![u0,u1,y0,y1].every(Number.isFinite)||u1<=u0||y1<=y0)throw new Error('bad bounds');
 const pad=2, span=tile-2*pad, du=(u1-u0)/span,dy=(y1-y0)/span;
 const rgba=new Uint8Array(tile*tile*4),depth=new Float64Array(tile*tile).fill(-Infinity);
 const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
 for(const t of triangles){
  const vs=t.v.map(v=>[(v[0]-u0)/du+pad,(v[1]-y0)/dy+pad,v[2]]);
  const [a,b,c]=vs,area=edge(a,b,c[0],c[1]);if(Math.abs(area)<1e-9)continue;
  const lx=Math.max(pad,Math.floor(Math.min(...vs.map(v=>v[0])))),hx=Math.min(tile-pad-1,Math.ceil(Math.max(...vs.map(v=>v[0]))));
  const ly=Math.max(pad,Math.floor(Math.min(...vs.map(v=>v[1])))),hy=Math.min(tile-pad-1,Math.ceil(Math.max(...vs.map(v=>v[1]))));
  for(let j=ly;j<=hy;j++)for(let i=lx;i<=hx;i++){
   const x=i+.5,y=j+.5,s=edge(b,c,x,y)/area,t1=edge(c,a,x,y)/area,t2=1-s-t1;
   if(Math.min(s,t1,t2)<-1e-9)continue;
   const z=s*a[2]+t1*b[2]+t2*c[2],k=j*tile+i;if(z<=depth[k]+1e-9)continue;
   depth[k]=z;rgba.set([...t.rgb,255],k*4);
  }
 }
 // Extend the RGB by one pixel into transparent texels for alpha-tested linear filtering.
 const original=rgba.slice();
 for(let j=1;j<tile-1;j++)for(let i=1;i<tile-1;i++){
  const k=(j*tile+i)*4;if(original[k+3])continue;
  for(const n of [k-4,k+4,k-tile*4,k+tile*4])if(original[n+3]){rgba.set(original.subarray(n,n+3),k);break;}
 }
 return {rgba,bounds:[u0-pad*du,u1+pad*du,y0-pad*dy,y1+pad*dy]};
}
