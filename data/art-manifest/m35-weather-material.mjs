// V10.8-ART: independent weathering study. Original authored fields, not scans.
// Age changes relief; rain changes color and roughness only. Moss is a coverage field.
import {surfaceField} from "./m35-refined-material.mjs";
export const WEATHER_FAMILIES=["bark","leaf","stone"];
export const WEATHER_STATES=Object.freeze({fresh:Object.freeze({age:0,wet:0,moss:0}),aged:Object.freeze({age:.8,wet:0,moss:0}),mossy:Object.freeze({age:.8,wet:0,moss:.8}),rain:Object.freeze({age:.8,wet:1,moss:.8})});
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,sm=x=>{x=clamp(x);return x*x*(3-2*x);},mod=(x,n)=>((x%n)+n)%n;
const tau=2*Math.PI;
function hash(x,y,s){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(u,v,nx,ny,s,wrap){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(wrap?mod(x,nx):x,wrap?mod(y,ny):y,s);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b);}
function valid(kind,state,seed){if(!WEATHER_FAMILIES.includes(kind)||!state||!["age","wet","moss"].every(k=>Number.isFinite(state[k])&&state[k]>=0&&state[k]<=1)||!Number.isSafeInteger(seed)||Math.abs(seed)>2147483500)throw Error("invalid weathering request");}
export function weatherField(kind,u,v,state,seed=42){
 valid(kind,state,seed);if(!Number.isFinite(u)||!Number.isFinite(v))throw Error("invalid UV");
 const {age,wet,moss}=state,wrap=kind!=="leaf",n=(a,b,k)=>noise(u,v,a,b,seed+k,wrap);
 const coarse=n(5,6,21),medium=n(17,23,22),fine=n(65,71,23),pores=n(109,97,24);
 let f;
 if(kind==="stone"){
  const bed=.5+.5*Math.sin(tau*(2*u+6*v+.35*coarse)),fracture=sm((.19-Math.abs(Math.sin(tau*(3*u-2*v+.45*medium))))/.19);
  const g=.66+.25*medium+.16*fine-.24*fracture;
  f={height:.29+.22*coarse+.10*bed+.11*fine-.16*fracture,base:[.29*g,.28*g,.245*g],rough:.86+.08*fracture,ao:1-.2*fracture};
 }else f=surfaceField(kind,u,v,seed);
 // Broad wetland patches rather than uniform green tint; leaves do not receive a moss layer.
 const growth=kind==="leaf"?0:moss*sm((.62*coarse+.28*medium+.10*fine-.43)/.22);
 const damage=age*sm((.57*medium+.43*coarse-.46)/.28),pitting=damage*sm((.32-pores)/.28);
 const skeleton=kind==="leaf"?Math.exp(-Math.abs(v-.5)*70):0;
 const stain=kind==="leaf"?[.18,.095,.038]:kind==="bark"?[.23,.197,.151]:[.25,.244,.218];
 const weathered=f.base.map((x,j)=>mix(x,stain[j]*(.7+.32*fine),damage*.72)*(1-.27*pitting));
 const mossColor=[.105+.055*fine,.155+.105*fine,.043+.04*fine];
 const dry=weathered.map((x,j)=>mix(x,mossColor[j],growth*.86));
 const water=wet*(.55+.45*sm(.8-f.height));
 const base=dry.map(x=>clamp(x*(1-water*(kind==="leaf"?.43:.37))));
 const rough=clamp(mix(f.rough+.07*damage,.94,growth)-water*(kind==="leaf"?.36:.28));
 const height=f.height-.09*pitting+.08*growth*(.35+.65*fine)+.025*damage*skeleton;
 return {base,rough,ao:clamp(f.ao-.12*pitting-.06*growth),height,growth,damage};
}
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,byte=x=>Math.round(clamp(x)*255);
export function bakeWeatherMaterial(kind,size=256,state=WEATHER_STATES.fresh,seed=42){
 valid(kind,state,seed);if(!Number.isInteger(size)||size<32||size>1024)throw Error("invalid texture size");
 const n=size*size,albedo=new Uint8Array(n*4),normal=new Uint8Array(n*4),orm=new Uint8Array(n*4),height=new Float64Array(n);let mossCoverage=0,meanDamage=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,f=weatherField(kind,(x+.5)/size,(y+.5)/size,state,seed);height[i]=f.height;albedo.set([...f.base.map(v=>byte(srgb(v))),255],i*4);orm.set([byte(f.ao),byte(f.rough),0,255],i*4);mossCoverage+=f.growth>.25?1:0;meanDamage+=f.damage;
 }
 const wrap=kind!=="leaf",at=(x,y)=>height[(wrap?mod(y,size):Math.max(0,Math.min(size-1,y)))*size+(wrap?mod(x,size):Math.max(0,Math.min(size-1,x)))],strength=kind==="bark"?.026:kind==="leaf"?.007:.017;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(at(x+1,y)-at(x-1,y))*size*.5*strength,dy=(at(x,y+1)-at(x,y-1))*size*.5*strength,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],(y*size+x)*4);}
 return {kind,size,albedo,normal,orm,mossCoverage:mossCoverage/n,meanDamage:meanDamage/n};
}
