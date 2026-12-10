import {wetMaterial,puddleCoverage,reflectedWater,rainRipple} from './wet-lighting-optics.mjs';
import {displayRGB} from './actor-lighting-probe.mjs';
/** Identical synthetic surface geometry/lighting. CPU raster, not a game render.
 * Reflection is an authored analytic sky/tree silhouette sample, never claimed SSR.
 */
const clamp=x=>Math.max(0,Math.min(1,x));
const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
const smooth=t=>t*t*(3-2*t);
function field(x,z){const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j),a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
const noise=(x,z)=>.55*field(x*7,z*7)+.3*field(x*21,z*21)+.15*field(x*55,z*55);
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
  const u=(i+.5)/w,v=(j+.5)/h,depth=1.5/(.10+.95*v);
  const x=(u-.5)*depth*1.45,z=depth,grain=noise(x,z);
  let kind='soil',base=[.22,.135,.075],rough=.84;
  const roadHalf=1.5+.17*(field(z*.55,6)-.5);
  if(Math.abs(x)>roadHalf+.28*(field(x*4,z*4)-.5)){kind='grass';base=[.072,.125,.038];rough=.92;}
  else if(field(x*5,z*5)>.75){kind='stone';base=[.21,.225,.20];rough=.77;}
  const depression=Math.max(0,.075*(1-((x-.12)/.95)**2-((z-5.7)/4.1)**2)+.008*(field(x*9,z*9)-.5)),slope=1.2;
  const normal=norm([.16*(field(x*12,z*12)-.5),1,.16*(field(x*12+33,z*12)-.5)]),view=norm([-x,1.5,z]);
  const m=wetMaterial({kind,albedo:base.map(c=>c*(.75+.45*grain)),roughness:rough,wetness:enhanced?.91:0});
  const lambert=Math.max(0,dot(normal,sun)),diffuse=m.albedo.map(c=>c*(.50+.67*lambert));
  const hvec=norm(view.map((a,k)=>a+sun[k])),nh=Math.max(0,dot(normal,hvec));
  const gloss=m.coat*.15*nh**(8+70*(1-m.roughness));
  let rgb=diffuse.map((c,k)=>c+gloss*[1,.85,.65][k]);
  const coverage=enhanced?puddleCoverage({wetness:1,depressionM:depression,slopeDeg:slope,drainage:0,material:kind,receiverValid:true}):0;
  const n=rainRipple(x,z,12,.6,z,'high');
  const sky=skySample(n,view);
  // In a puddle, darkened substrate + physically-inspired Fresnel environment.
  const water=reflectedWater({body:rgb.map(c=>c*.32),sky,normal:n,view,coverage:1}).rgb;
  rgb=rgb.map((c,k)=>c*(1-coverage)+water[k]*coverage);
  out.set([...displayRGB(rgb),255],(j*w+i)*4);
 }
 return out;
}
