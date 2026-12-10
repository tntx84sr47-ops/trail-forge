// LEAD ART-INT-7: ChatGPT's render-only NPC layers (NpcPerformanceVisual idle breath/sway, SlopeGaitVisual lean) added on top of npcLife.
// Pure deltas, no position/AI writes. ?npcvisual=0 turns it off. No three import (root tests load it).
import { NpcPerformanceVisual } from '../render/gfx/npc-performance-visual';
import { SlopeGaitVisual } from '../render/gfx/slope-gait-visual';
import type { PoseVec } from './pose';

export interface NpcVisualDelta { torsoX: number; torsoZ: number; headX: number }
export const npcVisualStats = { applied: 0, leaned: 0 };
const ZERO: NpcVisualDelta = { torsoX: 0, torsoZ: 0, headX: 0 };
interface Vis { perf: NpcPerformanceVisual; gait: SlopeGaitVisual }
type Holder = { userData: Record<string, unknown>; position: { x: number; y: number; z: number } };

export function npcVisualOn(): boolean {
  try { return typeof location === 'undefined' || new URLSearchParams(location.search).get('npcvisual') !== '0'; } catch { return true; }
}

/** `look` = userData.look of createVillager; `work` = a work animation is playing (no breath layer then). */
export function npcVisualDelta(m: Holder, look: { child: boolean; elder: boolean; seed: number }, anim: string, dt: number, work: boolean): NpcVisualDelta {
  if (!npcVisualOn()) return ZERO;
  const v = (m.userData.npcVisual ??= {
    perf: new NpcPerformanceVisual(String(look.seed), look.child ? 'child' : look.elder ? 'elder' : 'steady'),
    gait: new SlopeGaitVisual(),
  }) as Vis;
  const p = { torsoRX: 0, torsoRZ: 0, headRX: 0, sRx: 0, eRx: 0, sRz: 0 } as unknown as PoseVec;
  // idle only: npcLife already owns the talk gestures, walking and work
  v.perf.apply(p, dt, work ? 'work' : anim === 'idle' ? 'idle' : 'other', false, work);
  const g = v.gait.update({ x: m.position.x, y: m.position.y, z: m.position.z, dt, grounded: true });
  const lean = anim === 'walk' || anim === 'run' || anim === 'carry' ? g.leanForward : 0;
  if (lean) npcVisualStats.leaned++;
  npcVisualStats.applied++;
  return { torsoX: p.torsoRX + lean, torsoZ: p.torsoRZ, headX: p.headRX };
}
