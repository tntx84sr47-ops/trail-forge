import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleLighting,selectFixtures} from './cinematic-lighting.mjs';
import {TemporalFixturePool,snapDirectionalAnchor} from './cinematic-lighting-temporal.mjs';
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
let maxPlaneError=0,rawMoves=0,snappedMoves=0,prevRaw,prevSnap;
for(let i=0;i<1200;i++){
 const p=[i*.002,1.6,Math.sin(i*.007)*.02],n=[.3,.8,.4],s=snapDirectionalAnchor(p,n,72,2048);
 const delta=s.anchor.map((x,j)=>x-p[j]);
 maxPlaneError=Math.max(maxPlaneError,Math.abs(dot(delta,s.right)),Math.abs(dot(delta,s.vertical)));
 check(Math.abs(dot(delta,s.towardLight))<1e-9,'depth preserved');
 check(Math.abs(dot(delta,s.right))<=s.texel/2+1e-9&&Math.abs(dot(delta,s.vertical))<=s.texel/2+1e-9,'half texel');
 const uv=[dot(s.anchor,s.right),dot(s.anchor,s.vertical)],raw=[dot(p,s.right),dot(p,s.vertical)];
 check(uv.every(x=>Math.abs(x/s.texel-Math.round(x/s.texel))<1e-9),'grid alignment');
 if(prevRaw&&raw.some((x,j)=>Math.abs(x-prevRaw[j])>1e-10))rawMoves++;
 if(prevSnap&&uv.some((x,j)=>Math.abs(x-prevSnap[j])>1e-10))snappedMoves++;
 prevRaw=raw;prevSnap=uv;
}
check(snappedMoves<rawMoves*.2,'subtexel camera movement suppression');
const high=sampleLighting(spec,{hour:20,tier:'high'}),ultra=sampleLighting(spec,{hour:20,tier:'ultra'});
const one={...high,quality:{...high.quality,localLights:1,localShadowLights:1}};
const f=[{id:'left',kind:'lantern',position:[-2,1.6,0]},{id:'right',kind:'lantern',position:[2,1.6,0]}];
const pool=new TemporalFixturePool();let rawSwaps=0,stableSwaps=0,rawId=null,stableId=null,lastSlot=null;
for(let i=0;i<600;i++){
 const viewer=[Math.sin(i*.35)*.04,1.6,0];
 const raw=selectFixtures(spec,one,f,viewer)[0]?.id??null;
 const slot=pool.step(spec,one,f,viewer,1/60)[0];
 if(rawId&&rawId!==raw)rawSwaps++;
 if(stableId&&stableId!==slot.id)stableSwaps++;
 rawId=raw;stableId=slot.id;
 check(slot.intensity>=0&&slot.intensity<=1.2,'bounded intensity');
 lastSlot=slot;
}
check(rawSwaps>40&&stableSwaps===0,'suppress boundary churn');
const old=lastSlot.id;let replaced=false,retired=false,framesToReplacement=0;
for(let i=0;i<120;i++){
 const slot=pool.step(spec,one,f,[old==='left'?2:-2,1.6,0],1/60)[0];
 if(slot.id!==old&&!replaced){check(slot.intensity===0,'no bright teleport');replaced=true;framesToReplacement=i+1;}
 if(slot.id===old&&slot.alpha<.99)retired=true;
}
check(replaced&&retired,'fade and replace strong challenger');
const fixtures=Array.from({length:14},(_,i)=>({id:'f'+i,kind:i%2?'lantern':'hearth',position:[(i%7)-3,1.6,Math.floor(i/7)*2]}));
const a=new TemporalFixturePool(),b=new TemporalFixturePool();
for(let i=0;i<900;i++){
 const viewer=[Math.sin(i*.01)*4,1.6,Math.cos(i*.01)*3],q=i<300?ultra:i<600?high:sampleLighting(spec,{tier:'medium'});
 const out=a.step(spec,q,fixtures,viewer,1/60),reverse=b.step(spec,q,[...fixtures].reverse(),viewer,1/60);
 check(out.length===q.quality.localLights,'slot cap');
 check(out.filter(x=>x.shadow).length<=q.quality.localShadowLights,'shadow cap');
 check(new Set(out.filter(x=>x.id!==null).map(x=>x.id)).size===out.filter(x=>x.id!==null).length,'unique fixture ids');
 check(JSON.stringify(out)===JSON.stringify(reverse),'stream order invariant');
}
pool.reset();let slot=pool.step(spec,one,f,[0,1.6,0],.1)[0];
check(slot.intensity===0,'reset starts dark');
for(let i=0;i<8;i++)slot=pool.step(spec,one,f,[0,1.6,0],.1)[0];
check(slot.intensity>0,'fade in');
const removed=pool.step(spec,one,f.filter(x=>x.id!==slot.id),[0,1.6,0],.1)[0];
check(removed.intensity===0,'despawn no ghost');
const invalid=pool.step(spec,one,[...f,...f],[0,1.6,0],.1)[0];check(invalid.id===null,'duplicate ids rejected');
console.log(JSON.stringify({suite:'M3.7 temporal',checks,status:'PASS',rawSwaps,stableSwaps,rawMoves,snappedMoves,maxPlaneError,framesToReplacement,scope:'synthetic motion; not rendered'}));
