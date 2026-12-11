import { HERO_NARRATIVE_CLIPS, sampleNarrativePose } from './hero-narrative-performance.mjs';
import { sampleMovingPose, sampleMovingTrack, movingTangent, interruptedPose } from './hero-narrative-continuity.mjs';
function audit(clips,oldPose,newPose,track,tangent,interrupt){
 const I=[0,0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i]))),angle=(a,b)=>4*Math.asin(Math.min(1,dist(a,b)/2))*180/Math.PI;
 let checks=0;const ck=(v,msg)=>{checks++;if(!v)throw Error(msg);};const metrics={};
 for(const [name,clip] of Object.entries(clips)){
  let moving=0,interior=0,peakOld=0,peakNew=0,oldSlow=0,newSlow=0,oldSq=0,newSq=0,quatSamples=0,maxCancelRate=0,fadeSchedules=0,maxKnotDerivativeError=0,maxKnotAccelerationJump=0;
  for(const [bone,keys] of Object.entries(clip.tracks)){
   for(let i=0;i<keys.length;i++){
    const k=keys[i],t=k[0];const v=track(keys,t);
    ck(v.every((x,j)=>Math.abs(x-k[j+1])<1e-9),"exact knot");
    ck(dist(oldPose(name,t)[bone],newPose(name,t)[bone])<1e-12,"exact pose");
    if(i>0&&i<keys.length-1)for(let j=1;j<=3;j++){
     interior++;const slope=tangent(keys,i,j);if(Math.abs(slope)>1e-9)moving++;
     const h=1e-5,l=track(keys,t-h)[j-1],rr=track(keys,t+h)[j-1],c=v[j-1],dl=(c-l)/h,dr=(rr-c)/h;
     const err=Math.max(Math.abs(dl-slope),Math.abs(dr-slope));maxKnotDerivativeError=Math.max(maxKnotDerivativeError,err);ck(err<1e-5,"matched derivative");
     const hl=1e-4,ll=track(keys,t-2*hl)[j-1],l1=track(keys,t-hl)[j-1],r1=track(keys,t+hl)[j-1],r2=track(keys,t+2*hl)[j-1];
     const jump=Math.abs((c-2*l1+ll- (r2-2*r1+c))/(hl*hl));maxKnotAccelerationJump=Math.max(maxKnotAccelerationJump,jump);ck(jump<3,"second derivative continuity sampled");
    }
    if(i===0)continue;
    const p=keys[i-1];
    for(let z=0;z<=64;z++){const t=p[0]+(k[0]-p[0])*z/64;const x=track(keys,t);for(let j=1;j<=3;j++)ck(x[j-1]>=Math.min(p[j],k[j])-1e-9&&x[j-1]<=Math.max(p[j],k[j])+1e-9,"no overshoot");}
   }
  }
  const n=Math.ceil(clip.duration*240),dt=clip.duration/n;let op=oldPose(name,0),np=newPose(name,0);
  for(let i=1;i<=n;i++){const t=i*dt,o=oldPose(name,t),p=newPose(name,t);for(const bone of Object.keys(p)){
    const v=p[bone];quatSamples++;ck(v.every(Number.isFinite)&&Math.abs(Math.hypot(...v)-1)<1e-12,"quaternion");
    const av=angle(o[bone],op[bone])/dt,bv=angle(v,np[bone])/dt;peakOld=Math.max(peakOld,av);peakNew=Math.max(peakNew,bv);oldSq+=av*av;newSq+=bv*bv;if(av<1)oldSlow++;if(bv<1)newSlow++;
   }op=o;np=p;}
  ck(peakNew<=160,"peak");
  for(let i=0;i<=24;i++)for(const fade of [.5,.75,1]){
   const cancel=clip.duration*i/24;fadeSchedules++;
   const h=1e-4;
   for(const bone of Object.keys(clip.tracks)){
    const p=interrupt(name,cancel,cancel,fade)[bone];ck(dist(p,newPose(name,cancel)[bone])<1e-12,"start equality");
    const q=interrupt(name,cancel+h,cancel,fade)[bone];ck(dist(q,newPose(name,cancel+h)[bone])<1e-9,"first derivative preserved");
    ck(dist(interrupt(name,cancel+fade+1e-6,cancel,fade)[bone],I)<1e-12,"cancel neutral");
    let prev=p;for(let j=1;j<=Math.ceil(fade*240);j++){const n=Math.ceil(fade*240),x=interrupt(name,cancel+j*fade/n,cancel,fade)[bone];ck(x.every(Number.isFinite)&&Math.abs(Math.hypot(...x)-1)<1e-12,"fade unit");maxCancelRate=Math.max(maxCancelRate,angle(x,prev)/(fade/n));prev=x;}
   }
  }
  metrics[name]={moving,interior,quatSamples,peakOld,peakNew,oldSlow,newSlow,rmsOld:Math.sqrt(oldSq/quatSamples),rmsNew:Math.sqrt(newSq/quatSamples),maxKnotDerivativeError,maxKnotAccelerationJump,fadeSchedules,maxCancelRate};
 }
 let rejects=0;for(const [cancel,fade] of [[NaN,.5],[-1,.5],[1,.1],[1,3],[1,Infinity]]){try{interrupt("dawn",1,cancel,fade)}catch(e){if(e instanceof RangeError)rejects++;}}ck(rejects===5,"invalid fade");
 return {checks,metrics};
}
console.log(JSON.stringify(audit(HERO_NARRATIVE_CLIPS,sampleNarrativePose,sampleMovingPose,sampleMovingTrack,movingTangent,interruptedPose),null,2));
