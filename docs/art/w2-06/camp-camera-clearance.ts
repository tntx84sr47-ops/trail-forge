/** L2 preview-only static camera-path clearance. No world or vegetation mutation. */
export type Vec3 = [number, number, number];
export type Bounds = { min: Vec3; max: Vec3 };
export type Frame = { position: Vec3; target: Vec3; speaker?: Bounds };
export type CameraAdjustment = { yaw: number; radius: number; lift?: number; fixed?: number; rise?: number };
const identity: CameraAdjustment = { yaw: 0, radius: 1 };
export function adjustCampCamera(p: Vec3, t: Vec3, a: CameraAdjustment): Vec3 {
  if(a.fixed!==undefined)return [t[0]+a.radius*Math.sin(a.fixed),t[1]+(a.rise??1.8),t[2]+a.radius*Math.cos(a.fixed)];
  const x=p[0]-t[0], z=p[2]-t[2], c=Math.cos(a.yaw), s=Math.sin(a.yaw);
  return [t[0]+a.radius*(x*c+z*s),p[1]+(a.lift??0),t[2]+a.radius*(-x*s+z*c)];
}
function segmentBox(a: Vec3,b: Vec3,box: Bounds):boolean {
  let near=0,far=1;
  for(let i=0;i<3;i++) {
    const p=a[i]!,d=b[i]!-p,lo=box.min[i]!-.12,hi=box.max[i]!+.12;
    if(Math.abs(d)<1e-9){if(p<lo||p>hi)return false;continue;}
    const u=(lo-p)/d,v=(hi-p)/d;
    near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));
    if(near>far)return false;
  }
  return true;
}
/** Counts sampled frames with any obstructed ray in a small target bundle.
 * The bounds deliberately overestimate geometry; this is not pixel visibility. */
function headSafe(p:Vec3,t:Vec3,b:Bounds):boolean {
  const fx=t[0]-p[0],fy=t[1]-p[1],fz=t[2]-p[2],len=Math.hypot(fx,fy,fz),h=Math.hypot(fx,fz);
  if(len<1e-6||h<1e-6)return false;
  const f=[fx/len,fy/len,fz/len],r=[-fz/h,0,fx/h],u=[-fy*fx/(len*h),h/len,-fy*fz/(len*h)],k=Math.tan(Math.PI/6);
  for(const [w,hh] of [[956,440],[844,390]])for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]]){
    const dx=x-p[0],dy=y-p[1],dz=z-p[2],d=dx*f[0]!+dy*f[1]!+dz*f[2]!;
    if(d<=0)return false;
    const sx=w!*.5+(dx*r[0]!+dz*r[2]!)*hh!/(2*d*k),sy=hh!*.5-(dx*u[0]!+dy*u[1]!+dz*u[2]!)*hh!/(2*d*k);
    if(sx<12||sx>w!-12||sy<hh!*.09+6||sy>hh!-Math.max(hh!*.22,96)-6||(sx>w!-160&&sy<80))return false;
  }
  return true;
}
export function scoreCampCamera(frames: readonly Frame[],boxes: readonly Bounds[],a: CameraAdjustment,heightAt:(x:number,z:number)=>number): number {
  let blocked=0;
  for(const f of frames){
    const p=adjustCampCamera(f.position,f.target,a),t=f.target;
    const dx=p[0]-t[0],dz=p[2]-t[2],r=Math.hypot(dx,dz);
    const floor=heightAt(p[0],p[2]);
    if(!Number.isFinite(floor)||p[1]<floor+.8||r<2.75){blocked++;continue;}
    const targets:Vec3[]=[t,[t[0]+.45*dz/r,t[1],t[2]-.45*dx/r],[t[0]-.45*dz/r,t[1],t[2]+.45*dx/r],[t[0],t[1]+.35,t[2]],[t[0],t[1]-.35,t[2]]];
    if(f.speaker){
      if(!headSafe(p,t,f.speaker)){blocked++;continue;}
      const b=f.speaker,mid:Vec3=b.min.map((v,i)=>(v+b.max[i]!)/2) as Vec3;
      targets.push(mid,[b.min[0],mid[1],mid[2]],[b.max[0],mid[1],mid[2]],[mid[0],b.min[1],mid[2]],[mid[0],b.max[1],mid[2]]);
    }
    if(targets.some(q=>boxes.some(b=>segmentBox(p,q,b))))blocked++;
  }
  return blocked;
}
/** Deterministic whole-path candidate order; identity first. */
export function* campCandidates(frames:readonly Frame[]):Generator<CameraAdjustment> {
  yield identity;
  const candidates:CameraAdjustment[]=[];
  for(const lift of [0,.45,.90,1.35])for(const radius of [1,.85,.70])for(const deg of [0,-15,15,-30,30,-45,45,-60,60])if(radius!==1||deg!==0||lift!==0)candidates.push({radius,yaw:deg*Math.PI/180,lift});
  candidates.sort((a,b)=>(Math.abs(a.yaw)+2*(1-a.radius)+(a.lift??0)*.6)-(Math.abs(b.yaw)+2*(1-b.radius)+(b.lift??0)*.6));
  yield* candidates;
  const start=frames[0];
  if(start){const angle=Math.atan2(start.position[0]-start.target[0],start.position[2]-start.target[2]);
    for(const radius of [4.8,4.0,3.2])for(const rise of [1.8,2.4,3.0])for(const deg of [0,-30,30,-60,60,-90,90,-120,120,180])yield {radius,yaw:0,fixed:angle+deg*Math.PI/180,rise};
  }
}
export function chooseCampCamera(frames: readonly Frame[],boxes: readonly Bounds[],heightAt:(x:number,z:number)=>number) {
  const original=scoreCampCamera(frames,boxes,identity,heightAt);
  if(!original)return {adjustment:identity,original,blocked:0,clear:true};
  let best=identity,blocked=original;
  // Same fixed transform for the entire shot; no frame-by-frame orbit/jump.
  const candidates:CameraAdjustment[]=[];
  for(const lift of [0,.45,.90,1.35])for(const radius of [1,.85,.70])for(const deg of [0,-15,15,-30,30,-45,45,-60,60])if(radius!==1||deg!==0||lift!==0)candidates.push({radius,yaw:deg*Math.PI/180,lift});
  candidates.sort((a,b)=>(Math.abs(a.yaw)+2*(1-a.radius)+(a.lift??0)*.6)-(Math.abs(b.yaw)+2*(1-b.radius)+(b.lift??0)*.6));
  for(const a of candidates){const n=scoreCampCamera(frames,boxes,a,heightAt);if(n<blocked){best=a;blocked=n;}if(!n)break;}
  if(blocked>0){
    // If a moving orbit cannot clear the geometry, a fixed-direction dolly
    // that follows the authored target is an optional review fallback.
    const start=frames[0];
    if(start){const angle=Math.atan2(start.position[0]-start.target[0],start.position[2]-start.target[2]);
      outer:for(const radius of [4.8,4.0,3.2])for(const rise of [1.8,2.4,3.0])for(const deg of [0,-30,30,-60,60,-90,90,-120,120,180]){
        const a={radius,yaw:0,fixed:angle+deg*Math.PI/180,rise};
        const n=scoreCampCamera(frames,boxes,a,heightAt);if(n<blocked){best=a;blocked=n;}if(!n)break outer;
      }
    }
  }
  // Only admit a sampled-clear alternative. Otherwise leave existing art unchanged.
  return {adjustment:blocked===0?best:identity,original,blocked:blocked===0?0:original,clear:blocked===0,bestSampled:blocked};
}
