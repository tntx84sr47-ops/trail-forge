import type { NpcState } from '@shared/index.ts';

export type SocialResident = Pick<NpcState,'id'|'villageId'|'x'|'y'|'z'|'yaw'|'anim'|'profession'|'taskKind'|'taskTargetId'|'cargo'|'hostile'|'hiredT'|'hp'|'knockedOutT'>;
export type SocialKind = 'hearth' | 'shelter' | 'care' | 'play';
type SocialScene = { talkId: string | null; night: boolean; deep: boolean };
export function socialKind(n: SocialResident, scene: SocialScene): SocialKind | null {
  if (!n.id || !n.villageId || n.anim !== 'idle' || n.cargo || n.hostile || n.hiredT>0 || n.hp<=0 || n.knockedOutT>0 || scene.talkId===n.id) return null;
  const t=n.taskTargetId??'';
  if (t.startsWith('day:abed:') || t.startsWith('day:sleep:')) return null;
  if (t.startsWith('day:eaves:')) return 'shelter';
  if (scene.deep) return null;
  if (t.startsWith('day:meal:') || t.startsWith('day:supper:') || t.startsWith('rest:')) return 'hearth';
  if (t.startsWith('day:') || scene.night) return null;
  if (n.profession==='elder' && n.taskKind==='care') return 'care';
  if (n.profession==='child' && n.taskKind==='child_play') return 'play';
  return null;
}
function compatible(a: SocialResident,b: SocialResident,scene: SocialScene): boolean {
  if(a.id===b.id || a.villageId!==b.villageId || Math.abs(a.y-b.y)>.65) return false;
  const x=socialKind(a,scene),y=socialKind(b,scene);
  if(!x||!y)return false;
  if(x==='shelter'||y==='shelter')return x===y && a.taskTargetId===b.taskTargetId;
  if(x==='hearth'||y==='hearth')return x===y;
  return (x==='care'&&y==='play')||(x==='play'&&(y==='care'||y==='play'));
}
function facing(n: SocialResident, dx: number, dz: number): boolean {
  return Math.cos(n.yaw)*dz+Math.sin(n.yaw)*dx >= Math.hypot(dx,dz)*Math.cos(1.48);
}
function closest(n: SocialResident, peers: readonly SocialResident[],scene: SocialScene): SocialResident | null {
  let best: SocialResident | null=null, bestD=Infinity;
  for(const p of peers){
    if(!compatible(n,p,scene))continue;
    const dx=p.x-n.x,dz=p.z-n.z,d2=dx*dx+dz*dz;
    if(!Number.isFinite(d2)||d2<.36||d2>10.24||!facing(n,dx,dz)||!facing(p,-dx,-dz))continue;
    if(d2<bestD || (d2===bestD && best && p.id<best.id)){best=p;bestD=d2;}
  }
  return best;
}
/** Mutual nearest compatible partner among the existing near-rig set, not all world NPCs.
 * Stable tie-break, no new simulation state; at most one pair when the near cap is three. */
export function socialPartner(n: SocialResident, peers: readonly SocialResident[],scene: SocialScene): SocialResident | null {
  if(!socialKind(n,scene))return null;
  const p=closest(n,peers,scene);
  return p && closest(p,peers,scene)?.id===n.id ? p : null;
}
/** Silent acknowledgment, deliberately small; no claimed speech, contact or family relation. */
export function socialNod(t:number,seed:number): number {
  const a=(Number.isFinite(t)?t:0)*.95+(Number.isFinite(seed)?seed:0);
  return Math.max(0,Math.sin(a))**3*.055;
}
