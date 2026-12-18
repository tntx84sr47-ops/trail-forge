/**
 * GFX-RIVERMIRROR (LIVEOPS) — «the rivers mirror their banks»: the rules, pure (no three.js; rivermirror.ts and the tests
 * use them).
 * A river is a long, narrow mirror: its own banks, the trees leaning over it and the bridges fill most of what it
 * reflects, the sky only a strip down the middle. Unlike the still lake the current breaks the image: the fast middle
 * shakes it into streaks that run downstream, while the slow water by the banks keeps it clearer.
 * The river surface falls along its course, so heights are absolute and every pixel marches from its own height.
 * The bake (render/bake-target.ts) follows the player, because rivers are long.
 */

export const RM = {
  /** bake: half-size (m), texels, camera above / depth below the player's height */
  half: 200,
  res: 320,
  above: 220,
  below: 160,
  /** re-centre once the player has moved this far from the bake's centre (m), else re-bake every rebakeS (s) */
  moveM: 110,
  rebakeS: 90,
  bakeDay: 0.75,
  /** only when a river is this close to the player (m) */
  nearM: 180,
  /** march: steps, reach (m), spacing (i/N)^pow — dense near: the banks are close */
  steps: 18,
  maxS: 220,
  pow: 1.8,
  /** normal tilt: still water by the banks, the current in the middle, the wind and rain on top */
  tiltBank: 0.012,
  tiltFlow: 0.05,
  tiltStr: 0.03,
  tiltRain: 0.08,
  footM: 30,
  /** the soft edge of the mirrored skyline (rise per metre) */
  edge: 0.005,
  /** the foam line at the banks keeps its own white (|edge| beyond this) */
  foamEdge: 0.78,
  fresAdd: 0.03,
  gain: 0.85,
  farLo: 260,
  farHi: 420,
} as const;

export function rivermirrorOff(search: string): boolean {
  return /[?&]rivermirror=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function marchDistR(i: number): number {
  return RM.maxS * Math.pow(i / RM.steps, RM.pow);
}

/** Normal tilt at `centre` (0 at the bank, 1 mid-river) for the wind (0..1) and rain (0..1). */
export function flowTilt(centre: number, str: number, rain: number): number {
  return RM.tiltBank + RM.tiltFlow * clamp01(centre) + RM.tiltStr * clamp01(str) + RM.tiltRain * clamp01(rain);
}

/** Whether to (re-)bake now. */
export function wantBake(o: { distToRiver: number; day: number; weather: string; sinceBake: number; baked: boolean; moved: number }): boolean {
  if (o.distToRiver > RM.nearM || o.day < RM.bakeDay || o.weather !== 'clear') return false;
  return !o.baked || o.moved > RM.moveM || o.sinceBake >= RM.rebakeS;
}

/** A pixel reflects only when the bake covers its whole march, else it would fall off the bake's edge. */
export function insideBake(x: number, z: number, minX: number, minZ: number, size: number): number {
  const m = Math.min(x - minX, z - minZ, minX + size - x, minZ + size - z);
  return clamp01((m - 10) / 40);
}

/**
 * CPU twin of the march: from (px, pz) at water height `y` along the unit horizontal (dx, dz), rise `tanE` per metre,
 * over absolute heights `heightAt` (NaN outside). {s, cover} or null, as GFX-SHOREMIRROR's trace.
 */
export function traceR(heightAt: (x: number, z: number) => number, px: number, pz: number, y: number, dx: number, dz: number, tanE: number, w = RM.edge): { s: number; cover: number } | null {
  let prevS = 0;
  let prevDiff = -1e-3;
  let best = -1e3;
  let bestS = -1;
  const sm = (x: number) => { const t = clamp01((x + w) / (2 * w)); return t * t * (3 - 2 * t); };
  for (let i = 1; i <= RM.steps; i++) {
    const s = marchDistR(i);
    const h0 = heightAt(px + dx * s, pz + dz * s);
    if (Number.isNaN(h0)) break;
    const h = h0 - y;
    if (h / s > best) { best = h / s; bestS = s; }
    const diff = h - s * tanE;
    if (diff > 0) return { s: prevS + (s - prevS) * (prevDiff / (prevDiff - diff)), cover: sm(best - tanE) };
    prevS = s;
    prevDiff = diff;
  }
  if (bestS < 0) return null;
  const cover = sm(best - tanE);
  return cover > 0 ? { s: bestS, cover } : null;
}

/** The march in GLSL; the caller defines `rmH(q)`: the height above this pixel's water (< −500 outside the bake). */
export const RIVERMIRROR_GLSL = /* glsl */ `
vec2 rmTrace(vec2 p, vec2 hd, float tanE, float w){
  float prevS = 0.;
  float prevDiff = -1e-3;
  float best = -1e3;
  float bestS = -1.;
  for (int i = 1; i <= ${RM.steps}; i++){
    float s = ${RM.maxS.toFixed(1)}*pow(float(i)/${RM.steps.toFixed(1)}, ${RM.pow.toFixed(2)});
    float h = rmH(p + hd*s);
    if (h < -500.) break;
    if (h/s > best) { best = h/s; bestS = s; }
    float diff = h - s*tanE;
    if (diff > 0.) return vec2(prevS + (s - prevS)*(prevDiff/(prevDiff - diff)), smoothstep(-w, w, best - tanE));
    prevS = s;
    prevDiff = diff;
  }
  return bestS < 0. ? vec2(-1., 0.) : vec2(bestS, smoothstep(-w, w, best - tanE));
}`;
