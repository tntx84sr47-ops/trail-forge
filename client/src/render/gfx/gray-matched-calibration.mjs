/** Offline matched-gray exposure study. Does not change lighting or engine settings. */
import {mapDisplay,encodeSDR,luma,displayMetrics} from './display-tone-reference.mjs';
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const quantile=(a,q)=>{const s=[...a].sort((a,b)=>a-b);const i=(s.length-1)*q,j=Math.floor(i);return s[j]+(s[Math.min(j+1,s.length-1)]-s[j])*(i-j);};
const gray=(samples,ev,mode)=>mean(samples.map(s=>luma(mapDisplay(s.scene,ev,mode))));
export function matchGrayExposure(samples,referenceEV){
 if(!Array.isArray(samples)||!samples.length)throw Error('Missing gray patch');
 const target=gray(samples,referenceEV,'reference');
 let lo=-.65,hi=.65;
 const min=gray(samples,lo,'candidate'),max=gray(samples,hi,'candidate');
 let status='MATCHED',ev;
 if(target<min){status='LOWER_BOUND';ev=lo;}
 else if(target>max){status='UPPER_BOUND';ev=hi;}
 else if(max===min){status='NO_SIGNAL';ev=referenceEV;}
 else {for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(gray(samples,mid,'candidate')<target)lo=mid;else hi=mid;}ev=(lo+hi)/2;}
 const actual=gray(samples,ev,'candidate');
 return {status,referenceEV,candidateEV:ev,deltaEV:ev-referenceEV,target,actual,residual:actual-target};
}
function describe(samples,ev,mode){
 const rgb=samples.map(s=>encodeSDR(mapDisplay(s.scene,ev,mode))),ys=rgb.map(luma);
 return {...displayMetrics(rgb),p10:quantile(ys,.1),median:quantile(ys,.5),p90:quantile(ys,.9),span:quantile(ys,.9)-quantile(ys,.1)};
}
export function analyzeGrayMatchedMatrix(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('Missing matrix');
 return rows.map(row=>{
  const patch=row.patches.find(p=>p.id==='gray18');if(!patch)throw Error('Missing gray18');
  const match=matchGrayExposure(patch.samples,row.ev);
  const patches=row.patches.map(p=>({id:p.id,reference:describe(p.samples,row.ev,'reference'),unmatched:describe(p.samples,row.ev,'candidate'),matched:describe(p.samples,match.candidateEV,'candidate')}));
  const totals={};for(const mode of ['reference','unmatched','matched']){
   const sum=k=>patches.reduce((s,p)=>s+p[mode][k]*p[mode].samples,0);
   const count=patches.reduce((s,p)=>s+p[mode].samples,0);
   totals[mode]={samples:count,nearBlack:Math.round(sum('nearBlackFraction')),clipped:Math.round(sum('channelClipFraction')),nearWhite:Math.round(sum('nearWhiteFraction'))};
  }
  return {condition:row.condition,match,patches,totals,visualAccepted:false,deviceAccepted:false};
 });
}
