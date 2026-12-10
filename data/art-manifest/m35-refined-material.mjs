// V10.6 original procedural texture candidates; no acquired scans or baked lighting.
export const SURFACE_KINDS=["bark","endgrain","leaf"];
const tau=2*Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function hash(x,y,seed){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
const mod=(v,n)=>((v%n)+n)%n;
function noise(u,v,nx,ny,seed,repeat){
 const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
 const h=(x,y)=>hash(repeat?mod(x,nx):x,repeat?mod(y,ny):y,seed);
 return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b);
}
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const byte=x=>Math.round(clamp(x)*255);
export function surfaceField(kind,u,v,seed=42){
 if(!SURFACE_KINDS.includes(kind)||!Number.isSafeInteger(seed)||!Number.isFinite(u)||!Number.isFinite(v))throw Error("invalid surface field");
 let height,base,rough,ao;
 if(kind==="bark"){
  const warp=.035*Math.sin(tau*v)+.028*(noise(u,v,5,3,seed,true)-.5);
  const broad=noise(u+warp,v,13,3,seed+1,true),fine=noise(u+warp*.7,v,43,9,seed+2,true),grain=noise(u,v,87,37,seed+3,true);
  const fissure=clamp((.34-broad)*5)*(.55+.45*fine);
  const weather=noise(u,v,4,5,seed+4,true),lichen=clamp((weather-.73)*5)*clamp((noise(u,v,28,22,seed+8,true)-.43)*3);
  height=.18+.62*broad+.14*fine+.06*grain-.16*fissure;
  const gain=.58+.43*broad+.17*fine+.11*grain-.22*fissure;
  base=[mix(.25*gain,.25,lichen*.65),mix(.143*gain,.25,lichen*.65),mix(.067*gain,.16,lichen*.65)];
  rough=clamp(.83+.10*fissure-.08*lichen+.05*(grain-.5),.65,.98);ao=1-.24*fissure;
 }else if(kind==="endgrain"){
  const x=u-.5,y=v-.5,r=Math.hypot(x*.94,y*1.06),angle=Math.atan2(y,x);
  const irregular=r+.012*Math.sin(5*angle)*clamp(r*7)+.018*(noise(u,v,7,7,seed,false)-.5);
  const rings=.5+.5*Math.cos(tau*(irregular*16+.12*Math.sin(irregular*35)));
  const dark=rings**5,edge=smooth(clamp((r-.40)*14)),grain=noise(u,v,65,65,seed+7,false);
  const split=clamp((.055-Math.abs(Math.sin(angle*3+.35)))*18)*smooth(clamp((r-.19)*4))*clamp((.53-r)*13);
  height=.45+.08*rings+.07*grain-.22*split-.08*edge;
  const gain=.95-.35*dark-.35*split+.12*(grain-.5);
  base=[mix(.37*gain,.13,edge),mix(.22*gain,.073,edge),mix(.105*gain,.032,edge)];
  rough=clamp(.86+.09*edge+.06*split,.7,.98);ao=1-.32*split;
 }else{
  // U follows the leaf length, V goes from edge to edge.
  const x=u,y=2*v-1,mid=Math.exp(-Math.abs(y)*55),edge=smooth(clamp((Math.abs(y)-.69)*3.3));
  const curve=x-.23*Math.abs(y)-.035*y*y;
  const veins=Math.exp(-Math.abs(Math.sin(tau*curve*5.5))*10)*Math.exp(-Math.abs(y)*.8);
  const mottled=noise(u,v,12,8,seed+5,false),micro=noise(u,v,73,51,seed+6,false);
  const spot=clamp((noise(u,v,21,16,seed+9,false)-.74)*5)*clamp((mottled-.35)*3);
  height=.38+.18*mid+.075*veins+.12*mottled+.035*micro-.06*edge;
  const gain=.72+.42*mottled+.12*micro-.28*spot-.23*edge;
  base=[.32*gain+.08*mid+.03*veins,.16*gain+.04*mid+.018*veins,.048*gain+.014*mid];
  rough=clamp(.84+.07*edge+.07*spot-.06*mid,.7,.98);ao=1-.10*spot;
 }
 return {height,base:base.map(x=>clamp(x)),rough,ao};
}
export function bakeRefinedMaterial(kind,size=256,seed=42){
 if(!SURFACE_KINDS.includes(kind)||!Number.isInteger(size)||size<32||size>1024||!Number.isSafeInteger(seed)||Math.abs(seed)>2147483600)throw Error("invalid material bake");
 const n=size*size,albedo=new Uint8Array(n*4),normal=new Uint8Array(n*4),orm=new Uint8Array(n*4),height=new Float64Array(n);
 const repeat=kind==="bark",strength=kind==="bark"?.026:kind==="endgrain"?.009:.007;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,f=surfaceField(kind,(x+.5)/size,(y+.5)/size,seed);height[i]=f.height;
  albedo.set([...f.base.map(v=>byte(srgb(v))),255],i*4);orm.set([byte(f.ao),byte(f.rough),0,255],i*4);
 }
 const at=(x,y)=>height[(repeat?mod(y,size):clamp(y,0,size-1))*size+(repeat?mod(x,size):clamp(x,0,size-1))];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(at(x+1,y)-at(x-1,y))*size*.5*strength,dy=(at(x,y+1)-at(x,y-1))*size*.5*strength;
  const l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],(y*size+x)*4);
 }
 return {kind,size,albedo,normal,orm};
}
