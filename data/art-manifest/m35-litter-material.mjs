// V11c.2 original repeating microtextures for simple/cluster geometry.
// Not photographic scans. No displacement or changes to fitted geometry.
export const LITTER_MATERIALS=["limestone","needle","leaf_fragment"];
const sat=x=>Math.max(0,Math.min(1,x)),tau=Math.PI*2,byte=x=>Math.round(sat(x)*255),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function bakeLitterMaterial(kind,size=64,seed=42){
 if(!LITTER_MATERIALS.includes(kind)||![32,64,128,256].includes(size)||!Number.isSafeInteger(seed))throw Error("invalid litter material");
 const wrap=(x,n)=>(x%n+n)%n,sm=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
 function hash(x,y,k){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
 function noise(u,v,nx,ny,k){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(wrap(x,nx),wrap(y,ny),k);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b);}
 const height=new Float32Array(size*size),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,i=y*size+x,n=noise(u,v,5,5,1),fine=noise(u,v,24,24,2),warp=noise(u,v,8,7,3);let base,h,r,ao;
  if(kind==="limestone"){
   const pit=sat((.34-fine)*5),vein=Math.exp(-Math.pow(Math.sin(tau*(u*2+v*3+.22*warp)),2)/.035),g=.68+.28*n+.22*fine+.09*vein-.18*pit;
   base=[.44*g,.40*g,.31*g];h=.45*n+.32*fine-.30*pit+.08*vein;r=.77+.15*pit+.07*fine;ao=1-.28*pit;
  }else{
   const fibers=.5+.5*Math.sin(tau*(v*(kind==="needle"?9:5)+.28*noise(u,v,3,6,7))),grain=noise(u,v,5,23,8),spot=sat((n-.63)*4),g=.7+.3*n+.13*grain-.21*spot;
   base=(kind==="needle"?[.27,.135,.043]:[.36,.155,.045]).map(c=>c*g);h=.45*fibers+.35*grain+.12*fine;r=.79+.13*spot+.07*fine;ao=1-.12*spot;
  }
  height[i]=h;albedo.set([...base.map(v=>byte(srgb(sat(v)))),255],i*4);orm.set([byte(ao),byte(r),0,255],i*4);
 }
 const at=(x,y)=>height[wrap(y,size)*size+wrap(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const strength=kind==="limestone"?.018:.007,dx=(at(x+1,y)-at(x-1,y))*size*.5*strength,dy=(at(x,y+1)-at(x,y-1))*size*.5*strength,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],4*(y*size+x));}
 return {albedo,normal,orm,size,kind};
}
