/**
 * GFX-WINDOWSPILL (LIVEOPS) — «light from the windows»: the rules, pure (no three.js; windowspill.ts and the tests
 * use them). A lit window at night glows past its frame (a soft halo, wider in rain and fog where the air scatters)
 * and throws a warm patch of light onto the ground in front of it — a widening trapezoid that fades with distance,
 * brighter and crisper on wet ground. The panes are read from the window mesh itself; the strength from the window
 * material's own emissiveIntensity (village-meshes.ts sets .04 by day up to .84 at night).
 */

export const WS2 = {
  /** window material: emissive by day / full night (village-meshes.ts WIN) */
  dayE: 0.04,
  nightE: 0.84,
  /** halo: size × pane width, extra in rain / fog, peak opacity */
  halo: 2.4,
  haloWet: 0.9,
  haloA: 0.55,
  /** ground patch: starts this far out from the wall (m), length (m), width at the wall / at the far end (× pane width) */
  patchFrom: 0.15,
  patchLen: 2.6,
  patchW0: 1.3,
  patchW1: 2.6,
  patchA: 0.5,
  /** wet ground brightens the patch */
  wetGain: 0.6,
  /** reach (m) and cap */
  nearM: 60,
  maxPanes: 600,
  /** a pane: thinner than this (m) in its thin axis, at least this big (m) in the others */
  thin: 0.25,
  minPane: 0.25,
} as const;

export function windowspillOff(search: string): boolean {
  return /[?&]windowspill=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how lit the windows are, from the window material's own emissiveIntensity. */
export function litK(emissiveIntensity: number): number {
  return smooth(0.1, 1, clamp01((emissiveIntensity - WS2.dayE) / (WS2.nightE - WS2.dayE)));
}

/** Is this the lit-window material? A dark glass with a warm emissive. */
export function isWindowMat(color: [number, number, number], emissive: [number, number, number]): boolean {
  const lum = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
  return lum < 0.3 && emissive[0] > 0.7 && emissive[1] > 0.45 && emissive[0] >= emissive[2];
}

/** Halo size factor: the air scatters more in rain and fog. */
export function haloScale(rain: number, fog: boolean): number {
  return 1 + WS2.haloWet * Math.max(clamp01(rain), fog ? 1 : 0);
}

/** Ground patch brightness factor: wet ground reflects more. */
export function patchGain(wet: number): number {
  return 1 + WS2.wetGain * clamp01(wet);
}

export type Pane = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number };

/**
 * The panes of a merged window geometry (positions in the mesh's own frame, xyz triplets; a merge of boxes, 24
 * vertices each when indexed, 36 when not — `chunk`):
 * each box's centre and size; its thin horizontal axis is the wall normal, pointing away from the building centre
 * (cx, cz). Boxes that are not thin, or too small, are skipped.
 */
export function panesOf(pos: ArrayLike<number>, cx: number, cz: number, chunk = 24): Pane[] {
  const out: Pane[] = [];
  const n = Math.floor(pos.length / 3);
  if (n % chunk !== 0) return out;
  for (let b = 0; b < n; b += chunk) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = b; i < b + chunk; i++) {
      const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    const dx = x1 - x0, dz = z1 - z0, h = y1 - y0;
    const px = (x0 + x1) / 2, py = (y0 + y1) / 2, pz = (z0 + z1) / 2;
    if (h < WS2.minPane) continue;
    if (dx <= dz && dx < WS2.thin && dz >= WS2.minPane) out.push({ x: px, y: py, z: pz, nx: px >= cx ? 1 : -1, nz: 0, w: dz, h });
    else if (dz < dx && dz < WS2.thin && dx >= WS2.minPane) out.push({ x: px, y: py, z: pz, nx: 0, nz: pz >= cz ? 1 : -1, w: dx, h });
  }
  return out;
}

/** Ground patch brightness at `along` m out from the wall and `across` (−1..1 of its half width): fades out and to the sides. */
export function patchI(along: number, across: number): number {
  const t = clamp01(along / WS2.patchLen);
  return (1 - t) ** 1.6 * (1 - smooth(0.55, 1, Math.abs(across)));
}
