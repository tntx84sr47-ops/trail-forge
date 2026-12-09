import {createFixedPoseDriver} from './horse-fixed-pose-driver.mjs';
function auditDriver(create){
 const assert=(c,m)=>{if(!c)throw Error(m);};let count=0,invalid=0;
 const run=(hz,times)=>{let steps=[],renders=0;const d=create({hz,step:t=>{steps.push(t);return t;},render:(t,last)=>{assert(last<=t,'future tick');renders++;return t;}});for(const t of times){const q=d.sample(t);assert(q.tick/hz<=t&&q.age>=0&&q.age<1/hz+1e-12&&q.result===t,'clock');count++;}return {steps,renders};};
 for(const hz of [30,60,120,240]){const t=Array.from({length:hz*2+1},(_,i)=>i/hz);const x=run(hz,t),y=run(hz,t.flatMap((v,i)=>i===0?[v]:[v-1e-10,v,v]));assert(JSON.stringify(x.steps)===JSON.stringify(y.steps),'partition');assert(y.renders===hz*2,'edge render');}
 const d=create({step:t=>t,render:t=>t,maxCatchup:4});for(const t of [-1,NaN,Infinity,1e20,1]){try{d.sample(t);throw Error('accepted');}catch(e){assert(e.message!=='accepted','invalid accepted');invalid++;}}assert(d.sample(1/120).tick===1,'invalid changed state');
 const f=create({step:t=>{if(t>0)throw Error('step fault');return t;},render:t=>t});try{f.sample(1/120);}catch(e){assert(e.message==='step fault','fault');}try{f.sample(0);throw Error('accepted');}catch(e){assert(e.message==='driver invalidated','not poisoned');invalid++;}
 return {count,invalid};
}
console.log(JSON.stringify(auditDriver(createFixedPoseDriver)));
