/** Offline roof atlas with per-face gutters and explicit mip ceiling.
 * Each 2x2 cell uses 15/16 of its width for content, 1/32 per side for guard.
 * Never generate atlas mips by filtering across cells; do not sample beyond maxLod.
 */
const byte=x=>Math.round(Math.max(0,Math.min(255,x))),lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;},srgb=x=>byte(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function packHipAtlas(chains){
 if(chains.length!==4)throw Error('four face chains required');
 const cell=chains[0][0].size;
 if(![128,256,512].includes(cell)||chains.some(c=>c.length!==Math.log2(cell)+1||c.some((m,i)=>m.size!==cell/2**i||['albedo','normal','orm'].some(k=>m[k]?.length!==m.size*m.size*4))))throw Error('incompatible chains');
 const maxLod=Math.log2(cell/32),levels=[],rects=chains.map((_,i)=>({face:i,u0:((i%2)*cell+cell/32)/(2*cell),v0:(Math.floor(i/2)*cell+cell/32)/(2*cell),scale:15/32}));
 for(let l=0;l<=maxLod;l++){
  const n=cell/2**l,g=n/32,inner=n-2*g,size=n*2,out={size,albedo:new Uint8Array(size*size*4),normal:new Uint8Array(size*size*4),orm:new Uint8Array(size*size*4)};
  for(let face=0;face<4;face++){
   const m=chains[face][l];
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(clamp(x-g,0,inner-1)+.5)*n/inner-.5,v=(clamp(y-g,0,inner-1)+.5)*n/inner-.5;
    const a=clamp(Math.floor(u),0,n-1),b=clamp(Math.floor(v),0,n-1),c=Math.min(n-1,a+1),d=Math.min(n-1,b+1),fx=clamp(u-a,0,1),fy=clamp(v-b,0,1);
    const ix=[(b*n+a)*4,(b*n+c)*4,(d*n+a)*4,(d*n+c)*4],w=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy],k=((Math.floor(face/2)*n+y)*size+(face%2)*n+x)*4,nv=[];
    for(let j=0;j<3;j++){out.albedo[k+j]=srgb(ix.reduce((s,p,i)=>s+w[i]*lin(m.albedo[p+j]),0));out.orm[k+j]=byte(ix.reduce((s,p,i)=>s+w[i]*m.orm[p+j],0));nv.push(ix.reduce((s,p,i)=>s+w[i]*(m.normal[p+j]/127.5-1),0));}
    const len=Math.hypot(...nv);for(let j=0;j<3;j++)out.normal[k+j]=byte(127.5*(1+(len>1e-8?nv[j]/len:j===2?1:0)));
    out.albedo[k+3]=out.normal[k+3]=out.orm[k+3]=255;
   }
  }
  levels.push(out);
 }
 return {levels,rects,cell,maxLod,inner:cell*15/16,bytes:levels.reduce((s,l)=>s+l.albedo.length+l.normal.length+l.orm.length,0),notes:'Explicit partial chain, clamp LOD <= maxLod; anisotropic sampling not certified. No native upload or compression.'};
}
export function atlasHipMesh(model,atlas){
 const deck={material:'slate_atlas',position:[],normal:[],uv:[],triangleFaces:[],triangleTiles:[]},groups=[];
 for(const g of model.groups){
  if(!g.material.startsWith('slate_face_')){groups.push(g);continue;}
  const r=atlas.rects[Number(g.material.split('_').at(-1))];
  if(!r)throw Error('unknown face');
  for(const k of ['position','normal','triangleFaces','triangleTiles'])for(const v of g[k])deck[k].push(v);
  for(let i=0;i<g.uv.length;i+=2)deck.uv.push(r.u0+g.uv[i]*r.scale,r.v0+g.uv[i+1]*r.scale);
 }
 groups.push(deck);
 return {...model,groups,atlasMaxLod:atlas.maxLod,notes:'Atlas UV review; requires explicit max LOD and clamp sampler.'};
}
