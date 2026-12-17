/**
 * GFX-50 (ITEMS/GFX) «breath in the cold». COMBAT's BEAST-BREATH gives bosses and beasts a white puff in the cold; the
 * family and the horses breathed nothing. Pure part (no three): who breathes, where the mouth is, how hard they breathe.
 * The cold itself, the rhythm and the puff size come from COMBAT's pure rules (shared/combat/beast-breath.ts, read only),
 * so people, horses and beasts agree on when the air is cold enough.
 *  - people: the mouth is ~0.9 of the body height up, a hand in front; a child is smaller (smaller puff).
 *  - the mouth comes from the drawn rig when known (`mouthUp`, measured from its root); otherwise the table, and a
 *    mounted hero then breathes from the saddle (~0.85 m higher). The horse under them breathes too.
 *  - effort: walking 0.2, running 0.6, sprinting / galloping 1 (from the speed the subject really moved).
 *  - swimming: no puffs (the face is at the water).
 */
import { BREATH, breathEvery, breathPuff, breathes, coldness } from '@shared/combat/beast-breath.ts';

export type Kind = 'adult' | 'child' | 'horse';

export type Subject = {
  uid: string; kind: Kind; x: number; y: number; z: number; yaw: number; speed: number; mounted?: boolean; swimming?: boolean;
  /** The mouth height above the feet measured from the model's head bone (m), when the rig has one. */
  mouthUp?: number;
};

export const MOUTH: Record<Kind, { up: number; fwd: number; size: number; runS: number }> = {
  adult: { up: 1.58, fwd: 0.16, size: 0.42, runS: 6 },
  child: { up: 1.12, fwd: 0.12, size: 0.3, runS: 5 },
  horse: { up: 1.62, fwd: 1.05, size: 0.95, runS: 11 },
};
const SADDLE = 0.85;

/** Effort 0..1 from the metres per second the subject really moved. */
export function effortOf(kind: Kind, speed: number): number {
  if (!(speed > 0.3)) return 0;
  return Math.min(1, 0.2 + (0.8 * speed) / MOUTH[kind].runS);
}

/** World point of the mouth. */
export function mouthOf(s: Subject): { x: number; y: number; z: number } {
  const m = MOUTH[s.kind];
    // a measured mouth is relative to the drawn root (already in the saddle when riding); the table adds the saddle
  const measured = s.kind !== 'horse' && s.mouthUp !== undefined && s.mouthUp > 0.4 && s.mouthUp < 2.2;
  const up = measured ? s.mouthUp! : m.up + (s.mounted ? SADDLE : 0);
  return { x: s.x + Math.sin(s.yaw) * m.fwd, y: s.y + up, z: s.z + Math.cos(s.yaw) * m.fwd };
}

export type Puff = { uid: string; x: number; y: number; z: number; n: number; scale: number };

/**
 * One step of breathing for everyone. `snowLine`/`frost` from the live snowline uniform; `timers` keeps each subject's
 * seconds to the next breath (subjects do not breathe in step). Returns the puffs to emit this step, nearest first,
 * at most `budget`, only within BREATH.range of (`cx`, `cz`).
 */
export function breathStep(
  subjects: readonly Subject[], dt: number, snowLine: number, frost: number, weather: string | undefined,
  timers: Map<string, number>, cx: number, cz: number, budget: number, rnd: () => number = Math.random,
): { puffs: Puff[]; cold: number } {
  const puffs: Puff[] = [];
  let cold = 0;
  for (const s of subjects) {
    const c = coldness(snowLine - s.y, frost, weather);
    cold = Math.max(cold, c);
    if (!breathes(c) || s.swimming) { timers.delete(s.uid); continue; }
    const effort = effortOf(s.kind, s.speed);
    let t = timers.get(s.uid);
    if (t === undefined) t = rnd() * breathEvery(effort);
    t -= dt;
    if (t > 0) { timers.set(s.uid, Math.min(t, breathEvery(effort))); continue; }
    timers.set(s.uid, breathEvery(effort) * (0.85 + rnd() * 0.3));
    if (Math.hypot(s.x - cx, s.z - cz) > BREATH.range) continue;
    const m = mouthOf(s);
    const p = breathPuff(c, MOUTH[s.kind].size);
    puffs.push({ uid: s.uid, ...m, n: p.n, scale: p.scale });
  }
  puffs.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
  return { puffs: puffs.slice(0, Math.max(0, budget)), cold };
}
