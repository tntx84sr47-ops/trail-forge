import assert from 'node:assert/strict';
import {fireProfiles,fireGain,fireReceiverGain,modulateAdmittedFire} from './fire-light-study.mjs';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const summary=[];
for(const [kind,p] of Object.entries(fireProfiles)){
 let min=1,max=0,step=0,prior=null;
 for(let i=0;i<=3600;i++){
  const t=i/60,g=fireGain(kind,'fixture-A',t);
  ok(g>=1-p.amplitude-1e-12&&g<=1+1e-12,'bounded');
  ok(g===fireGain(kind,'fixture-A',t),'deterministic');
  ok(fireGain(kind,'fixture-A',t,true)===1,'stable');
  if(prior!==null){const jump=Math.abs(g-prior);step=Math.max(step,jump);ok(jump<=p.amplitude*.5*2*Math.PI*p.frequency*(.55+.30*1.73+.15*2.41)/60+1e-12,'derivative bound');}
  min=Math.min(min,g);max=Math.max(max,g);prior=g;
 }
 for(let i=0;i<=1800;i++)ok(fireGain(kind,'fixture-A',i/30)===fireGain(kind,'fixture-A',(2*i)/60),'shared clock 30/60');
 ok(fireGain(kind,'fixture-A',1)!==fireGain(kind,'fixture-B',1),'independent phase');
 summary.push({kind,min,max,maxStep60:step});
}
let prev=1;
for(let i=0;i<=1000;i++){
 const distance=i/100,range=9,g=fireReceiverGain({distance,range,visibility:1,normalDot:1});
 ok(g>=0&&g<=prev+1e-12,'monotone range');prev=g;
 ok(fireReceiverGain({distance,range,visibility:0,normalDot:1})===0,'occluded');
 ok(fireReceiverGain({distance,range,visibility:1,normalDot:-1})===0,'backface');
}
const base=Object.freeze([Object.freeze({slot:0,id:'a',intensity:2,shadow:true}),Object.freeze({slot:1,id:null,intensity:0,shadow:false}),Object.freeze({slot:2,id:'b',intensity:1,shadow:false})]);
const kinds={a:'hearth',b:'other'},out=modulateAdmittedFire(base,kinds,1);
ok(out.length===base.length,'slot count');ok(out[0].intensity<=2&&out[0].intensity>=1.82,'budget');ok(out[0].shadow===true&&out[0].id==='a','ownership');ok(out[1].intensity===0&&out[2].intensity===1,'non-fire');ok(base[0].intensity===2,'immutable');ok(JSON.stringify(modulateAdmittedFire(base,kinds,1,{stable:true}))===JSON.stringify(base),'stable commands');ok(modulateAdmittedFire([],kinds,1).length===0,'no slots');
for(const f of [()=>fireGain('invalid','x',0),()=>fireGain('hearth','',0),()=>fireGain('hearth','x',NaN),()=>fireReceiverGain({distance:0,range:0,visibility:1,normalDot:1}),()=>fireReceiverGain({distance:1,range:9,visibility:2,normalDot:1}),()=>modulateAdmittedFire([{intensity:-1}],{},0)]){let rejected=false;try{f();}catch{rejected=true;}ok(rejected,'invalid rejected');}
const rangeProfile=[0,1,2,4,6,8,9].map(distance=>({distance,gain:fireReceiverGain({distance,range:9,visibility:1,normalDot:1})}));
console.log(JSON.stringify({suite:'M37 fire light study',checks,summary,rangeProfile,visualAccepted:false,deviceAccepted:false}));
