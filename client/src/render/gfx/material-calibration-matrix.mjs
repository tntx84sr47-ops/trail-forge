/** Offline calibration matrix. Identical scene-linear input per pair, not engine rendering. */
import {sampleLighting} from './cinematic-lighting.mjs';
import {shadeActorProbe} from './actor-lighting-probe.mjs';
import {mapDisplay,encodeSDR,displayMetrics} from './display-tone-reference.mjs';
const kind={"skin-light":"skin","skin-dark":"skin","wet-stone":"ground","leaf":"ground","wood":"ground","water-proxy":"ground"};
const normalize=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
export function validateRig(rig,spec){
 const errors=[],test=(x,m)=>{if(!x)errors.push(m);};
 test(rig.schema===1,'schema');test(rig.patches.length===12,'12 patches');test(rig.conditions.length===8,'8 conditions');
 for(const k of ['patches','conditions'])test(new Set(rig[k].map(x=>x.id)).size===rig[k].length,'unique '+k);
 for(const p of rig.patches)test(p.linear.length===3&&p.linear.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&p.roughness>=0&&p.roughness<=1&&p.metalness>=0&&p.metalness<=1,'patch '+p.id);
 for(const c of rig.conditions)test(Number.isFinite(c.hour)&&c.hour>=0&&c.hour<24&&Object.hasOwn(spec.weather,c.weather)&&Object.hasOwn(spec.zones,c.zone),'condition '+c.id);
 test(JSON.stringify(rig.operators)===JSON.stringify(['baseline','linear','reinhard','filmic','aces']),'operator order');
 return errors;
}
export function buildMatrix(rig,spec){
 const rows=[];
 for(const condition of rig.conditions){
  const s=sampleLighting(spec,condition),isSun=s.sun>=s.moon,light=isSun?s.sunDirection:s.moonDirection,lightColor=isSun?s.sunColor:s.moonColor;
  const patches=[];
  for(const p of rig.patches){
   const samples=[];
   for(let j=0;j<9;j++)for(let i=0;i<9;i++){
    const x=(i-4)/4,y=(j-4)/4;if(x*x+y*y>=1)continue;
    const normal=normalize([x,y,Math.sqrt(1-x*x-y*y)]);
    // Simple common probe uses existing response classes; native roughness and metallic values are separately in manifest.
    const scene=shadeActorProbe({kind:kind[p.id]??p.id,albedo:p.linear,normal,view:[0,0,1],light,lightColor,sky:s.skyColor,ground:s.groundColor,direct:isSun?s.sun:s.moon,ambient:s.sky,enhanced:true});
    samples.push({scene,reference:encodeSDR(mapDisplay(scene,s.exposureEV,'reference')),candidate:encodeSDR(mapDisplay(scene,s.exposureEV,'candidate'))});
   }
   patches.push({id:p.id,samples});
  }
  const all=patches.flatMap(p=>p.samples);
  rows.push({condition:condition.id,ev:s.exposureEV,patches,metrics:{reference:displayMetrics(all.map(x=>x.reference)),candidate:displayMetrics(all.map(x=>x.candidate))}});
 }
 return rows;
}
export function matrixSVG(rows){
 const width=1000,height=75+rows.length*92+30,parts=['<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><rect width="100%" height="100%" fill="#22292d"/><g fill="#e6e9e6" font-family="sans-serif"><text x="15" y="25" font-size="20" font-weight="bold">M3.7 | Material calibration matrix</text><text x="15" y="45" font-size="12">Identical analytic lighting/material input; upper row reference, lower row candidate. Not native captures.</text></g>'];
 for(let j=0;j<rows[0].patches.length;j++)parts.push('<text x="'+(122+j*72)+'" y="65" fill="#c5d0ce" font-family="sans-serif" font-size="10" text-anchor="middle">'+rows[0].patches[j].id+'</text>');
 for(let i=0;i<rows.length;i++){
  const row=rows[i],y=75+i*92;
  parts.push('<g fill="#dce6e3" font-family="sans-serif"><text x="15" y="'+(y+20)+'" font-size="13">'+row.condition+'</text><text x="15" y="'+(y+39)+'" font-size="10">EV '+row.ev.toFixed(2)+'</text><text x="15" y="'+(y+55)+'" font-size="10">ref / new</text></g>');
  for(let j=0;j<row.patches.length;j++){
   const p=row.patches[j],x=88+j*72;
   for(const [k,mode] of ['reference','candidate'].entries()){
    let n=0;
    for(let v=0;v<9;v++)for(let u=0;u<9;u++){
     if(((u-4)/4)**2+((v-4)/4)**2>=1)continue;
     parts.push('<rect x="'+(x+u*5)+'" y="'+(y+k*43+v*4)+'" width="5.1" height="4.1" fill="rgb('+p.samples[n++][mode].join(',')+')"/>');
    }
   }
  }
 }
 parts.push('<text x="15" y="'+(height-12)+'" font-family="sans-serif" font-size="11" fill="#b7c6c3">Solid material proxies; no textures, camera render, calibrated display or device performance evidence.</text></svg>');
 return parts.join('');
}
