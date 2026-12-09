/** Shoulder cap corrective bone: anchor only proximal sleeve in torso space.
 * Preserve original elbow influence and joint transforms. */
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function shoulderAnchorWeight(y){const t=clamp((y+.09)/.13);return t*t*(3-2*t);}
export function shoulderAnchorQuaternion(q,maxAngle=1.2){
 if(q.length!==4||!q.every(Number.isFinite))return [0,0,0,1];
 const l=Math.hypot(...q);if(l<1e-8)return [0,0,0,1];
 const s=q[3]<0?-1:1,[x,y,z,w]=q.map(v=>v*s/l),a=2*Math.acos(clamp(w,-1,1)),v=Math.hypot(x,y,z);
 if(v<1e-8)return [0,0,0,1];
 const h=Math.min(a,maxAngle)*.5,k=-Math.sin(h)/v;
 return [x*k,y*k,z*k,Math.cos(h)];
}
export function shoulderWeights(y,elbow,enabled){const a=enabled?shoulderAnchorWeight(y)*(1-elbow):0;return [1-elbow-a,elbow,a];}
