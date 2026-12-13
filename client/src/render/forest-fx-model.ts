/**
 * GX-FOREST fx: wind bend and leaf flutter, and where the undergrowth sits.
 * Pure (no three.js). The vertex shader uses the same curve. ?forestfx=0 is bend 0 and flutter 0.
 */

export function forestFxOptOut(search: string): boolean {
  return /[?&]forestfx=0(?:&|$)/.test(search);
}

const clamp = (n: number): number => Math.min(1, Math.max(0, n));
const round = (n: number): number => Math.round(n * 1e4) / 1e4;

/**
 * Bend is the trunk and branch sway. Flutter is the leaf shiver.
 * Rain makes the crown heavier (less bend) and the leaves shiver harder.
 */
export function forestWind(o: { strength: number; gust: number; rain: number; enabled: boolean }): { bend: number; flutter: number } {
  if (!o.enabled) return { bend: 0, flutter: 0 };
  const gust = clamp(o.strength) * (0.6 + clamp(o.gust));
  const rain = clamp(o.rain);
  return {
    bend: round(gust * (1 - 0.28 * rain)),
    flutter: round((0.04 + 0.12 * gust) * (1 + 0.85 * rain)),
  };
}

/** How strong the sun-through-leaf term is. Off at night, off when the fx is off. */
export function forestXmit(o: { enabled: boolean; day: number }): number {
  if (!o.enabled) return 0;
  const day = clamp(o.day);
  if (day <= 0) return 0;
  return round(0.62 * Math.min(1, day / 0.18));
}

export type UnderKind = 'fern' | 'moss' | 'litter' | 'stick' | 'bush';

export interface UnderItem {
  what: UnderKind;
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

export const UNDER_CAPS = { fern: 16, moss: 20, litter: 24, stick: 8, bush: 8 } as const;

function saltOf(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Forest floor around trees that already have a neighbour, outside the camp clearing,
 * near the camera. Ferns use the photographed compound leaf, moss the moss tile,
 * litter and bushes the leaf photos, sticks the bark photo.
 */
export function undergrowthPlan(
  trees: readonly { x: number; z: number }[],
  opt: { camp: { x: number; z: number }; focus: { x: number; z: number }; caps?: typeof UNDER_CAPS },
): UnderItem[] {
  const caps = opt.caps ?? UNDER_CAPS;
  const near = trees.filter((t) => {
    if (Math.hypot(t.x - opt.camp.x, t.z - opt.camp.z) < 9) return false;
    return Math.hypot(t.x - opt.focus.x, t.z - opt.focus.z) < 70;
  });
  const out: UnderItem[] = [];
  const count = (w: UnderKind) => out.filter((i) => i.what === w).length;
  const kinds: UnderKind[] = ['fern', 'moss', 'litter', 'stick', 'bush'];
  let placed = 0;
  for (const t of near) {
    let n = 0;
    for (const o of near) if (o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 12) n++;
    if (n < 1) continue;
    const s = saltOf(t.x, t.z);
    const toX = opt.focus.x - t.x;
    const toZ = opt.focus.z - t.z;
    const toLen = Math.hypot(toX, toZ) || 1;
    const push = (what: UnderKind, along: number, side: number, scale: number) => {
      if (count(what) >= caps[what]) return;
      const x = t.x + (toX / toLen) * along + Math.cos(s * 6.28) * side;
      const z = t.z + (toZ / toLen) * along + Math.sin(s * 6.28) * side;
      if (Math.hypot(x - opt.camp.x, z - opt.camp.z) < 8) return;
      out.push({ what, x, z, yaw: s * Math.PI * 2 + side, scale });
    };
    const what = kinds[placed % kinds.length]!;
    const along = what === 'bush' ? 2.4 : what === 'fern' ? 1.9 : 1.3;
    push(what, along, 0.35, 0.9 + s * 0.35);
    if (placed % 2 === 0) {
      const other = kinds[(placed + 2) % kinds.length]!;
      push(other, along + 0.85, 0.7, 0.85 + (1 - s) * 0.25);
    }
    placed++;
  }
  return out;
}
