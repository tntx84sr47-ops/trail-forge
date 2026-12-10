/** M3.7 offline shadow-toe experiment. No renderer/auto-exposure integration.
 * Uniform luminance gain preserves the candidate's chromatic direction.
 * Smoothly returns to the existing candidate at the 18% gray anchor. */
import {mapDisplay,luma,referenceCurve,encodeSDR,displayMetrics} from './display-tone-reference.mjs';
const anchor=referenceCurve(.18);
export function shadowToeGain(y,floor=.5){
 if(!Number.isFinite(y)||y<0||y>1.0000001||!Number.isFinite(floor)||floor<0||floor>1)throw Error('Invalid toe input');
 const u=Math.min(1,y/anchor);
 return floor+(1-floor)*u*u*(3-2*u);
}
export function mapShadowToe(rgb,ev=0,floor=.5){
 const p=mapDisplay(rgb,ev,'candidate'),gain=shadowToeGain(luma(p),floor);
 return p.map(x=>x*gain);
}
export function compareShadowToe(rows,floor=.5){
 const avg=(samples,ev,fn)=>samples.reduce((a,x)=>a+luma(fn(x.scene,ev)),0)/samples.length;
 return rows.map(row=>{
  const gray=row.patches.find(p=>p.id==='gray18')?.samples;
  if(!gray?.length)throw Error('Missing gray reference');
  const target=avg(gray,row.ev,(x,e)=>mapDisplay(x,e,'reference'));
  const toe=(x,e)=>mapShadowToe(x,e,floor);
  let lo=-.65,hi=.65,ev,status='MATCHED';
  const min=avg(gray,lo,toe),max=avg(gray,hi,toe);
  if(min===max){status='NO_SIGNAL';ev=row.ev;}
  else if(target<min){status='LOWER_BOUND';ev=lo;}
  else if(target>max){status='UPPER_BOUND';ev=hi;}
  else{for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(avg(gray,mid,toe)<target)lo=mid;else hi=mid;}ev=(lo+hi)/2;}
  const samples=row.patches.flatMap(p=>p.samples);
  const metrics=fn=>displayMetrics(samples.map(x=>encodeSDR(fn(x.scene))));
  return {condition:row.condition,status,ev,referenceEV:row.ev,residual:avg(gray,ev,toe)-target,reference:metrics(x=>mapDisplay(x,row.ev,'reference')),toe:metrics(x=>toe(x,ev)),patches:row.patches.map(p=>({id:p.id,referenceMedianRGB:medianRGB(p.samples.map(x=>encodeSDR(mapDisplay(x.scene,row.ev,'reference')))),toeMedianRGB:medianRGB(p.samples.map(x=>encodeSDR(toe(x.scene,ev))))})),visualAccepted:false,deviceAccepted:false};
 });
}
function medianRGB(pixels){return [0,1,2].map(i=>{const v=pixels.map(p=>p[i]).sort((a,b)=>a-b);return v[Math.floor((v.length-1)/2)];});}
