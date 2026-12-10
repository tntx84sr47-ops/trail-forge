import assert from 'node:assert/strict';
import {EnvironmentAdaptation,adaptationRates} from './environment-adaptation.mjs';
import {doorwayWeight,blendInteriorTarget,mixedActorProbe} from './interior-light-study.mjs';
import {encodeSDR,mapDisplay} from './display-tone-reference.mjs';
let checks=0;
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const near=(a,b,e=1e-10)=>Math.abs(a-b)<=e;
const out={exposureGain:2**(-.3),sky:.81,extinction:.001,skyColor:[.52,.67,.9],horizonColor:[.61,.69,.74]};
const inside={exposureGain:2**.4,sky:.24,extinction:.0003,skyColor:[.29,.19,.12],horizonColor:[.32,.21,.14]};
let prev=0;
for(let i=0;i<=2000;i++){
 const d=-2+i*.002,w=doorwayWeight(d,1),t=blendInteriorTarget(out,inside,w);
 ok(w>=prev&&w<=1,'weight monotone');prev=w;
 ok(near(Math.log2(t.exposureGain),-.3+.7*w),'log exposure');
 ok(near(Math.log2(t.sky),Math.log2(.81)+(Math.log2(.24)-Math.log2(.81))*w),'log ambient');
 ok(t.extinction>=.0003-1e-12&&t.extinction<=.001,'fog bounds');
 ok(t.skyColor.every((x,j)=>x>=Math.min(out.skyColor[j],inside.skyColor[j])-1e-12&&x<=Math.max(out.skyColor[j],inside.skyColor[j])+1e-12),'color bounds');
}
ok(doorwayWeight(0,1)===.5,'door center');ok(doorwayWeight(-1,1)===0&&doorwayWeight(1,1)===1,'door ends');
const timeline=[];
for(const hz of [30,60,120]){
 const ctrl=new EnvironmentAdaptation();let last=ctrl.step(out,0),maxUp=0,maxDown=0;
 for(let i=1;i<=hz*8;i++){
  const t=i/hz,d=t<=4?-2+t:2-(t-4),target=blendInteriorTarget(out,inside,doorwayWeight(d,1));
  const next=ctrl.step(target,1/hz),delta=next.exposureEV-last.exposureEV;
  ok(delta<=adaptationRates.exposureUp/hz+1e-12&&delta>=-adaptationRates.exposureDown/hz-1e-12,'rate cap');
  ok(next.sky>=.24-1e-12&&next.sky<=.81+1e-12,'ambient range');
  maxUp=Math.max(maxUp,delta);maxDown=Math.max(maxDown,-delta);last=next;
  if(hz===60&&i%60===0)timeline.push({seconds:t,ev:next.exposureEV,targetEV:Math.log2(target.exposureGain),ambient:next.sky});
 }
 ok(near(last.exposureEV,-.3),'return exposure');ok(near(last.sky,.81),'return ambient');
}
const colors={skin:[.48,.25,.15],linen:[.72,.68,.53],leather:[.16,.075,.035],iron:[.52,.55,.58]};
const window={id:'window',direction:[-.8,.4,.5],color:[.52,.67,.9],gain:.8,visibility:1};
const hearth={id:'hearth',direction:[.8,.1,.5],color:[1,.53,.25],gain:1.1,visibility:1};
const swatches=[];
for(const [kind,albedo] of Object.entries(colors)){
 for(let i=0;i<=180;i++){
  const angle=(i-90)*Math.PI/180,material={kind,albedo,normal:[Math.sin(angle),0,Math.cos(angle)],view:[0,0,1],sky:[.29,.19,.12],ground:[.2,.12,.08],ambient:.24,occlusion:1,thickness:0};
  const dark=mixedActorProbe(material,[]),a=mixedActorProbe(material,[window]),b=mixedActorProbe(material,[hearth]),both=mixedActorProbe(material,[window,hearth]),hidden=mixedActorProbe(material,[window,{...hearth,visibility:0}]);
  ok(both.total.every((x,j)=>near(x,a.total[j]+b.total[j]-dark.total[j])),'indirect once');
  ok(hidden.total.every((x,j)=>near(x,a.total[j])),'occluded fire');
  ok(both.total.every(x=>Number.isFinite(x)&&x>=0),'finite color');
  ok(both.indirect.every((x,j)=>near(x,dark.indirect[j])),'stable indirect');
  if([30,90,150].includes(i))swatches.push({kind,angle:i-90,window:encodeSDR(mapDisplay(a.total,0)),mixed:encodeSDR(mapDisplay(both.total,0))});
 }
}
for(const fn of [()=>doorwayWeight(0,0),()=>blendInteriorTarget(out,inside,1.1),()=>blendInteriorTarget({...out,sky:0},inside,.5),()=>mixedActorProbe({},[])]){
 let failed=false;try{fn();}catch{failed=true;}ok(failed,'invalid rejected');
}
console.log(JSON.stringify({suite:'M37 interior light study',checks,timeline,swatches,visualAccepted:false,deviceAccepted:false}));
