import { HERO_NARRATIVE_CLIPS, sampleNarrativePose } from './hero-narrative-performance.mjs';
function audit(clips,sample){
 const allowed=new Set(["neck","shoulder.L","shoulder.R","elbow.L","elbow.R","wrist.L","wrist.R"]);
 const I=[0,0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])));
 const ang=(a,b)=>4*Math.asin(Math.min(1,dist(a,b)/2))*180/Math.PI;
 let checks=0,samples=0;const metrics={};
 const check=(v,msg)=>{checks++;if(!v)throw Error(msg);};
 for(const [name,clip] of Object.entries(clips)){
  let peak=0,norm=0,maxKnotSpeed=0,maxKnotAccel=0,keysTotal=0;
  for(const [bone,keys] of Object.entries(clip.tracks)){
   check(allowed.has(bone),bone+" authority");
   check(keys[0][0]===0 && keys.at(-1)[0]===clip.duration,"time endpoints");
   check(keys.every((k,i)=>k.length===4&&k.every(Number.isFinite)&&(!i||k[0]>keys[i-1][0])),"key ordering");
   for(const k of keys){keysTotal++;check(k.slice(1).every(v=>Math.abs(v)<=65),"angular bounds");
    const t=k[0],h=.0001,q=sample(name,t)[bone],p=sample(name,t-h)[bone],n=sample(name,t+h)[bone];
    const v=ang(p,n)/(2*h),acc=Math.hypot(...p.map((x,i)=>(x-2*q[i]+n[i])/(h*h)));
    maxKnotSpeed=Math.max(maxKnotSpeed,v);maxKnotAccel=Math.max(maxKnotAccel,acc);
    check(v<.01&&acc<.02,"knot smoothness");
   }
  }
  for(const w of [0,.35,1]){
   let prev=null,prevT=0;const n=Math.ceil(clip.duration*240);
   for(let i=0;i<=n;i++){
    const t=i*clip.duration/n,pose=sample(name,t,w);
    check(Object.keys(pose).length===Object.keys(clip.tracks).length,"channel count");
    for(const [bone,q] of Object.entries(pose)){
     samples++;
     check(q.length===4&&q.every(Number.isFinite),"finite quaternion");
     norm=Math.max(norm,Math.abs(Math.hypot(...q)-1));
     check(Math.abs(Math.hypot(...q)-1)<1e-12,"unit quaternion");
     if(i===0||i===n||w===0)check(dist(q,I)<1e-12,"neutral endpoint or zero weight");
     if(prev){const rate=ang(q,prev[bone])/(t-prevT);peak=Math.max(peak,rate);check(rate<160,"sampled velocity bound");}
    }
    prev=pose;prevT=t;
   }
  }
  for(const t of [NaN,Infinity,-Infinity,-100,1000])for(const q of Object.values(sample(name,t)))check(dist(q,I)<1e-12,"time clamping");
  for(const w of [NaN,Infinity,-Infinity,-100])for(const q of Object.values(sample(name,clip.duration/2,w)))check(dist(q,I)<1e-12,"weight clamping");
  metrics[name]={keys:keysTotal,peakDegreesPerSecond:peak,normError:norm,maxKnotSpeed,maxKnotAccel};
 }
 let rejected=false;try{sample("not-a-clip",0)}catch(e){rejected=e instanceof RangeError;}check(rejected,"invalid name");
 return {checks,quaternionSamples:samples,metrics};
}
console.log(JSON.stringify(audit(HERO_NARRATIVE_CLIPS,sampleNarrativePose),null,2));
