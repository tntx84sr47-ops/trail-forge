/** NG04: periodic detail tones in the existing linear vertex-color material.
 * UV unit = 1.7m in current kit. No new texture or uniform.
 * CPU implementation mirrors GLSL for repeat / minification / range checks.
 */
const TAU=6.283185307179586;
function fade(x){const t=Math.max(0,Math.min(1,(x-.16)/.34));return 1-t*t*(3-2*t);}
export function interiorTone(kind,u,v,du=0,dv=0){
 const wave=(cycles,phase,width)=>Math.cos(TAU*phase)*fade(Math.abs(cycles*width));
 if(kind===5){
  const a=wave(272,u*272,du),b=wave(238,v*238,dv);
  const slow=wave(7,u*7+v*5,du+dv);
  return 1+.065*a+.055*b+.045*a*b+.035*slow;
 }
 if(kind===6){
  const a=wave(28,v*28,dv),b=wave(11,u*11+v*7,du+dv);
  const c=wave(47,u*31-v*47,du+dv);
  return 1+.075*a+.035*b+.025*c;
 }
 if(kind===7){
  const a=wave(68,u*68,du),b=wave(94,v*94,dv),c=wave(34,u*34+v*47,du+dv);
  return 1+.10*a+.07*b+.07*a*b+.035*c;
 }
 return 1;
}
export const INTERIOR_GLSL=`
float ng04Fade(float x){return 1.0-smoothstep(0.16,0.50,x);}
float ng04Wave(float cycles,float phase,float width){return cos(6.28318530718*phase)*ng04Fade(abs(cycles*width));}
float ng04InteriorTone(float kind,vec2 uv,vec2 fw){
 if(kind<5.5){
  float a=ng04Wave(272.0,uv.x*272.0,fw.x),b=ng04Wave(238.0,uv.y*238.0,fw.y);
  float slow=ng04Wave(7.0,uv.x*7.0+uv.y*5.0,fw.x+fw.y);
  return 1.0+0.065*a+0.055*b+0.045*a*b+0.035*slow;
 }
 if(kind<6.5){
  float a=ng04Wave(28.0,uv.y*28.0,fw.y),b=ng04Wave(11.0,uv.x*11.0+uv.y*7.0,fw.x+fw.y);
  float c=ng04Wave(47.0,uv.x*31.0-uv.y*47.0,fw.x+fw.y);
  return 1.0+0.075*a+0.035*b+0.025*c;
 }
 float a=ng04Wave(68.0,uv.x*68.0,fw.x),b=ng04Wave(94.0,uv.y*94.0,fw.y),c=ng04Wave(34.0,uv.x*34.0+uv.y*47.0,fw.x+fw.y);
 return 1.0+0.10*a+0.07*b+0.07*a*b+0.035*c;
}
`;
