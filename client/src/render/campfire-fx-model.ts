/**
 * GFX-CAMPFIRE-FX (LIVEOPS) — pure numbers of the home campfire effect, no `three` import, so root tests can
 * read them. The shaders in campfire-fx.ts mirror `emberAt` / `smokeAt` exactly (same constants), and the
 * tests pin the behaviour: embers rise and die above the flame, smoke rises, grows and fades, nothing pops.
 */

/** Flame tongues: [x offset m, width m, height m, seed]. Drawn as camera-facing (around Y) cards in ONE draw call. */
export const FLAME_CARDS: readonly (readonly [number, number, number, number])[] = [
  [0, 1.05, 1.35, 0.11], // body
  [-0.2, 0.62, 0.95, 0.47], // left tongue
  [0.22, 0.58, 1.05, 0.83], // right tongue
  [0.02, 0.46, 0.72, 0.93], // hot core: highest seed = hottest colour (heat × (0.75 + 0.5·seed))
];
export const EMBER_COUNT = 42;
export const SMOKE_COUNT = 16;
/** Draw objects of the fire (stone ring not counted): old cone + 4 smoke spheres = 5; new flame cards + embers + smoke + char logs = 4. */
export const OLD_DRAWS = 5;
export const NEW_DRAWS = 4;

/** Deterministic seeds (mulberry32), 4 per particle in [0,1). Same seeds every session → stable look in shots. */
export function particleSeeds(count: number, salt: number): Float32Array {
  let a = (0x9e3779b9 ^ salt) >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = new Float32Array(count * 4);
  for (let i = 0; i < out.length; i++) out[i] = rnd();
  return out;
}

const fract = (x: number) => x - Math.floor(x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ember i at time t (s): local position above the fire pit and its alpha. Mirrors EMBER_VERT. */
export function emberAt(s: ArrayLike<number>, i: number, t: number): { life: number; x: number; y: number; z: number; alpha: number } {
  const sx = s[i * 4]!, sy = s[i * 4 + 1]!, sz = s[i * 4 + 2]!, sw = s[i * 4 + 3]!;
  const life = fract(t * (0.28 + sy * 0.22) + sx);
  const ang = sz * 6.2832 + t * (0.6 + sw);
  const r = 0.06 + 0.2 * sw + life * 0.3;
  const x = Math.cos(ang) * r * 0.6 + Math.sin(t * 1.3 + sz * 9) * 0.15 * life;
  const y = 0.3 + life * (1.6 + sy * 1.4);
  const z = Math.sin(ang) * r * 0.6;
  const alpha = (1 - life) * smoothstep(0, 0.08, life); // blink factor (0.6..1) left out: shader-only sparkle
  return { life, x, y, z, alpha };
}

/** Smoke puff i at time t (s): height, size (m) and alpha. Mirrors SMOKE_VERT (without the wind drift). */
export function smokeAt(s: ArrayLike<number>, i: number, t: number): { life: number; y: number; size: number; alpha: number } {
  const sx = s[i * 4]!, sy = s[i * 4 + 1]!;
  const life = fract(t * (0.085 + sy * 0.05) + sx);
  const y = 1.05 + life * 3.8;
  const size = 0.4 + life * 1.7;
  const alpha = smoothstep(0, 0.18, life) * (1 - life) * (1 - life);
  return { life, y, size, alpha };
}

/** Smoke brightness from the sun's intensity (sky.ts: ~2.55 noon, 0.7 moon): grey by day, dark at night. */
export function smokeLight(sunIntensity: number): number {
  return Math.min(1, Math.max(0.12, (sunIntensity - 0.5) / 2));
}

/** `?firefx=0` brings back the old cone + spheres (A/B and a safety switch). */
export function fireFxOff(search: string): boolean {
  return /[?&]firefx=0(&|$)/.test(search);
}

/**
 * GFX-BUILT-FIRE: a campfire the family builds (data/buildables.json size [1, 0.4, 1]; world/builds.ts centres the
 * mesh, so the ground is at -h/2 = -0.2 and the crossed logs top out at +0.08). The fire sits on the logs at 0.6 scale
 * (0.81 m flame) and keeps habitat plants 0.7 m away.
 */
export const BUILT_FIRE = { scale: 0.6, y: -0.08, keepOut: 0.7 } as const;
