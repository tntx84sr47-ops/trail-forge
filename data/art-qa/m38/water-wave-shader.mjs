// Generate a portable GLSL-style function from the exact reference wave constants.
// Host supplies world XZ, bounded time, per-pixel depth, wind heading and footprint.
import {WAVE_LAYERS} from './water-wave-model.mjs';
const num=x=>Number.isInteger(x)?x.toFixed(1):String(x);
export function waveShaderSource(maxLayers=6){
 if(!Number.isInteger(maxLayers)||maxLayers<1||maxLayers>6)throw Error('invalid layer limit');
 const blocks=WAVE_LAYERS.slice(0,maxLayers).map((l,i)=>`{
  float lod=smoothstep(0.0,1.0,quality-${num(i)});
  float aa=1.0-smoothstep(0.22,0.55,footprint/${num(l.wavelength)});
  float a=${num(l.amplitude)}*amp*lod*aa;
  float k=6.283185307179586/${num(l.wavelength)};
  float angle=heading+${num(l.angle)};
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*time_s+${num(l.phase)};
  float c=a*cos(phase);
  result+=vec3(a*sin(phase),c*k*dir);
 }`).join('\n');
 return `// Generated micro-wave field. No vertex displacement.
vec3 m38_wave(vec2 world_xz,float time_s,float depth,float wind,float heading,float quality,float footprint){
 float amp=(0.22+0.78*clamp(wind,0.0,1.0))*smoothstep(0.05,0.4,depth);
 vec3 result=vec3(0.0);
 ${blocks}
 return result;
}
vec3 m38_normal(vec3 base,vec2 slopes){
 vec2 xz=base.xz/max(base.y,0.0001)-slopes;
 return normalize(vec3(xz.x,1.0,xz.y));
}
float m38_fresnel(float cos_theta){
 float f0=0.020373187841971414;
 return f0+(1.0-f0)*pow(1.0-clamp(cos_theta,0.0,1.0),5.0);
}
`;
}
