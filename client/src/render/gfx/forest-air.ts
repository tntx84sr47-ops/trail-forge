/** Local atmosphere decoration; integrates with existing sky/wind rather than replacing them.
 * One instanced point batch, no post-processing, no gameplay or physics.
 */
import * as THREE from 'three';
export type AtmosphereTier='low'|'medium'|'high'|'ultra';
export const PARTICLE_LIMIT:Record<AtmosphereTier,number>={low:0,medium:48,high:128,ultra:220};
export type AirKind='pollen'|'fireflies'|'dust';
const VERT=`
 attribute float aSeed;
 uniform float uTime,uWind,uPixel,uNight;
 uniform vec2 uDir;
 varying float vAlpha;
 void main(){
  float ph=aSeed*6.2831853;
  vec3 p=position;
  p.xz+=uDir*sin(uTime*.20+ph)*uWind*.48;
  p.x+=sin(uTime*.41+ph)*.32;
  p.y+=sin(uTime*.31+ph*2.1)*.16;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((1.4+uNight*2.0)*uPixel*12.0/max(2.0,-mv.z),1.0,8.0);
  vAlpha=(.35+.65*pow(.5+.5*sin(uTime*(.65+aSeed*.8)+ph),2.0))*(1.0-smoothstep(14.0,36.0,-mv.z));
 }`;
const FRAG=`
 uniform vec3 uColor;
 uniform float uOpacity;
 varying float vAlpha;
 void main(){
  float d=length(gl_PointCoord-vec2(.5))*2.0;
  float a=(1.0-smoothstep(.1,1.0,d))*vAlpha*uOpacity;
  if(a<.015)discard;
  gl_FragColor=vec4(uColor,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
export class ForestAir{
 readonly points:THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
 private readonly uniforms={uTime:{value:0},uWind:{value:0},uPixel:{value:1},uNight:{value:0},uDir:{value:new THREE.Vector2(1,0)},uColor:{value:new THREE.Color(0xd6c88b)},uOpacity:{value:0}};
 private disposed=false;
 constructor(seed=42){
  const n=PARTICLE_LIMIT.ultra,p=new Float32Array(n*3),s=new Float32Array(n);let x=seed|0||1;
  const rnd=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
  for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*13;p.set([Math.cos(a)*r,.3+rnd()*4.4,Math.sin(a)*r],i*3);s[i]=rnd();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aSeed',new THREE.BufferAttribute(s,1));g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=2;
  const m=new THREE.ShaderMaterial({uniforms:this.uniforms,vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,blending:THREE.NormalBlending});
  this.points=new THREE.Points(g,m);this.points.name='forest-air';this.points.visible=false;
 }
 update(time:number,tier:AtmosphereTier,kind:AirKind,weather:string,wind:number,dir:number,pixelRatio:number,night:number){
  if(this.disposed)return;
  const n=PARTICLE_LIMIT[tier],wet=weather==='rain'||weather==='storm';
  this.points.visible=n>0&&!wet&&(kind!=='fireflies'||night>.5);
  this.points.geometry.setDrawRange(0,n);
  const u=this.uniforms;u.uTime.value=Number.isFinite(time)?time:0;
  u.uWind.value=Math.max(0,Math.min(1,Number.isFinite(wind)?wind:0));u.uDir.value.set(Math.cos(dir||0),Math.sin(dir||0));
  u.uPixel.value=Math.max(.5,Math.min(2,pixelRatio||1));u.uNight.value=kind==='fireflies'?1:0;
  u.uColor.value.setHex(kind==='fireflies'?0xc6d970:kind==='dust'?0xc8b18a:0xe5d6a1);
  u.uOpacity.value=kind==='fireflies'?.84:kind==='dust'?.27:.43;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.points.removeFromParent();this.points.geometry.dispose();this.points.material.dispose();}
}
/** Lab-local fog and sunlight profile only. Production sky and height-fog remain authoritative. */
export function forestLight(time:'morning'|'day'|'dusk'|'night',weather:'clear'|'rain'){
 const base=time==='morning'?[0xbcc6be,0xffd6a0,2.1,.025]:time==='day'?[0xb7ced5,0xfff1d9,2.7,.010]:time==='dusk'?[0xbba095,0xffb57c,1.7,.018]:[0x344761,0x9bb9e6,.34,.023];
 return {fog:weather==='rain'?0x7f939a:base[0]!,sun:weather==='rain'?0xd3dce0:base[1]!,intensity:weather==='rain'?.65:base[2]!,density:base[3]!*(weather==='rain'?1.5:1)};
}
