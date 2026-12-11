// Analytical full sole normal and rotation composition replay. No Three or device.
export function audit(helper){
const body=helper.slice(helper.indexOf("):number {")+10,helper.lastIndexOf("}"));
const fn=new Function("out","center","x0","x1","z0","z1","r","m","roll","lift","const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};"+body);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>Math.hypot(...a),unit=a=>a.map(x=>x/norm(a));
const rot=(v,a,t)=>{const c=Math.cos(t),s=Math.sin(t),d=dot(v,a),k=cross(a,v);return v.map((x,i)=>x*c+k[i]*s+a[i]*d*(1-c))};
const X=[1,0,0],Z=[0,0,1],Y=[0,1,0];
const matrix=(yaw,w,h,root)=>[Math.cos(yaw)*w*root,0,-Math.sin(yaw)*w*root,0,0,h*root,0,0,Math.sin(yaw)*w*root,0,Math.cos(yaw)*w*root,0,0,0,0,1];
const world=(v,yaw,w,h)=>unit([Math.cos(yaw)*v[0]/w+Math.sin(yaw)*v[2]/w,v[1]/h,-Math.sin(yaw)*v[0]/w+Math.cos(yaw)*v[2]/w]);
const err=(a,b)=>Math.atan2(norm(cross(a,b)),dot(a,b));
let tested=0,exact=0,capped=0,oldMean=0,newMean=0,maxNew=0,worse=0,fade=0,edges=0,invalid=0,compose=0,flat=0;
for(const [w,h,root] of [[1,1,1],[.94,.8835,1],[1.1,1.07,1],[1,1,.78]])for(const yaw of [0,.55,1.57,2.4,3.14])for(const roll of [-.45,-.2,0,.2,.45])for(const gx of [-.45,-.2,0,.2,.45])for(const gz of [-.45,-.2,0,.2,.45]){
 const m=matrix(yaw,w,h,root),r=.1,center=3.2,args=[center,center-gx*r,center+gx*r,center-gz*r,center+gz*r,r,m,roll],out={};
 const t=fn(out,...args,0),axis=[out.x,out.y,out.z],base=rot(Y,Z,roll),target=unit([-gx,1,-gz]);
 const local=unit([dot(target,m.slice(0,3)),dot(target,m.slice(4,7)),dot(target,m.slice(8,11))]);
 const ideal=err(base,local),old=err(world(base,yaw,w,h),target),desired=rot(base,axis,t),fresh=err(world(desired,yaw,w,h),target);
 tested++;oldMean+=old;newMean+=fresh;maxNew=Math.max(maxNew,fresh);if(fresh>old+1e-9)worse++;
 if(t>.436332314)throw Error("angle cap");
 if(ideal<=.436332313+1e-10){exact++;if(fresh>1e-8)throw Error("normal alignment "+fresh)}else capped++;
 if(gx===0&&gz===0&&roll===0){flat++;if(t!==0)throw Error("flat")}
 for(const sum of [-1.5,-.5,.5,1.5]){
   // Check actual multiplication order on all three sole basis vectors.
   for(const v of [X,Y,Z]){const wanted=rot(rot(v,Z,roll),axis,t),foot=rot(rot(wanted,Z,-roll),X,-sum),readback=rot(rot(foot,X,sum),Z,roll);if(norm(readback.map((x,i)=>x-wanted[i]))>1e-9)throw Error("composition");compose++;}
 }
 for(const lift of [.02,.04,.06,.08,.12]){const o={},a=fn(o,...args,lift);if(a>t+1e-10||(lift>=.08&&a!==0))throw Error("fade");fade++}
}
for(const yaw of [0,.7,1.57,2.8])for(const roll of [-.4,0,.4])for(const d of [.06,.12,.24,.48])for(const side of [0,1,2,3]){const h=[0,0,0,0];h[side]=d;if(fn({},0,...h,.1,matrix(yaw,1,1,1),roll,0)!==0)throw Error("edge");edges++}
for(const bad of [NaN,Infinity,-Infinity])for(const i of [0,1,2,3,4,5,7,8]){const a=[0,0,0,0,0,.1,matrix(0,1,1,1),0,0];a[i]=bad;if(fn({},...a)!==0)throw Error("invalid");invalid++}
if(worse)throw Error("world normal regression "+worse);
return {tested,exact,capped,oldMeanDeg:oldMean/tested*180/Math.PI,newMeanDeg:newMean/tested*180/Math.PI,maxNewDeg:maxNew*180/Math.PI,worse,compose,fade,edges,invalid,flat};
}
const helper="/** Experimental full sole normal. Output axis is in leg-parent local coordinates.\n * Rotate baseline roll-only normal toward M^T world plane normal, without adding twist.\n * Returns bounded angle, fades with swing lift; invalid/edge samples retain baseline. */\nexport function soleNormalAxis(out:{x:number;y:number;z:number},center:number,x0:number,x1:number,z0:number,z1:number,r:number,\n  m:ArrayLike<number>,roll:number,lift:number):number {\n  out.x=out.y=out.z=0;\n  if(!Number.isFinite(center+x0+x1+z0+z1+r+roll+lift)||r<=0)return 0;\n  if(Math.abs(x0+x1-2*center)>.025||Math.abs(z0+z1-2*center)>.025)return 0;\n  const gx=(x1-x0)/(2*r),gz=(z1-z0)/(2*r);\n  if(Math.hypot(gx,gz)>.8)return 0;\n  const nx=-gx*m[0]+m[1]-gz*m[2],ny=-gx*m[4]+m[5]-gz*m[6],nz=-gx*m[8]+m[9]-gz*m[10];\n  const len=Math.hypot(nx,ny,nz);\n  if(!Number.isFinite(len)||len<.001||ny<=0)return 0;\n  const bx=-Math.sin(roll),by=Math.cos(roll);\n  const ax=by*nz/len,ay=-bx*nz/len,az=(bx*ny-by*nx)/len;\n  const mag=Math.hypot(ax,ay,az);\n  if(mag<1e-9)return 0;\n  const angle=Math.min(.436332313,Math.atan2(mag,(bx*nx+by*ny)/len))*smooth(1-Math.max(0,lift)/.08);\n  if(angle<=0)return 0;\n  out.x=ax/mag;out.y=ay/mag;out.z=az/mag;\n  return angle;\n}\n";
console.log(JSON.stringify(audit(helper),null,2));
