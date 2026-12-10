/** M3.7 actor light study. Linear RGB, unit vectors, world metres. Preview model only. */
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>{const m=Math.hypot(...v);return m>1e-9?v.map(x=>x/m):[0,1,0];};
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export const actorResponse=Object.freeze({
 skin:{wrap:.22,roughness:.64,metal:0,scatter:[.055,.024,.012],sheen:.00},
 hair:{wrap:.08,roughness:.58,metal:0,scatter:[.024,.014,.008],sheen:.075},
 eye:{wrap:0,roughness:.20,metal:0,scatter:[0,0,0],sheen:0},
 linen:{wrap:.10,roughness:.86,metal:0,scatter:[.008,.008,.008],sheen:.055},
 leather:{wrap:.05,roughness:.72,metal:0,scatter:[0,0,0],sheen:.018},
 iron:{wrap:0,roughness:.38,metal:.82,scatter:[0,0,0],sheen:0},
 hoof:{wrap:.02,roughness:.73,metal:0,scatter:[0,0,0],sheen:.01},
 ground:{wrap:0,roughness:.92,metal:0,scatter:[0,0,0],sheen:0}
});
/** A portable, bounded response approximation, not full BRDF/SSS or native shader.
 * Same albedo, geometry, lighting input for both modes. Baseline = neutral diffuse+specular probe.
 * Occlusion modulates indirect light; does not black out the direct key or alter game visibility.
 */
export function shadeActorProbe({kind,albedo,normal,view,light,lightColor=[1,.91,.79],sky=[.52,.67,.9],ground=[.40,.32,.25],direct=1.15,ambient=.55,occlusion=1,thickness=0,enhanced=true}){
 const p=actorResponse[kind]??actorResponse.ground,n=unit(normal),v=unit(view),l=unit(light),h=unit(v.map((x,i)=>x+l[i]));
 const nl=dot(n,l),nv=clamp(dot(n,v)),nh=clamp(dot(n,h)),vh=clamp(dot(v,h)),lambert=clamp(nl);
 const wrap=enhanced?p.wrap:0;
 // Keep front-facing peak at one; redistribute a small diffuse fraction toward the terminator.
 const diffuse=mix(lambert,clamp((nl+wrap)/(1+wrap)),enhanced?.65:0);
 const rough=p.roughness,exponent=2/(rough*rough)-2,highlight=Math.pow(nh,Math.max(1,exponent))*lambert;
 const hemi=enhanced?clamp(n[1]*.5+.5):.65;
 const contact=enhanced?mix(.38,1,clamp(occlusion)):1;
 const edge=enhanced?Math.pow(1-nv,2)*lambert*p.sheen:0;
 const back=enhanced?clamp(-nl)*clamp(thickness):0;
 const out=albedo.map((base,i)=>{
  base=clamp(base);const f0=mix(.04,base,p.metal),f=f0+(1-f0)*Math.pow(1-vh,5);
  const spec=highlight*f*(1.0+1.2*(1-rough));
  const bounce=mix(ground[i],sky[i],hemi);
  return Math.max(0,base*(1-p.metal)*(ambient*bounce*contact+direct*diffuse*lightColor[i])+direct*lightColor[i]*(spec+edge*base+back*p.scatter[i])+ambient*bounce*f*.35*contact);
 });
 return out;
}
/** Contact shadow is indirect occlusion only. Contacts must be grounded and receiver-validated.
 * Returns transmittance, never below floor. Multiple shadows combine by max darkness, not product.
 */
export function contactTransmittance(point,contacts,{floor=.48,maxHeight=.24}={}){
 let dark=0;
 for(const c of contacts){
  if(!c||c.grounded!==true||c.receiver!==point.receiver||![c.x,c.z,c.height,c.rx,c.rz,c.weight,c.yaw??0].every(Number.isFinite)||c.height<0||c.height>=maxHeight||c.rx<=0||c.rz<=0)continue;
  const dx=point.x-c.x,dz=point.z-c.z,co=Math.cos(c.yaw??0),si=Math.sin(c.yaw??0);
  const x=(co*dx+si*dz)/c.rx,z=(-si*dx+co*dz)/c.rz,r2=x*x+z*z;
  const falloff=1-smooth(Math.min(1,r2));const lift=1-smooth(c.height/maxHeight);
  dark=Math.max(dark,clamp(c.weight)*falloff*lift);
 }
 return 1-(1-clamp(floor))*dark;
}
export function displayRGB(rgb,exposure=1){
 return rgb.map(x=>{x=Math.max(0,x*exposure);const t=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));return Math.round(255*(t<=.0031308?12.92*t:1.055*t**(1/2.4)-.055));});
}
