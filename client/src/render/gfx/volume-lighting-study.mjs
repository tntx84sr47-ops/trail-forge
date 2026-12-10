import {portalVisibility,mediumDensity,integrateVolume,compositeVolume} from './volume-lighting-reference.mjs';
import {ROOMS,SPECS} from './interior-art-data.mjs';
import {displayRGB} from './actor-lighting-probe.mjs';
/** CPU reference render, forge layout from existing interior recipes, proxy box geometry.
 * Window is explicitly authored for study, not a verified opening in current game.
 * Same opaque scene, materials, camera, sun in both panels; only volume differs. */
const unit=v=>{const m=Math.hypot(...v);return v.map(x=>x/m);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b,t)=>a.map((x,i)=>x+b[i]*t);
const room={min:[-3.4,0,-3.5],max:[3.4,3.3,3.5]};
const portal={verified:true,center:[-3.4,2.15,-.95],normal:[1,0,0],u:[0,0,1],v:[0,1,0],halfWidth:.78,halfHeight:.58,transmission:.90};
const sun=unit([-.79,.42,-.23]),sunColor=[1.0,.82,.54];
const eye=[2.45,1.85,3.25],forward=unit([-3.3,-.48,-6.3]),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward));
const props=ROOMS.forge.primary.map(([kind,x,z,angle=0])=>{
 const [w,d,h]=SPECS[kind],swap=Math.abs(angle%180)===90;
 const sx=(swap?d:w)/2,sz=(swap?w:d)/2;
 return {kind,min:[x-sx,0,z-sz],max:[x+sx,h,z+sz]};
});
function slab(o,d,b){
 let a=-Infinity,z=Infinity,na=[0,0,0],nz=[0,0,0];
 for(let k=0;k<3;k++){
  if(Math.abs(d[k])<1e-9){if(o[k]<b.min[k]||o[k]>b.max[k])return null;continue;}
  let t0=(b.min[k]-o[k])/d[k],t1=(b.max[k]-o[k])/d[k],s=-1;
  if(t0>t1){[t0,t1]=[t1,t0];s=1;}
  if(t0>a){a=t0;na=[0,0,0];na[k]=s;}
  if(t1<z){z=t1;nz=[0,0,0];nz[k]=-s;}
  if(a>z)return null;
 }
 return z>1e-5?{entry:a,exit:z,nEntry:na,nExit:nz}:null;
}
function lightAt(p){
 const v=portalVisibility(p,sun,portal);if(!v)return 0;
 const t=(portal.center[0]-p[0])/sun[0];
 for(const box of props){const hit=slab(add(p,sun,.002),sun,box);if(hit&&hit.entry<t&&hit.exit>0)return 0;}
 return v;
}
function opaqueRay(d){
 const wall=slab(eye,d,room);if(!wall)return null;
 let depth=wall.exit,n=wall.nExit.map(x=>-x),kind=n[1]>.5?'floor':n[1]<-.5?'ceiling':'wall';
 for(const box of props){const h=slab(eye,d,box);if(h&&h.entry>0&&h.entry<depth){depth=h.entry;n=h.nEntry;kind=box.kind;}}
 const p=add(eye,d,depth);
 const isWindow=kind==='wall'&&Math.abs(p[0]-portal.center[0])<1e-5&&Math.abs(p[1]-portal.center[1])<portal.halfHeight&&Math.abs(p[2]-portal.center[2])<portal.halfWidth;
 let base=kind==='floor'?[.20,.125,.068]:kind==='ceiling'?[.13,.085,.047]:kind==='wall'?[.23,.16,.096]:kind==='anvil'?[.13,.15,.16]:kind==='forge'?[.19,.17,.14]:[.22,.13,.065];
 const grain=.86+.14*(.5+.5*Math.sin(p[0]*51+p[2]*23+p[1]*8)*Math.cos(p[1]*37+p[2]*11));
 const ambient=.24+.10*Math.max(0,n[1]),direct=lightAt(add(p,n,.003))*Math.max(0,dot(n,sun))*1.45;
 const surface=isWindow?[.86,.94,.92]:base.map((x,i)=>x*grain*(ambient+direct*sunColor[i]));
 return {depth,surface};
}
export function renderForgeVolume(width,height,enhanced){
 const pixels=new Uint8ClampedArray(width*height*4),aspect=width/height;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=((x+.5)/width*2-1)*aspect*.53,v=(1-(y+.5)/height*2)*.53;
  const d=unit(forward.map((a,i)=>a+right[i]*u+up[i]*v)),hit=opaqueRay(d);
  let color=hit?.surface??[.1,.13,.14];
  if(enhanced&&hit){
   // Four stratified passes for offline reference only; not a real-time tier budget.
   const volume={transmission:0,radiance:[0,0,0]};
   for(const sampleOffset of [.125,.375,.625,.875]){
    const vol=integrateVolume({origin:eye,direction:d,depth:hit.depth,tier:'ultra',cosTheta:dot(d,sun),g:.45,sampleOffset,
     sample:p=>({extinction:mediumDensity(p[1],{baseDensity:.076,heightFalloff:.12}),albedo:.74,visibility:lightAt(p),light:sunColor.map(a=>a*2.4)})});
    volume.transmission+=vol.transmission*.25;for(let k=0;k<3;k++)volume.radiance[k]+=vol.radiance[k]*.25;
   }
   color=compositeVolume(color,volume);
  }
  pixels.set([...displayRGB(color),255],(y*width+x)*4);
 }
 return pixels;
}
