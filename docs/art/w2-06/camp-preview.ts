import { adjustCampCamera, chooseCampCamera, scoreCampCamera, type Bounds, type CameraAdjustment, type Frame, type Vec3 } from './camp-camera-clearance.ts';

export type Role = 'hero' | 'jacqueline' | 'adam';
export type PreviewScene = { id: string; duration: number; lines: readonly {at:number;end:number;speaker:string}[] };
export type CampSnapshot = { boxes: readonly Bounds[]; heads: Partial<Record<Role,Bounds>>; valid:()=>boolean };
export type CampPlan = {adjustment:CameraAdjustment; valid:()=>boolean; changed:boolean};
const roleOf:Record<string,Role>={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const identity={yaw:0,radius:1};
const finite=(b:Bounds)=>b.min.every((v,i)=>Number.isFinite(v)&&Number.isFinite(b.max[i])&&v<=b.max[i]!);
const timeout=Symbol('camp preview budget');
/** One bounded preflight, then a fixed transform. Never mutate any render object. */
export function planCampPreview(scene:PreviewScene, snapshot:CampSnapshot, frameAt:(t:number)=>Frame, heightAt:(x:number,z:number)=>number, now:()=>number=()=>performance.now(), budgetMs=100):CampPlan|null {
  if (!['pro_arrive','pro_mist'].includes(scene.id)||!Number.isFinite(scene.duration)||scene.duration<=0||scene.duration>25||!snapshot.valid()||snapshot.boxes.length>1024||!Object.values(snapshot.heads).length||!snapshot.boxes.every(finite)||!Object.values(snapshot.heads).every(finite))return null;
  const deadline=now()+budgetMs;
  const guard=()=>{if(now()>deadline)throw timeout;};
  const frames=(hz:number)=>Array.from({length:Math.round(scene.duration*hz)+1},(_,i)=>{
    guard();const t=Math.min(i/hz,scene.duration),frame=frameAt(t),line=scene.lines.find(l=>t>=l.at&&t<l.end);
    const role=line&&roleOf[line.speaker];return {...frame,speaker:role?snapshot.heads[role]:undefined};
  });
  const height=(x:number,z:number)=>{guard();return heightAt(x,z);};
  try {
    const pick=chooseCampCamera(frames(10),snapshot.boxes,height);
    if(!pick.clear)return null;
    const high=frames(60),a=pick.adjustment;
    if(scoreCampCamera(high,snapshot.boxes,a,height)!==0)return null;
    let prev:Vec3|undefined,dir:Vec3|undefined;
    for(const f of high){
      guard();const p=adjustCampCamera(f.position,f.target,a),t=f.target,d=t.map((x,i)=>x-p[i]!) as Vec3,len=Math.hypot(...d);
      if(!Number.isFinite(len)||len<1e-6)return null;
      const u=d.map(x=>x/len) as Vec3;
      if(prev&&Math.hypot(...p.map((x,i)=>x-prev![i]!))*60>2.5)return null;
      if(dir&&Math.acos(Math.max(-1,Math.min(1,u.reduce((n,x,i)=>n+x*dir![i]!,0))))*180/Math.PI*60>30)return null;
      for(let j=1;j<16;j++){const q=p.map((x,i)=>x+(t[i]!-x)*j/16) as Vec3;const h=height(q[0],q[2]);if(!Number.isFinite(h)||q[1]-h<.05)return null;}
      prev=p;dir=u;
    }
    if(!snapshot.valid())return null;
    return {adjustment:a,changed:a.yaw!==identity.yaw||a.radius!==identity.radius||!!a.lift||a.fixed!==undefined,valid:snapshot.valid};
  }catch(e){if(e===timeout)return null;throw e;}
}
