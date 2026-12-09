// CPU orthographic mesh projection. No WebGL, lighting textures or device claim.
import {buildHarborProp} from './marine09-harbor.mjs';
import {harborLayout} from './marine09-layout.mjs';
export function harborPreview(){
 const W=960,H=364,pixels=new Int32Array(W*H),depth=new Float64Array(W*H).fill(-Infinity);
 const unit=a=>{let d=Math.hypot(...a);return a.map(x=>x/d)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const camera=unit([.7,.85,1]),right=unit(cross([0,1,0],camera)),up=cross(camera,right),light=unit([.3,.85,.4]),q=x=>Math.min(255,Math.max(0,Math.round(x/12)*12)),srgb=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
 const labels=[],types=["ferry-landing","fisher-jetty","repair-yard"];
 for(let ix=0;ix<types.length;ix++){
  const kind=types[ix],layout=harborLayout(kind,{x:0,z:0},{x:0,z:-5},()=>({dry:true,height:0})),parts=layout.accepted.map(r=>({m:buildHarborProp(r.kind,"near"),o:r.position,cloth:false})),pts=[];
  for(const {m,o} of parts)for(let i=0;i<m.positions.length;i+=3){const p=m.positions.slice(i,i+3).map((v,j)=>v+o[j]);pts.push([dot(p,right),dot(p,up)]);}
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const p of pts){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}
  const scale=Math.min(286/(maxX-minX),282/(maxY-minY)),cx=ix*320+160-scale*(maxX+minX)/2,cy=175+scale*(maxY+minY)/2;
  const proj=p=>[cx+dot(p,right)*scale,cy-dot(p,up)*scale,dot(p,camera)];
  for(const {m,o,cloth} of parts)for(let i=0;i<m.positions.length;i+=9){
   let n=m.normals.slice(i,i+3);if(dot(n,camera)<0){if(!cloth)continue;n=n.map(v=>-v);}
   const p=[0,3,6].map(k=>proj(m.positions.slice(i+k,i+k+3).map((v,j)=>v+o[j]))),[a,b,c]=p;
   const area=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(area)<1e-8)continue;
   const shade=.43+.57*Math.max(0,dot(n,light)),col=m.colors.slice(i,i+3).map(x=>q(srgb(x*shade))),key=1+((col[0]<<16)|(col[1]<<8)|col[2]);
   const loX=Math.max(ix*320,Math.floor(Math.min(...p.map(v=>v[0])))),hiX=Math.min(ix*320+319,Math.ceil(Math.max(...p.map(v=>v[0])))),loY=Math.max(0,Math.floor(Math.min(...p.map(v=>v[1])))),hiY=Math.min(H-1,Math.ceil(Math.max(...p.map(v=>v[1]))));
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/area,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/area,w=1-u-v;
    if(Math.min(u,v,w)<-1e-7)continue;const z=u*a[2]+v*b[2]+w*c[2],k=y*W+x;if(z>depth[k]){depth[k]=z;pixels[k]=key;}
   }
  }
  labels.push({kind,cx:ix*320+160,triangles:parts.reduce((s,r)=>s+r.m.positions.length/9,0)});
 }
 const paths=new Map;for(let y=0;y<H;y++)for(let x=0;x<W;){let key=pixels[y*W+x],a=x++;while(x<W&&pixels[y*W+x]===key)x++;if(key)paths.set(key,(paths.get(key)||"")+`M${a} ${y}h${x-a}v1h-${x-a}z`);}
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#e0e7db"/><path d="M320 8V326M640 8V326" stroke="#a8b9b8"/><g shape-rendering="crispEdges">${[...paths].map(([k,d])=>`<path fill="#${(k-1).toString(16).padStart(6,"0")}" d="${d}"/>`).join("")}</g><g fill="#233c41" text-anchor="middle" font-family="sans-serif">${labels.map(l=>`<text x="${l.cx}" y="333" font-size="16" font-weight="bold">${l.kind.toUpperCase().replaceAll("-"," ")}</text><text x="${l.cx}" y="350" font-size="11">${l.triangles} triangles · near LOD</text>`).join("")}</g></svg>`;
}
if(typeof process!=='undefined'&&process.argv[1]){const {pathToFileURL}=await import('node:url');if(import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2])throw Error('usage: node marine09-preview.mjs <file.svg>');const {writeFile}=await import('node:fs/promises');await writeFile(process.argv[2],harborPreview());}}
