import assert from 'node:assert/strict';
import {waterColumn,WATER_IOR} from './water-column-optics.mjs';
export function testWaterOptics(){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'optics assertion '+checks)},close=(a,b,t=1e-10)=>ok(Math.abs(a-b)<t),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const lighting={sun:2,moon:0,sky:.8,sunDirection:[0,1,0],moonDirection:[0,1,0],sunColor:[1,.9,.8],moonColor:[.5,.7,1]};
 const p={depth:1,normal:[0,1,0],view:[0,1,0],bottom:[.2,.3,.1],sky:[.3,.5,.8],lighting};
 const a=waterColumn(p);close(a.fresnel,((WATER_IOR-1)/(WATER_IOR+1))**2);close(a.pathM,1);ok(a.sunGlint[0]>0);ok(a.moonGlint.every(x=>x===0));
 const dry=waterColumn({...p,depth:0});ok(dry.transmission.every(x=>x===1));ok(dry.body.every((x,i)=>x===p.bottom[i]));
 const missing=waterColumn({...p,reflectionConfidence:1});ok(missing.reflectionConfidence===0);ok(missing.environment.every((x,i)=>x===p.sky[i]));
 const local=waterColumn({...p,localReflection:[.1,.2,.3],reflectionConfidence:1});ok(local.environment.every((x,i)=>x===[.1,.2,.3][i]));
 for(let j=0;j<100;j++){const y=(j+1)/100,v=[Math.sqrt(1-y*y),y,0];let previous=[1,1,1];for(let k=0;k<20;k++){
  const s=waterColumn({...p,view:v,depth:k*.25,turbidity:.3});close(Math.hypot(...s.refractionDirection),1);close(Math.hypot(...s.reflectionDirection),1);close(s.refractionDirection[0],-v[0]/WATER_IOR);
  close(dot(s.reflectionDirection,p.normal),y);ok(s.transmission.every((x,i)=>x>=0&&x<=previous[i]+1e-12));previous=s.transmission;
  ok(s.rgb.every(x=>Number.isFinite(x)&&x>=0));ok(s.fresnel>=0&&s.fresnel<=1);ok(s.sunGlint.every(x=>x<=4));
 }}
 let failed=false;try{waterColumn({...p,view:[0,-1,0]})}catch{failed=true}ok(failed);
 return {checks};
}
console.log(JSON.stringify(testWaterOptics()));
