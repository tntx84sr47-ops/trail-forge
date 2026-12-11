// Optional revision of authored narrative tracks; exact same knots, no contact or gameplay authority.
import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
export function movingTangent(keys,i,j){
 if(i===0||i===keys.length-1)return 0;
 const a=(keys[i][j]-keys[i-1][j])/(keys[i][0]-keys[i-1][0]),b=(keys[i+1][j]-keys[i][j])/(keys[i+1][0]-keys[i][0]);
 return a*b>0?Math.sign(a)*.9*Math.min(Math.abs(a),Math.abs(b)):0;
}
export function sampleMovingTrack(keys,t){
 if(t<=keys[0][0])return keys[0].slice(1);
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
 const a=keys[i-1],b=keys[i],h=b[0]-a[0],u=(t-a[0])/h;
 return [1,2,3].map(j=>{
 const d0=movingTangent(keys,i-1,j)*h/5,d1=movingTangent(keys,i,j)*h/5;
 const p=[a[j],a[j]+d0,a[j]+2*d0,b[j]-2*d1,b[j]-d1,b[j]];
 for(let k=5;k>0;k--)for(let l=0;l<k;l++)p[l]+=u*(p[l+1]-p[l]);
 return p[0];
 });
 }
 return keys.at(-1).slice(1);
}
function eulerQuat(degrees){
 const [x,y,z]=degrees.map(v=>v*Math.PI/360),sx=Math.sin(x),cx=Math.cos(x),sy=Math.sin(y),cy=Math.cos(y),sz=Math.sin(z),cz=Math.cos(z);
 return [cy*sx*cz+sy*cx*sz,sy*cx*cz-cy*sx*sz,cy*cx*sz-sy*sx*cz,cy*cx*cz+sy*sx*sz];
}
export function sampleMovingPose(name,seconds,weight=1){
 if(!Object.hasOwn(HERO_NARRATIVE_CLIPS,name))throw RangeError("unknown narrative clip");
 const clip=HERO_NARRATIVE_CLIPS[name],t=Math.max(0,Math.min(clip.duration,Number.isFinite(seconds)?seconds:0)),w=Math.max(0,Math.min(1,Number.isFinite(weight)?weight:0));
 return Object.fromEntries(Object.entries(clip.tracks).map(([bone,keys])=>[bone,eulerQuat(sampleMovingTrack(keys,t).map(v=>v*w))]));
}
// Review defaults based on sampled angular velocity, not a guarantee for arbitrary future clips.
export const REVIEW_FADE_SECONDS=Object.freeze({dawn:.75,resolve:1,relief:.5});
export function interruptedPose(name,seconds,cancelAt,fadeSeconds=REVIEW_FADE_SECONDS[name]){
 if(!Object.hasOwn(HERO_NARRATIVE_CLIPS,name))throw RangeError("unknown narrative clip");
 // Time is seconds since beat began. Continue the same trajectory during fade.
 // Runtime owner must latch first cancelAt; do not retrigger/rewind.
 if(!Number.isFinite(cancelAt)||cancelAt<0||!Number.isFinite(fadeSeconds)||fadeSeconds<.25||fadeSeconds>2)throw RangeError("invalid interruption");
 const t=Number.isFinite(seconds)?Math.max(0,seconds):0,u=Math.max(0,Math.min(1,(t-cancelAt)/fadeSeconds)),fade=1-u*u*u*(10+u*(-15+6*u));
 return sampleMovingPose(name,t,fade);
}
