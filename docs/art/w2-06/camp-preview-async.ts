import { adjustCampCamera, campCandidates, scoreCampCamera, type Bounds, type CameraAdjustment, type Frame, type Vec3 } from './camp-camera-clearance.ts';
import type { CampSnapshot, CampPlan, PreviewScene, Role } from './camp-preview.ts';
export type SearchOptions={now?:()=>number;yieldFrame?:()=>Promise<void>;wallMs?:number;sliceMs?:number;cancelled?:()=>boolean};
const roleOf:Record<string,Role>={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const finite=(b:Bounds)=>b.min.every((v,i)=>Number.isFinite(v)&&Number.isFinite(b.max[i])&&v<=b.max[i]!);
/** Cooperatively search only once, before the preview clock starts. Cancel, don't
 * replace the path mid-scene. No writes to Three or simulation state. */
export async function planCampPreviewAsync(scene:PreviewScene,snapshot:CampSnapshot,frameAt:(t:number)=>Frame,heightAt:(x:number,z:number)=>number,opts:SearchOptions={}):Promise<CampPlan|null>{
  if(!['pro_arrive','pro_mist'].includes(scene.id)||!Number.isFinite(scene.duration)||scene.duration<=0||scene.duration>25||!snapshot.valid()||snapshot.boxes.length>1024||!Object.values(snapshot.heads).length||!snapshot.boxes.every(finite)||!Object.values(snapshot.heads).every(finite))return null;
  const now=opts.now??(()=>performance.now()),yieldFrame=opts.yieldFrame??(()=>new Promise<void>(r=>requestAnimationFrame(()=>r()))),wall=opts.wallMs??1500,slice=opts.sliceMs??4;
  const start=now();let chunk=start;
  const valid=()=>!opts.cancelled?.()&&snapshot.valid();
  const stopped=()=>!valid()||now()-start>wall;
  const checkpoint=():Promise<boolean>|undefined=>{
    if(opts.cancelled?.()||now()-start>wall)return Promise.resolve(false);
    if(now()-chunk<slice)return undefined;
    return yieldFrame().then(()=>{chunk=now();return !stopped();});
  };
  const frames=async(hz:number)=>{const out:Frame[]=[];for(let i=0;i<=Math.round(scene.duration*hz);i++){
    const pending=checkpoint();if(pending&&!(await pending))return null;
    const t=Math.min(i/hz,scene.duration),f=frameAt(t),line=scene.lines.find(l=>t>=l.at&&t<l.end),role=line&&roleOf[line.speaker];out.push({...f,speaker:role?snapshot.heads[role]:undefined});
  }return out;};
  const low=await frames(10);if(!low||stopped())return null;
  let a:CameraAdjustment|undefined;
  for(const candidate of campCandidates(low)){
    let clear=true;
    for(const f of low){const pending=checkpoint();if(pending&&!(await pending))return null;if(scoreCampCamera([f],snapshot.boxes,candidate,heightAt)){clear=false;break;}}
    if(clear){a=candidate;break;}
  }
  if(!a||stopped())return null;
  const high=await frames(60);if(!high||stopped())return null;
  let prev:Vec3|undefined,dir:Vec3|undefined;
  for(const f of high){
    const pending=checkpoint();if(pending&&!(await pending))return null;
    if(scoreCampCamera([f],snapshot.boxes,a,heightAt))return null;
    const p=adjustCampCamera(f.position,f.target,a),t=f.target,d=t.map((x,i)=>x-p[i]!) as Vec3,len=Math.hypot(...d);
    if(!Number.isFinite(len)||len<1e-6)return null;
    const u=d.map(x=>x/len) as Vec3;
    if(prev&&Math.hypot(...p.map((x,i)=>x-prev![i]!))*60>2.5)return null;
    if(dir&&Math.acos(Math.max(-1,Math.min(1,u.reduce((n,x,i)=>n+x*dir![i]!,0))))*180/Math.PI*60>30)return null;
    for(let j=1;j<16;j++){const q=p.map((x,i)=>x+(t[i]!-x)*j/16) as Vec3;const h=heightAt(q[0],q[2]);if(!Number.isFinite(h)||q[1]-h<.05)return null;}
    prev=p;dir=u;
  }
  if(stopped())return null;
  return {adjustment:a,changed:a.yaw!==0||a.radius!==1||!!a.lift||a.fixed!==undefined,valid};
}
