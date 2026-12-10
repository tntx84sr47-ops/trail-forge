/** Offline supersampled relief bake. Does not change v30 ownership or meshes.
 * Height differences at tile boundaries provide bounded, footprint-filtered
 * normals. No actual displacement or cast-shadow simulation.
 */
import {bakeHipFace} from './m34-hip-face-bake.mjs';
import {bakeMaterial,SURFACES} from './m34-portable-pbr.mjs';
import {ROOF_PATCH} from './m34-slate-roof.mjs';
const hash=s=>Array.from(s).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),byte=x=>Math.round(clamp(x,0,255)),fract=x=>x-Math.floor(x);
const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;},srgb=x=>byte(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
export function bakeHipRelief(model,index,size=256,condition=.5,grade=4,{gain=1,gap=.45,gapAO=.82}={}){
 if(![gain,gap,gapAO].every(Number.isFinite)||gain<0||gain>1||gap<.45||gap>1||gapAO<.82||gapAO>1)throw Error('invalid relief controls');
 if(![64,128,256,512].includes(size))throw Error('unsupported relief size');
 const f=model.faces[index],d=ROOF_PATCH,m=SURFACES.slate.meters,hi=bakeHipFace(model,index,size*2,condition,grade),s=hi.size,b=hi.bounds,w=b.u1-b.u0,h=b.v1-b.v0;
 const source=bakeMaterial('slate',256,grade,42,condition),ts=new Map(model.tiles.map(t=>[t.id,t])),tiles=hi.ids.map(id=>ts.get(id));
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),height=new Float64Array(size*size),coverage=new Float64Array(size*size),rawN=new Float64Array(size*size*3),valid=new Uint8Array(size*size);
 const slope=d.lift/(1+f.basis.V[1]*d.lift/f.basis.N[1]),theta=Math.atan(slope),cs=Math.cos(theta),sn=Math.sin(theta);
 const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4;let count=0,covered=0,hh=0;const rgb=[0,0,0],n=[0,0,0],o=[0,0];
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
   const xx=x*2+dx,yy=y*2+dy,p=[b.u0+(xx+.5)/s*w,b.v0+(yy+.5)/s*h],t=tiles[hi.owner[yy*s+xx]];
   if(!f.poly.every((q,j)=>side(q,f.poly[(j+1)%f.poly.length],p)>=-1e-10))continue;
   const phase=t?hash(t.id)/4294967296:0,joint=t?(hash(model.seed+':'+index+':'+t.row+':'+t.col)/4294967296-.5)*.012:0,u0=t?t.col*d.tileWidth+t.row%2*d.tileWidth/2+joint+d.gap/2:0,v0=t?t.row*d.exposure:0;
   const j=(Math.floor(fract(phase+(p[1]-v0)/m)*256)*256+Math.floor(fract(phase+(p[0]-u0)/m)*256))*4;
   // Same surface color as full mesh on owned tiles; modest dark tint on exposed deck.
   for(let c=0;c<3;c++)rgb[c]+=lin(source.albedo[j+c])*(t?1:gap);
   o[0]+=source.orm[j]*(t?1:gapAO);o[1]+=source.orm[j+1];
   const nx=source.normal[j]/127.5-1,ny=source.normal[j+1]/127.5-1,nz=source.normal[j+2]/127.5-1;
   n[0]+=nx;n[1]+=t?ny*cs-nz*sn:ny;n[2]+=t?ny*sn+nz*cs:nz;
   hh+=t?d.baseOffset+d.thickness+d.lift*(p[1]-v0):0;covered+=t?1:0;count++;
  }
  if(!count){albedo.set([hi.albedo[(y*2*s+x*2)*4],hi.albedo[(y*2*s+x*2)*4+1],hi.albedo[(y*2*s+x*2)*4+2],255],k);normal.set([128,128,255,255],k);orm.set([255,240,0,255],k);continue;}
  valid[i]=1;height[i]=hh/count;coverage[i]=covered/count;
  for(let c=0;c<3;c++){albedo[k+c]=srgb(rgb[c]/count);rawN[i*3+c]=n[c]/count;}
  albedo[k+3]=255;orm.set([byte(o[0]/count),byte(o[1]/count),0,255],k);
 }
 let maxSlope=0,edgeTexels=0;
 const at=(x,y,i)=>{if(x<0||y<0||x>=size||y>=size||!valid[y*size+x])return height[i];return height[y*size+x];};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4;if(!valid[i])continue;
  const du=(at(x+1,y,i)-at(x-1,y,i))*size/(2*w),dv=(at(x,y+1,i)-at(x,y-1,i))*size/(2*h);
  // Remove the ordinary slope already encoded in the rotated source normal.
  // Bound the residual to avoid extreme normals at subpixel height steps.
  const a=clamp(du,-.8,.8),c=clamp(dv-d.lift*coverage[i],-.8,.8);
  maxSlope=Math.max(maxSlope,Math.abs(a),Math.abs(c));if(Math.abs(a)+Math.abs(c)>.08)edgeTexels++;
  const nx=rawN[i*3],ny=rawN[i*3+1],nz=Math.max(.1,rawN[i*3+2]),q=[nx-nz*a*gain,ny-nz*c*gain,nz],l=Math.hypot(...q);
  normal.set([byte(127.5*(1+q[0]/l)),byte(127.5*(1+q[1]/l)),byte(127.5*(1+q[2]/l)),255],k);
 }
 return {size,index,albedo,normal,orm,height,coverage,valid,bounds:b,meters:[w,h],maxSlope,edgeTexels,notes:'2x2 footprint samples, linear albedo, bounded height-derived normal. No mip or native validation.'};
}
