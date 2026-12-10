/** Optional post-legacy key-light continuity. No renderer/resources/quality ownership.
 * Call only AFTER the legacy sky writer each frame. Disabled leaves that frame untouched.
 * Existing directional light only; no shadow flags, targets, shaders or sky uniforms changed. */
const RAD=Math.PI/180, MAX_TURN=45*RAD, RETIRE_ANGLE=35*RAD, FADE=1.2;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const finiteVec=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
export function createM37WebKeyBridge(){
 let ready=false,retiring=false,x=0,y=1,z=0,r=1,gain=0,cr=1,cg=1,cb=1;
 const reset=()=>{ready=false;retiring=false;};
 function step(rig,dt,admitted){
  // Legacy writes first; failing closed must not restore a stale previous-frame pose.
  if(admitted!==true||!Number.isFinite(dt)||dt<0){reset();return false;}
  const light=rig?.sun,target=rig?.sunTarget?.position,p=light?.position,c=light?.color;
  if(!finiteVec(p)||!finiteVec(target)||!c||!Number.isFinite(c.r)||!Number.isFinite(c.g)||!Number.isFinite(c.b)||!Number.isFinite(light.intensity)||light.intensity<0||Math.min(c.r,c.g,c.b)<0){reset();return false;}
  const dx=p.x-target.x,dy=p.y-target.y,dz=p.z-target.z,dist=Math.hypot(dx,dy,dz);
  if(!Number.isFinite(dist)||dist<1e-6){reset();return false;}
  const nx=dx/dist,ny=dy/dist,nz=dz/dist,want=light.intensity,d=Math.min(dt,.1);
  if(!ready){x=nx;y=ny;z=nz;r=dist;gain=want;cr=c.r;cg=c.g;cb=c.b;ready=true;return true;}
  const angle=Math.acos(clamp(x*nx+y*ny+z*nz,-1,1));
  if(angle>RETIRE_ANGLE)retiring=true;
  if(retiring){
   // Reduce only; never hold a bright key over a darker legacy frame.
   gain=Math.min(want,Math.max(0,gain-FADE*d));
   if(gain<=1e-10){gain=0;x=nx;y=ny;z=nz;r=dist;cr=c.r;cg=c.g;cb=c.b;retiring=false;}
  }else{
   if(angle<=MAX_TURN*d||angle<1e-8){x=nx;y=ny;z=nz;}
   else if(d>0){
    const t=MAX_TURN*d/angle,s=Math.sin(angle),a=Math.sin((1-t)*angle)/s,b=Math.sin(t*angle)/s;
    const vx=x*a+nx*b,vy=y*a+ny*b,vz=z*a+nz*b,len=Math.hypot(vx,vy,vz);
    x=vx/len;y=vy/len;z=vz/len;
   }
   r=dist;gain=Math.min(want,gain+FADE*d);cr=c.r;cg=c.g;cb=c.b;
  }
  // Only existing numeric properties. No object allocation in the normal step path.
  p.x=target.x+x*r;p.y=target.y+y*r;p.z=target.z+z*r;
  light.intensity=gain;c.r=cr;c.g=cg;c.b=cb;
  return true;
 }
 return {step,reset};
}
