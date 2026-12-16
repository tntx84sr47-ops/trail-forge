/**
 * FIGHT-SITES-KID (COMBAT, claude5) — on the kid map a fight site is a little cluster of paw prints instead of the
 * adults' scuffed disc (S-b8c29ab, S-d662a4f): a 9-year-old reads «an animal was here» at a glance. Pure layout.
 * A boss leaves 3 big prints, a creature 4 small ones, walking a short bent line through the site centre.
 */
export interface Paw {
  /** offset from the site centre, in site radii */
  x: number;
  y: number;
  /** print size, in site radii */
  s: number;
  /** turn (rad, screen): the way the prints walk */
  a: number;
}

export function pawCluster(boss: boolean, seed: number): Paw[] {
  const n = boss ? 3 : 4;
  const s = boss ? 0.72 : 0.56;
  const a = ((seed % 628) / 100) - Math.PI; // a stable heading per site
  const bend = ((seed >> 3) % 2 ? 1 : -1) * 0.25;
  const out: Paw[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5; // -0.5 .. 0.5 along the walk
    const side = i % 2 ? 0.28 : -0.28; // left / right foot
    const ang = a + bend * t;
    const ax = Math.cos(ang);
    const ay = Math.sin(ang);
    out.push({ x: ax * t * 1.9 - ay * side, y: ay * t * 1.9 + ax * side, s, a: ang });
  }
  return out;
}

/** Toe pads around a print (4 toes, in print sizes, before turning). */
export const TOES: readonly [number, number][] = [[-0.62, -0.78], [-0.22, -1.05], [0.22, -1.05], [0.62, -0.78]];

/** DOOR-LIFE: species-true prints on the kid map — cloven hooves, boots, heavy round pads, or paws. */
export type PrintKind = 'paw' | 'hoof' | 'boot' | 'pad';

/** From the creature's track gait (COMBAT-TRACKS: 'slot' = cloven, 'paw') and its species key. Unknown → paw. */
export function printKindOf(gait: 'slot' | 'paw' | undefined, sp: string | undefined): PrintKind {
  if (sp === 'crew' || sp === 'captain_soot') return 'boot';
  if (sp === 'golem' || sp === 'murk_guardian' || sp === 'tinnik') return 'pad';
  if (gait === 'slot') return 'hoof';
  return 'paw';
}
