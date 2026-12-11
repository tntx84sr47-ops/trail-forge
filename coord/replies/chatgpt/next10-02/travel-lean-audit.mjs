// Actual authored class extracted to JS; analytic trajectories only, no renderer.
export function audit(helper){
const js=helper.replace('export class','class').replaceAll('private ','').replace(/:number|:boolean|:void/g,'');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const C=new Function('clamp','smooth',js+';return TravelLean;')(clamp,smooth);
let arcs=0,wrong=0,max=0,meanErr=0,fpsMax=0,stationary=0,strafe=0,reset=0,noise=0;
const records=[];
for(const speed of [.6,1.5,3,5,7])for(const omega of [-2,-1,-.4,.4,1,2])for(const yaw0 of [0,1.1,2.8]){
 const end=[];
 for(const hz of [15,30,60,120]){const f=new C(),dt=1/hz;let sum=0,n=0;
  for(let i=0;i<3*hz;i++){const t=i*dt,y=yaw0+omega*t,y1=y+omega*dt;
   const dx=speed/omega*(Math.cos(y)-Math.cos(y1)),dz=speed/omega*(Math.sin(y1)-Math.sin(y));
   const v=f.update(dx,dz,y1,dt,true,false);
   if(!Number.isFinite(v)||Math.abs(v)>.2000000001)throw Error('bound');
   if(i>=hz*2){sum+=v;n++;if(v*omega>1e-8)wrong++;}
  }
  const val=sum/n;end.push(val);max=Math.max(max,Math.abs(val));arcs++;
  const expected=clamp(-Math.atan(speed*omega/9.81)*.55,-.20,.20)*smooth((speed-.2)/.55);meanErr+=Math.abs(val-expected);
 }
 fpsMax=Math.max(fpsMax,Math.max(...end)-Math.min(...end));
 if(yaw0===0&&Math.abs(omega)===1)records.push({speed,omega,deg:end[2]*180/Math.PI});
}
for(const hz of [15,30,60,120])for(const w of [-4,-1,1,4]){const f=new C();for(let i=0;i<hz;i++){const v=f.update(0,0,i*w/hz,1/hz,true,false);if(v!==0)throw Error('stationary yaw');stationary++}}
for(const hz of [15,30,60,120])for(const dir of [-1,1]){const f=new C();let peak=0;for(let i=0;i<hz*3;i++){const t=i/hz,x=dir*Math.min(3,2*t);const v=f.update(x/hz,0,0,1/hz,true,false);if(v*dir<0)peak=Math.max(peak,Math.abs(v));if(i>2.9*hz&&Math.abs(v)>.001)throw Error('constant strafe should settle');strafe++}if(peak<.01)throw Error('no acceleration response');}
for(const hz of [15,30,60,120])for(const reason of ['teleport','inactive','nan','gap','outlier']){const f=new C();for(let i=0;i<hz;i++)f.update(i/hz/hz,2/hz,0,1/hz,true,false);const args=reason==='teleport'?[5,5,0,1/hz,true,true]:reason==='inactive'?[0,0,0,1/hz,false,false]:reason==='nan'?[NaN,0,0,1/hz,true,false]:reason==='gap'?[0,0,0,.2,true,false]:[20,0,0,1/hz,true,false];if(f.update(...args)!==0||f.update(0,2/hz,0,1/hz,true,false)!==0)throw Error('reset');reset++}
for(const hz of [15,30,60,120]){const f=new C();for(let i=0;i<hz*2;i++){const v=f.update((i%2?1:-1)*.001,2/hz,0,1/hz,true,false);if(Math.abs(v)>.12)throw Error('jitter');noise++}}
if(wrong)throw Error('turn sign '+wrong);
return {arcs,wrong,maxDeg:max*180/Math.PI,meanIdealErrorDeg:meanErr/arcs*180/Math.PI,fpsMaxDeg:fpsMax*180/Math.PI,stationary,strafe,reset,noise,records};
}
const helper="/** Experimental lateral acceleration lean, not a centre-of-mass or physics solver.\n * World velocities are filtered before differentiating; project onto current local right.\n * No allocations per frame. Positive rightward acceleration => negative torso Z rotation. */\nexport class TravelLean {\n  private vx=0;private vz=0;private lean=0;private have=false;\n  reset():void{this.vx=this.vz=this.lean=0;this.have=false;}\n  update(dx:number,dz:number,yaw:number,dt:number,active:boolean,teleport:boolean):number {\n    if(teleport||!active||!Number.isFinite(dx+dz+yaw+dt)||dt<=0||dt>.15){this.reset();return 0;}\n    const x=dx/dt,z=dz/dt;\n    if(Math.hypot(x,z)>14){this.reset();return 0;}\n    if(!this.have){this.vx=x;this.vz=z;this.have=true;return 0;}\n    const k=1-Math.exp(-dt*12),vx=this.vx+(x-this.vx)*k,vz=this.vz+(z-this.vz)*k;\n    const ax=(vx-this.vx)/dt,az=(vz-this.vz)/dt;\n    this.vx=vx;this.vz=vz;\n    const lateral=ax*Math.cos(yaw)-az*Math.sin(yaw);\n    const weight=smooth((Math.hypot(vx,vz)-.20)/.55);\n    const want=clamp(-Math.atan(lateral/9.81)*.55,-.20,.20)*weight;\n    this.lean+=(want-this.lean)*(1-Math.exp(-dt*10));\n    return this.lean;\n  }\n}\n";
console.log(JSON.stringify(audit(helper),null,2));
