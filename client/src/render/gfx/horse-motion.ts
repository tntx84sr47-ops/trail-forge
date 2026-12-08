/** HORSE-2 procedural motion candidate. Contact-aware leg IK, gait crossfade and inertial hair.
 * Presentation only: never drives simulation position or horse speed.
 */
import type {HorseAnatomy} from './horse-anatomy';
type Gait='walk'|'trot'|'canter'|'gallop';
type Foot={x:number;lift:number;stance:number};
const TAU=Math.PI*2;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const smooth=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const frac=(x:number)=>x-Math.floor(x);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
// FL FR HL HR. Stance order: LH LF RH RF for walk; diagonal trot; right-lead canter/gallop.
const GAITS:Record<Gait,{offset:number[];duty:number;reach:number;lift:number;rate:number}> = {
 walk:{offset:[.25,.75,0,.5],duty:.65,reach:.21,lift:.08,rate:1.12},
 trot:{offset:[0,.5,.5,0],duty:.48,reach:.31,lift:.14,rate:1.62},
 canter:{offset:[.52,.72,.15,0],duty:.43,reach:.40,lift:.18,rate:1.75},
 gallop:{offset:[.64,.83,.16,0],duty:.34,reach:.49,lift:.23,rate:2.05},
};
export function horseGaitWeights(speed:number){
 const v=clamp(speed,0,12),moving=smooth((v-.08)/.62);
 const t=smooth((v-1.55)/1.05),c=smooth((v-3.6)/1.45),g=smooth((v-5.7)/1.8);
 return {walk:moving*(1-t),trot:moving*t*(1-c),canter:moving*t*c*(1-g),gallop:moving*t*c*g};
}
export function footAt(gait:Gait,phase:number,index:number):Foot{
 const d=GAITS[gait],p=frac(phase-d.offset[index]!);
 if(p<d.duty) return {x:mix(d.reach,-d.reach,p/d.duty),lift:0,stance:1};
 const t=(p-d.duty)/(1-d.duty);
 return {x:mix(-d.reach,d.reach,smooth(t)),lift:d.lift*Math.sin(Math.PI*t)**2,stance:0};
}
export function blendedFoot(speed:number,phase:number,index:number):Foot{
 const w=horseGaitWeights(speed);
 let x=0,lift=0,stance=1;
 for(const g of Object.keys(w) as Gait[]){
  const p=footAt(g,phase,index);x+=w[g]*p.x;lift+=w[g]*p.lift;stance+=w[g]*(p.stance-1);
 }
 return {x,lift,stance};
}
/** Angles from the downward rest axis. Clamp unreachable targets before acos. */
export function solveHorseLeg(x:number,y:number,upper:number,lower:number,hind:boolean){
 const a=Math.max(.001,upper),b=Math.max(.001,lower);
 const r=clamp(Math.hypot(x,y),Math.abs(a-b)+1e-5,a+b-1e-5);
 const bend=(hind?1:-1)*Math.acos(clamp((r*r-a*a-b*b)/(2*a*b),-1,1));
 const hip=Math.atan2(x,-y)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
 return {hip,bend,ankle:-hip-bend};
}
export type HorseMotionInput={speed:number;turn:number;fear:number;dt:number};
export type HairMotion={tail:{rotation:{y:number;z:number}};tailTip:{rotation:{y:number;z:number}};mane:{rotation:{x:number}}};
export class HorseMotion{
 private phase=0;private speed=0;private turn=0;private elapsed=0;private tail=0;private tailTip=0;
 update(a:HorseAnatomy,input:HorseMotionInput,hair?:HairMotion){
  const dt=clamp(input.dt,0,.1),alpha=1-Math.exp(-dt*7);
  this.speed=mix(this.speed,clamp(input.speed,0,12),alpha);
  this.turn=mix(this.turn,clamp(input.turn,-1,1),alpha);
  this.elapsed+=dt;
  const w=horseGaitWeights(this.speed);
  let hz=.5*(1-w.walk-w.trot-w.canter-w.gallop);
  for(const g of Object.keys(w) as Gait[])hz+=GAITS[g].rate*w[g];
  this.phase=frac(this.phase+dt*hz);
  const angle=this.phase*TAU,run=w.canter+w.gallop;
  // Lower the body slightly so the stance leg has reachable extension.
  const bob=-.065+(w.walk*.012+w.trot*.033+run*.048)*Math.cos(angle*2);
  a.trunk.position.y=bob;
  a.trunk.rotation.x=-this.turn*(.025+.035*run);
  a.trunk.rotation.z=0; // no trunk pitch: preserve the planted ground plane until full world IK
  const fear=clamp(input.fear,0,1);
  a.neck.rotation.z=.018*Math.sin(angle*2)*w.walk+.045*Math.sin(angle)*run+fear*.07;
  a.head.rotation.z=-a.neck.rotation.z*.65+.012*Math.sin(this.elapsed*1.5);
  a.head.rotation.y=.045*Math.sin(this.elapsed*.8)+this.turn*.08;
  const feet:Foot[]=[];
  for(let i=0;i<a.legs.length;i++){
   const leg=a.legs[i]!,f=blendedFoot(this.speed,this.phase,i);
   const reach=Math.min(.65,(leg.upper+leg.lower)*.64);
   const p=solveHorseLeg(clamp(f.x,-reach,reach),-(leg.upper+leg.lower)-bob+f.lift,leg.upper,leg.lower,leg.hind);
   leg.hip.rotation.z=p.hip;leg.knee.rotation.z=p.bend;leg.ankle.rotation.z=p.ankle;
   feet.push(f);
  }
  if(hair){
   const target=.10*Math.sin(this.elapsed*1.4)+this.turn*.35+.14*run*Math.sin(angle);
   this.tail=mix(this.tail,target,1-Math.exp(-dt*4));
   this.tailTip=mix(this.tailTip,this.tail,1-Math.exp(-dt*2.4));
   hair.tail.rotation.y=this.tail;hair.tail.rotation.z=-.10*run;
   hair.tailTip.rotation.y=this.tailTip-this.tail;hair.tailTip.rotation.z=.13*run*Math.sin(angle-.7);
   hair.mane.rotation.x=.045*Math.sin(angle-.5)*run+this.turn*.055;
  }
  return {speed:this.speed,phase:this.phase,weights:w,feet};
 }
}
export function verifyHorseMotion(){
 const failures:string[]=[];
 for(let v=0;v<=12;v+=.25){
  const w=Object.values(horseGaitWeights(v));
  if(w.some(n=>n<0||n>1)||w.reduce((a,b)=>a+b,0)>1.000001)failures.push('weights '+v);
  for(let i=0;i<4;i++)for(let j=0;j<40;j++){
   const f=blendedFoot(v,j/40,i),p=solveHorseLeg(f.x,-.86+f.lift,.49,.47,i>=2);
   if(![f.x,f.lift,p.hip,p.bend,p.ankle].every(Number.isFinite)||f.lift<0)failures.push('pose '+v+'/'+i+'/'+j);
  }
 }
 return failures;
}
