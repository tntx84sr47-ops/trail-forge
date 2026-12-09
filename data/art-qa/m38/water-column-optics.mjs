// M3.8 water column reference: consumes M3.7 lighting; never owns weather/exposure.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const valid3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const unit=v=>{if(!valid3(v)||Math.hypot(...v)<1e-9)throw Error('invalid direction');const l=Math.hypot(...v);return v.map(x=>x/l);};
const color=v=>{if(!valid3(v)||v.some(x=>x<0||x>64))throw Error('invalid linear color');return v;};
export const WATER_IOR=1.333;
export const WATER_OPTICS=Object.freeze({absorption:Object.freeze([.95,.32,.48]),scatter:Object.freeze([.022,.105,.095]),maxPathM:40,maxGlint:4});
export function waterColumn({depth,normal,view,bottom,sky,localReflection=null,reflectionConfidence=0,roughness=.22,turbidity=0,lighting}){
 if(![depth,roughness,turbidity,reflectionConfidence].every(Number.isFinite)||depth<0||roughness<.04||roughness>1||turbidity<0||turbidity>1||reflectionConfidence<0||reflectionConfidence>1)throw Error('invalid water inputs');
 const n=unit(normal),v=unit(view),nv=dot(n,v);if(nv<=0||n[1]<=0)throw Error('front-facing water required');
 const ground=color(bottom),environment=color(sky),l=lighting;
 if(!l||![l.sun,l.moon,l.sky].every(x=>Number.isFinite(x)&&x>=0&&x<=64))throw Error('invalid lighting');
 const local=localReflection===null?null:color(localReflection),confidence=local?reflectionConfidence:0;
 const reflected=v.map((x,i)=>2*nv*n[i]-x);
 const eta=1/WATER_IOR,ct=Math.sqrt(Math.max(0,1-eta*eta*(1-nv*nv)));
 const refracted=v.map((x,i)=>-eta*x+(eta*nv-ct)*n[i]);
 const path=Math.min(WATER_OPTICS.maxPathM,depth/Math.max(.05,-refracted[1]));
 const f0=((WATER_IOR-1)/(WATER_IOR+1))**2,F=f0+(1-f0)*(1-clamp(nv))**5;
 const transmission=WATER_OPTICS.absorption.map(k=>Math.exp(-k*(1+2*turbidity)*path));
 const body=ground.map((x,i)=>x*transmission[i]+WATER_OPTICS.scatter[i]*l.sky*(1-transmission[i]));
 const env=environment.map((x,i)=>x*(1-confidence)+(local?local[i]*confidence:0));
 // Bounded GGX-inspired directional glint. Artist gain, no claim of radiometric energy conservation.
 function glint(direction,gain,tint){
  const s=unit(direction);color(tint);const nl=dot(n,s);if(nl<=0||gain===0)return [0,0,0];
  const sum=s.map((x,i)=>x+v[i]);if(Math.hypot(...sum)<1e-9)return [0,0,0];
  const h=unit(sum),nh=clamp(dot(n,h)),vh=clamp(dot(v,h)),a=roughness*roughness,a2=a*a,D=a2/(Math.PI*(nh*nh*(a2-1)+1)**2);
  const k=(roughness+1)**2/8,G=(nv/(nv*(1-k)+k))*(nl/(nl*(1-k)+k)),fh=f0+(1-f0)*(1-vh)**5;
  const weight=Math.min(WATER_OPTICS.maxGlint,gain*D*G*fh/(4*Math.max(.001,nv)));
  return tint.map(x=>x*weight);
 }
 const sun=glint(l.sunDirection,l.sun,l.sunColor),moon=glint(l.moonDirection,l.moon,l.moonColor);
 const rgb=body.map((x,i)=>x*(1-F)+env[i]*F+sun[i]+moon[i]);
 return {rgb,body,environment:env,transmission,pathM:path,fresnel:F,reflectionDirection:reflected,refractionDirection:refracted,sunGlint:sun,moonGlint:moon,reflectionConfidence:confidence};
}
