// Portable analytic micro-wave shading; no displacement of gameplay or review mesh.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const WAVE_LAYERS=Object.freeze([
 Object.freeze({wavelength:1.7,amplitude:.018,angle:-.25,phase:.8}),
 Object.freeze({wavelength:.83,amplitude:.009,angle:.55,phase:2.1}),
 Object.freeze({wavelength:.39,amplitude:.0035,angle:-.95,phase:4.2}),
 Object.freeze({wavelength:.19,amplitude:.0016,angle:1.25,phase:1.5}),
 Object.freeze({wavelength:.095,amplitude:.00065,angle:-1.6,phase:5.1}),
 Object.freeze({wavelength:.048,amplitude:.00024,angle:.9,phase:3.3})
]);
export const WAVE_TIERS=Object.freeze({mobile:2,balanced:4,high:6});
export function waveSample({x,z,time,depth,wind=0,heading=0,quality=4,footprint=0}){
 if(![x,z,time,depth,wind,heading,quality,footprint].every(Number.isFinite)||depth<0||wind<0||wind>1||quality<0||quality>6||footprint<0||Math.abs(time)>86400||Math.abs(x)>100000||Math.abs(z)>100000)throw Error('invalid wave sample');
 const shore=smooth(.05,.4,depth),amp=(.22+.78*wind)*shore;
 let h=0,dx=0,dz=0,dt=0,bound=0,active=0;
 for(let i=0;i<WAVE_LAYERS.length;i++){
  const l=WAVE_LAYERS[i],lod=smooth(0,1,quality-i),aa=1-smooth(.22,.55,footprint/l.wavelength),a=l.amplitude*amp*lod*aa;
  if(!a)continue;active++;
  const k=2*Math.PI/l.wavelength,theta=heading+l.angle,ux=Math.cos(theta),uz=Math.sin(theta),omega=Math.sqrt(9.81*k),p=k*(ux*x+uz*z)-omega*time+l.phase,c=Math.cos(p)*a;
  h+=a*Math.sin(p);dx+=c*k*ux;dz+=c*k*uz;dt-=c*omega;bound+=a;
 }
 return {height:h,dx,dz,dt,amplitudeBound:bound,active};
}
// Combine analytic slopes with a geometric normal, no mesh displacement.
export function waveNormal(base,sample){
 if(base.length!==3||!base.every(Number.isFinite)||base[1]<=0||![sample.dx,sample.dz].every(Number.isFinite))throw Error('invalid normal');
 const x=base[0]/base[1]-sample.dx,z=base[2]/base[1]-sample.dz,l=Math.hypot(x,1,z);
 return [x/l,1/l,z/l];
}
// Schlick Fresnel for freshwater IOR ~1.333; not an environment reflection lookup.
export function waterFresnel(cosTheta){if(!Number.isFinite(cosTheta))throw Error('invalid view cosine');const f0=((1.333-1)/(1.333+1))**2;return f0+(1-f0)*(1-clamp(cosTheta))**5;}
