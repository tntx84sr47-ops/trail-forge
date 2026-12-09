import {wetMaterial,puddleCoverage,reflectedWater,rainRipple} from './wet-lighting-optics.mjs';
import {displayRGB} from './actor-lighting-probe.mjs';
/** Identical synthetic surface geometry/lighting. CPU raster, not a game render.
 * Reflection is an authored analytic sky/tree silhouette sample, never claimed SSR.
 */
const clamp=x=>Math.max(0,Math.min(1,x));
const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const noise=(x,z)=>.5+.22*Math.sin(x*19+z*11)+.16*Math.sin(x*41-z*17)+.11*Math.cos(x*91+z*77);
const sun=norm([-.45,.48,.75]);
function skySample(n,v){
 const d=dot(n,v),r=n.map((x,i)=>2*d*x-v[i]);
 const t=clamp(r[1]*1.2),sky=[.52+.19*t,.61+.12*t,.65+.17*t];
 const silhouettes=clamp((.28-r[1])*6)*(.5+.5*Math.sin(r[0]*28+r[2]*5))**2;
 const glint=Math.max(0,dot(r,sun))**90;
 return sky.map((x,i)=>x*(1-.64*silhouettes)+glint*[2.4,1.85,1.2][i]);
}
export function renderWetPanel(w,h,enhanced){
 const out=new Uint8ClampedArray(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=(i+.5)/w,v=(j+.5)/h,depth=.7+9*(1-v)**2;
  const x=(u-.5)*depth*2,z=depth,grain=noise(x,z);
  let kind='soil',base=[.22,.135,.075],rough=.84;
  if(u<.24||u>.76){kind='grass';base=[.095,.16,.055];rough=.92;}
  else if(Math.abs(Math.sin(x*2.1+z*.7))>.88){kind='stone';base=[.28,.29,.27];rough=.77;}
  const depression=Math.max(0,.043*(1-((x-.15)/.82)**2-((z-2.25)/1.55)**2)),slope=2.0;
  const normal=norm([.095*Math.sin(x*20+z*14),1,.09*Math.cos(z*23-x*16)]),view=norm([-x,1.65,z]);
  const m=wetMaterial({kind,albedo:base.map(c=>c*(.75+.45*grain)),roughness:rough,wetness:enhanced?.91:0});
  const lambert=Math.max(0,dot(normal,sun)),diffuse=m.albedo.map(c=>c*(.50+.67*lambert));
  const hvec=norm(view.map((a,k)=>a+sun[k])),nh=Math.max(0,dot(normal,hvec));
  const gloss=m.coat*.15*nh**(8+70*(1-m.roughness));
  let rgb=diffuse.map((c,k)=>c+gloss*[1,.85,.65][k]);
  const coverage=enhanced?puddleCoverage({wetness:.96,depressionM:depression,slopeDeg:slope,drainage:.05,material:kind,receiverValid:true}):0;
  const n=rainRipple(x,z,12,.6,z,'high');
  const sky=skySample(n,view);
  // In a puddle, darkened substrate + physically-inspired Fresnel environment.
  const water=reflectedWater({body:rgb.map(c=>c*.56),sky,normal:n,view,coverage:1}).rgb;
  rgb=rgb.map((c,k)=>c*(1-coverage)+water[k]*coverage);
  out.set([...displayRGB(rgb),255],(j*w+i)*4);
 }
 return out;
}
