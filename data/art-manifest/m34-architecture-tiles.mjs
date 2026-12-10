/** Offline architecture material kit: periodic, physically scaled joint relief.
 * Does not replace existing regional architecture geometry or M35 ground assets.
 */
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
export const ARCH_TILES=Object.freeze({
 limestone_courses:Object.freeze({material:'limestone',meters:1.2,columns:3,rows:6,joint:.012,relief:.009,kind:'masonry'}),
 slate_shingles:Object.freeze({material:'slate',meters:.8,columns:4,rows:4,joint:.006,relief:.004,kind:'roof'}),
 oak_boards:Object.freeze({material:'oak_longgrain',meters:.8,columns:5,rows:1,joint:.004,relief:.0025,kind:'wood'})
});
const clamp=x=>Math.max(0,Math.min(1,x)),fract=x=>x-Math.floor(x),wrap=(x,n)=>((x%n)+n)%n;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const byte=x=>Math.round(255*clamp(x)),lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;},srgb=x=>byte(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
const hash=(x,y,s)=>{let n=Math.imul(x+13,374761393)^Math.imul(y+71,668265263)^Math.imul(s,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
function spec(id){if(!Object.hasOwn(ARCH_TILES,id))throw Error('unknown architecture tile');return ARCH_TILES[id];}
export function architectureSample(id,u,v,size=256,seed=42){
 const p=spec(id);if(![u,v].every(Number.isFinite)||![64,128,256,512].includes(size)||!Number.isSafeInteger(seed))throw Error('invalid tile request');
 u=fract(u);v=fract(v);
 // Rows and staggering are integral-periodic; slight deterministic waviness at joints.
 const tau=2*Math.PI,dy=p.kind==='wood'?0:.035*Math.sin(tau*u*3)+.018*Math.sin(tau*u*7+1);
 const y=v*p.rows+dy,row=Math.floor(y),fy=fract(y),ry=wrap(row,p.rows);
 const stagger=p.kind==='wood'?0:(ry%2)*.5;
 const x=u*p.columns+stagger+.035*Math.sin(tau*v*2),col=Math.floor(x),fx=fract(x),cx=wrap(col,p.columns);
 const dx=Math.min(fx,1-fx)*p.meters/p.columns,hy=Math.min(fy,1-fy)*p.meters/p.rows;
 const dist=p.kind==='wood'?dx:Math.min(dx,hy);
 // 1.2 texel transition is intentional at low resolutions; no subpixel hard edges.
 const aa=p.meters/size*.6,face=smooth(Math.max(0,p.joint*.5-aa),p.joint*.5+aa,dist);
 const bevel=smooth(p.joint*.5,p.joint*.5+Math.max(.004,aa),dist);
 const crown=p.kind==='masonry'?.15*Math.sin(Math.PI*fx)*Math.sin(Math.PI*fy):p.kind==='roof'?.22*fy:.08*Math.sin(Math.PI*fx);
 const height=p.relief*(bevel*(.78+crown)-.18*(1-bevel));
 const tone=.92+.16*hash(cx,ry,seed+9);
 return {face,bevel,height,tone,cx,ry};
}
export function bakeArchitectureTile(id,size=256,grade=4,seed=42,condition=1){
 const p=spec(id);if(![64,128,256,512].includes(size)||![0,1,2,3,4].includes(grade)||!Number.isSafeInteger(seed)||!Number.isFinite(condition)||condition<0||condition>1)throw Error('invalid architecture tile');
 const repeats=Math.max(1,Math.round(p.meters/SURFACES[p.material].meters)),sourceSize=size/repeats;
 if(!Number.isInteger(sourceSize)||sourceSize<32||(sourceSize&(sourceSize-1)))throw Error('unsupported source repeat');
 const base=bakeMaterial(p.material,sourceSize,grade,seed,condition),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),plain={size,albedo:new Uint8Array(albedo.length),normal:new Uint8Array(albedo.length),orm:new Uint8Array(albedo.length)},heights=new Float32Array(size*size);
 // Integer repeats keep the architectural tile periodic. Report actual metric scale.
 const slopeScale=SURFACES[p.material].meters/(p.meters/repeats);
 const grout=p.kind==='masonry'?[112,106,92]:p.kind==='roof'?[47,54,58]:[58,42,29];
 const at=(x,y)=>heights[wrap(y,size)*size+wrap(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,k=(wrap(y,sourceSize)*sourceSize+wrap(x,sourceSize))*4,q=architectureSample(id,(x+.5)/size,(y+.5)/size,size,seed);
  heights[i/4]=q.height;
  for(const key of ['albedo','normal','orm'])plain[key].set(base[key].subarray(k,k+4),i);
  for(let c=0;c<3;c++)albedo[i+c]=srgb(lin(grout[c])*(1-q.face)+lin(base.albedo[k+c])*q.tone*q.face);
  albedo[i+3]=255;
  orm.set([Math.round(base.orm[k]*q.face+190*(1-q.face)),Math.round(base.orm[k+1]*q.face+238*(1-q.face)),0,255],i);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,q=architectureSample(id,(x+.5)/size,(y+.5)/size,size,seed),dx=(at(x+1,y)-at(x-1,y))*size/(2*p.meters),dy=(at(x,y+1)-at(x,y-1))*size/(2*p.meters);
  const nz=Math.max(.1,plain.normal[i+2]/127.5-1),a=(plain.normal[i]/127.5-1)/nz*q.face*slopeScale-dx,b=(plain.normal[i+1]/127.5-1)/nz*q.face*slopeScale-dy,l=Math.hypot(a,b,1);
  normal.set([byte(.5+.5*a/l),byte(.5+.5*b/l),byte(.5+.5/l),255],i);
 }
 return {size,albedo,normal,orm,plain,meters:p.meters,sourceRepeatMeters:p.meters/repeats};
}
