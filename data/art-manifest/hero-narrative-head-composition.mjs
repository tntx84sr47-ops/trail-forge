// Pure review math for the existing web local head-rotation warp limit.
// Does not replace pose authority, alter baseline, or guarantee skin/neck clearance.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function normalize(q){
 if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))throw TypeError("invalid xyzw quaternion");
 const n=Math.hypot(...q);if(n<1e-10)throw RangeError("zero quaternion");return q.map(x=>x/n);
}
function mul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];}
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
const canonical=q=>q[3]<0?q.map(x=>-x):q;
export function localAngle(q){
 const p=canonical(normalize(q));return 2*Math.atan2(Math.hypot(...p.slice(0,3)),p[3]);
}
function pow(q,w){
 q=canonical(q);const a=Math.atan2(Math.hypot(...q.slice(0,3)),q[3]);
 if(a<1e-12||w===0)return [0,0,0,1];const f=Math.sin(w*a)/Math.sin(a);return normalize([q[0]*f,q[1]*f,q[2]*f,Math.cos(w*a)]);
}
// Solve the exact first boundary of the feasible shortest-arc local rotation interval.
// For angle cap C<pi and a shortest delta, baseline dot product along arc is A*cos(x)+B*sin(x).
// The feasible component containing x=0 cannot reenter within a shortest arc of length <=pi/2.
export function compareHeadComposition(baseline,sourceDelta,basis,cap=.30){
 if(!Number.isFinite(cap)||cap<=0||cap>=Math.PI/2)throw RangeError("invalid review cap");
 const b=canonical(normalize(baseline)),c=normalize(basis),d=canonical(normalize(mul(mul(c,normalize(sourceDelta)),inv(c)))),raw=normalize(mul(b,d));
 const baseAngle=localAngle(b),rawAngle=localAngle(raw),deltaAngle=localAngle(d);
 if(baseAngle>cap+1e-12)return {status:"baseline-outside",rotation:b,raw,baseAngle,rawAngle,appliedAngle:baseAngle,weight:0};
 if(deltaAngle<1e-12)return {status:"unchanged",rotation:b,raw,baseAngle,rawAngle,appliedAngle:baseAngle,weight:1};
 // Smoothly ease only near the feasible endpoint. If raw lies within the cap, seek further
 // along the same axis to measure available room; no overshoot of requested delta.
 const axis=d.slice(0,3).map(v=>v/Math.sin(deltaAngle/2)),A=b[3],B=-(b[0]*axis[0]+b[1]*axis[1]+b[2]*axis[2]),R=Math.hypot(A,B),phi=Math.atan2(B,A),k=Math.cos(cap/2);
 const root=phi+Math.acos(clamp(k/R,-1,1));
 const available=clamp(2*root,0,Math.PI),width=Math.min(.08,available*.25);
 let applied=deltaAngle;
 if(width===0)applied=0;
 else if(deltaAngle>available-width){
  const u=clamp((deltaAngle-(available-width))/(2*width),0,1);
  // C2 saturation: slope 1 at the beginning and 0 at the end.
  applied=available-width+2*width*(u-u*u*u+.5*u*u*u*u);
 }
 applied=Math.min(deltaAngle,Math.max(0,applied));
 const weight=applied/deltaAngle,rotation=normalize(mul(b,pow(d,weight))),appliedAngle=localAngle(rotation);
 if(appliedAngle>cap+1e-9)throw Error("composition cap exceeded");
 return {status:weight<1-1e-10?"limited":"unchanged",rotation,raw,baseAngle,rawAngle,appliedAngle,weight};
}
