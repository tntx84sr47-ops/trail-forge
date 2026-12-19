/**
 * GFX-NIGHTLIGHTS (LIVEOPS) — «fires and lanterns in the wet night»: the rules, pure (no three.js; nightlights.ts and
 * the tests use them). Besides the lit windows, the night's lights are the fires the game already knows (the camp,
 * campfires, furnaces, the lit story lantern: the same set the Murk fears, shared/combat/mobs.ts lightSources) and
 * every lantern carried in a hand. They shine all round (omni): no wall, no facing. Their light height and size feed
 * GFX-WETGLINT (streak on wet ground) and GFX-LITRAIN (drops round them).
 */

export const NL = {
  /** light height over the ground (m) and apparent size (m) of each kind; strength 0..1 */
  campfire: { h: 0.55, w: 0.9, k: 1 },
  furnace: { h: 0.9, w: 0.8, k: 0.8 },
  lantern: { h: 2.2, w: 0.5, k: 0.9 },
  hand: { w: 0.45, k: 0.75 },
  /** reach (m) and cap */
  nearM: 50,
  maxLights: 48,
} as const;

export function nightlightsOff(search: string): boolean {
  return /[?&]nightlights=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how much the lights count: fires burn by day too, but only in the dark do they light the rain and the wet. */
export function darkK(day: number): number {
  return 1 - smooth(0.2, 0.6, day);
}

export type FireSrc = { x: number; z: number; kind: 'campfire' | 'furnace' | 'lantern' };

/** The fires of the game state (camp, campfire / furnace builds, the lit story lantern). */
export function firesOf(st: {
  camp?: { x: number; z: number } | null;
  builds?: readonly { id: string; x: number; z: number }[];
  story?: unknown;
}): FireSrc[] {
  const out: FireSrc[] = [];
  if (st.camp) out.push({ x: st.camp.x, z: st.camp.z, kind: 'campfire' });
  for (const b of st.builds ?? []) {
    if (b.id === 'campfire') out.push({ x: b.x, z: b.z, kind: 'campfire' });
    else if (b.id === 'furnace') out.push({ x: b.x, z: b.z, kind: 'furnace' });
  }
  const s = st.story as { lanternLit?: boolean; sites?: { lantern?: { x: number; z: number } } } | undefined;
  if (s?.lanternLit && s.sites?.lantern) out.push({ x: s.sites.lantern.x, z: s.sites.lantern.z, kind: 'lantern' });
  return out;
}

/** A light for the wet-night effects: position, its ground, size, strength; omni (no wall normal). */
export type NightLight = { x: number; y: number; z: number; nx: 0; nz: 0; w: number; g: number; k: number };

export function fireLight(f: FireSrc, ground: number): NightLight {
  const d = NL[f.kind];
  return { x: f.x, y: ground + d.h, z: f.z, nx: 0, nz: 0, w: d.w, g: ground, k: d.k };
}

/** The nearest lights first, at most NL.maxLights, within NL.nearM of (cx, cz). */
export function nearest<T extends { x: number; z: number }>(list: readonly T[], cx: number, cz: number): T[] {
  return list
    .map((l) => [l, Math.hypot(l.x - cx, l.z - cz)] as const)
    .filter(([, d]) => d <= NL.nearM)
    .sort((a, b) => a[1] - b[1])
    .slice(0, NL.maxLights)
    .map(([l]) => l);
}
