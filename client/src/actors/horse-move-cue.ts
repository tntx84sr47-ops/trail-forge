/**
 * HORSE-2 stage 4b (LEAD): a procedural body cue for the bond moves, until the horse rig has real clips (WORLD / ChatGPT).
 * rear = the front lifts (pitch about the hooves, up to ~28°, eased in and out); piaffe = a small rhythmic bob; others = no cue.
 * Pure `moveCue` returns the numbers so it is unit-testable; `applyMoveCue` writes them to the mesh and restores it afterwards.
 */
import type { HorseState } from '@shared/types.ts';
import { MOVE_FX, moveNow, type MoveHorse } from '@shared/horse-skills.ts';

export function moveCue(h: HorseState, simTime: number): { pitch: number; bob: number } {
  const m = moveNow(h);
  if (m !== 'rear' && m !== 'piaffe') return { pitch: 0, bob: 0 };
  const total = MOVE_FX[m].sec, left = (h as MoveHorse).moveT ?? 0;
  const k = Math.max(0, Math.min(1, (total - left) / total)); // 0..1 through the move
  const bell = Math.sin(Math.PI * k); // 0 → 1 → 0
  if (m === 'rear') return { pitch: -0.49 * Math.min(1, bell * 1.6), bob: 0 };
  return { pitch: 0, bob: 0.06 * Math.abs(Math.sin(simTime * 7)) * Math.min(1, bell * 3) };
}

interface PoseObj { rotation: { x: number; order: string }; position: { y: number } }
const was = new WeakMap<object, boolean>();
export function applyMoveCue(m: PoseObj, h: HorseState, simTime: number): void {
  const c = moveCue(h, simTime);
  const on = c.pitch !== 0 || c.bob !== 0;
  if (!on && !was.get(m)) return;
  if (on) { m.rotation.order = 'YXZ'; m.rotation.x = c.pitch; m.position.y += c.bob; was.set(m, true); }
  else { m.rotation.x = 0; m.rotation.order = 'XYZ'; was.set(m, false); }
}
