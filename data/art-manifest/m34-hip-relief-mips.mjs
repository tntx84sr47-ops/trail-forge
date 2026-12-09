/** Offline clamped face-map mip chain. Fill invalid rectangle corners from
 * nearest valid texel (Manhattan distance), then filter in linear space.
 * Not a GPU compression or runtime upload implementation.
 */
const byte=x=>Math.round(Math.max(0,Math.min(255,x))),lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;},srgb=x=>byte(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
export function padHipFace(m){
 const n=m.size,total=n*n,owner=new Int32Array(total).fill(-1),queue=new Int32Array(total);let read=0,write=0;
 const out={size:n,albedo:m.albedo.slice(),normal:m.normal.slice(),orm:m.orm.slice()};
 for(let i=0;i<total;i++)if(m.valid[i]){owner[i]=i;queue[write++]=i;}
 if(!write)throw Error('empty face');
 while(read<write){
  const i=queue[read++],x=i%n,y=Math.floor(i/n);
  for(const j of [x>0?i-1:-1,x<n-1?i+1:-1,y>0?i-n:-1,y<n-1?i+n:-1])if(j>=0&&owner[j]<0){owner[j]=owner[i];queue[write++]=j;}
 }
 for(let i=0;i<total;i++)if(!m.valid[i])for(const k of ['albedo','normal','orm'])out[k].set(m[k].subarray(owner[i]*4,owner[i]*4+4),i*4);
 return {...out,owner};
}
export function hipMipChain(m){
 const base=padHipFace(m),levels=[base];
 while(levels.at(-1).size>1){
  const a=levels.at(-1),n=a.size/2,b={size:n,albedo:new Uint8Array(n*n*4),normal:new Uint8Array(n*n*4),orm:new Uint8Array(n*n*4)};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const p=[(y*2*a.size+x*2)*4,(y*2*a.size+x*2+1)*4,((y*2+1)*a.size+x*2)*4,((y*2+1)*a.size+x*2+1)*4],i=(y*n+x)*4;
   const v=[0,0,0];
   for(let c=0;c<3;c++){b.albedo[i+c]=srgb(p.reduce((s,k)=>s+lin(a.albedo[k+c]),0)/4);b.orm[i+c]=byte(p.reduce((s,k)=>s+a.orm[k+c],0)/4);v[c]=p.reduce((s,k)=>s+(a.normal[k+c]/127.5-1),0)/4;}
   const l=Math.hypot(...v);for(let c=0;c<3;c++)b.normal[i+c]=byte(127.5*(1+(l>1e-8?v[c]/l:c===2?1:0)));
   b.albedo[i+3]=b.normal[i+3]=b.orm[i+3]=255;
  }
  levels.push(b);
 }
 return levels;
}
