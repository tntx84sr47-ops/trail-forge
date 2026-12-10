/** Layout-matched deck PBR maps for hybrid hip roof. Offline bake, no runtime shader.
 * Four rectangular face maps, clamp at boundary. Texture samples use same tile phase.
 */
import {buildHybridHipRoof,faceBounds} from './m34-hip-hybrid.mjs';
import {bakeMaterial,SURFACES} from './m34-portable-pbr.mjs';
import {ROOF_PATCH} from './m34-slate-roof.mjs';
const hash=s=>Array.from(s).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0;
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const byte=x=>Math.round(Math.max(0,Math.min(255,x))),fract=x=>x-Math.floor(x);
export function bakeHipFace(model,index,size=512,condition=.5,grade=4){
 if(![128,256,512,1024].includes(size)||!Number.isInteger(index)||index<0||index>=model.faces.length)throw Error('invalid face bake');
 const d=ROOF_PATCH,m=SURFACES.slate.meters,f=model.faces[index],b=faceBounds(f),w=b.u1-b.u0,h=b.v1-b.v0;
 const source=bakeMaterial('slate',256,grade,42,condition),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),owner=new Int32Array(size*size).fill(-1);
 const ts=model.tiles.filter(t=>t.index===index).sort((a,b)=>b.row-a.row||a.col-b.col);
 // More upslope tiles sit higher wherever rows overlap. Rasterize in that order.
 const uvAt=(x,y)=>[b.u0+(x+.5)/size*w,b.v0+(y+.5)/size*h];
 for(const [i,t] of ts.entries()){
  const xs=t.polygon.map(p=>p[0]),ys=t.polygon.map(p=>p[1]),loX=Math.max(0,Math.floor((Math.min(...xs)-b.u0)/w*size)),hiX=Math.min(size-1,Math.ceil((Math.max(...xs)-b.u0)/w*size)),loY=Math.max(0,Math.floor((Math.min(...ys)-b.v0)/h*size)),hiY=Math.min(size-1,Math.ceil((Math.max(...ys)-b.v0)/h*size));
  for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){const p=uvAt(x,y);if(t.polygon.every((q,j)=>side(q,t.polygon[(j+1)%t.polygon.length],p)>=-1e-10))owner[y*size+x]=i;}
 }
 // At uncovered deck texels use existing slate, restrained dark joint tint.
 // No invented cast shadows. Normals include a small downhill tile slope.
 const slope=d.lift/f.basis.N[1];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4,p=uvAt(x,y),t=ts[owner[i]],phase=t?hash(t.id)/4294967296:0;
  const joint=t?(hash(model.seed+':'+index+':'+t.row+':'+t.col)/4294967296-.5)*.012:0,u0=t?t.col*d.tileWidth+t.row%2*d.tileWidth/2+joint+d.gap/2:0,v0=t?t.row*d.exposure:0;
  const u=phase+(p[0]-u0)/m,v=phase+(p[1]-v0)/m,j=(Math.floor(fract(v)*256)*256+Math.floor(fract(u)*256))*4;
  for(let c=0;c<3;c++)albedo[k+c]=byte(source.albedo[j+c]*(t?1:.65));
  albedo[k+3]=255;orm.set([byte(source.orm[j]*(t?1:.82)),source.orm[j+1],0,255],k);
  const nx=source.normal[j]/127.5-1,ny=source.normal[j+1]/127.5-1-(t?slope:0),nz=source.normal[j+2]/127.5-1,l=Math.hypot(nx,ny,nz);
  normal.set([byte(127.5*(1+nx/l)),byte(127.5*(1+ny/l)),byte(127.5*(1+nz/l)),255],k);
 }
 return {size,index,albedo,normal,orm,owner,ids:ts.map(t=>t.id),bounds:b,meters:[w,h],notes:'Nearest source sampling, point-sampled ownership, no mip/gutter processing; offline reference.'};
}
export function bakeHybridHip({seed=42,size=512,condition=.5,grade=4,...options}={}){
 const model=buildHybridHipRoof({seed,...options});
 return {model,maps:model.faces.map(f=>bakeHipFace(model,f.index,size,condition,grade))};
}
