/**
 * GFX-RAINBOW — pure rules (no three.js): where a rainbow stands in the sky, when it can be seen and how its bands are
 * coloured. render/rainbow.ts draws it.
 *
 * Optics: sunlight refracted and reflected once inside raindrops comes back at 40.5–42.4° from the anti-solar point
 * (the point straight opposite the sun, below the horizon while the sun is up): violet inside, red outside. Two inner
 * reflections give the faint secondary bow at 50–53.5° with the colours reversed. Inside the primary the sky is brighter;
 * between the bows it is darker (Alexander's band). The bow's top sits at (42° − sun elevation) above the horizon, so the
 * bow is only seen while the sun is lower than ~42°: mornings and evenings, never at noon, never at night.
 */

/** Primary bow: violet edge and red edge (deg from the anti-solar point). */
export const PRIMARY_IN = 40.5;
export const PRIMARY_OUT = 42.4;
/** Secondary bow: red edge and violet edge. */
export const SECONDARY_IN = 50.0;
export const SECONDARY_OUT = 53.5;
/** Secondary brightness relative to the primary (two reflections lose light). */
export const SECONDARY_GAIN = 0.43;
/** The band mesh spans these angles (deg). */
export const MESH_IN = 30;
export const MESH_OUT = 56;
/** Seconds the bow lingers after the game's rainbow timer ends (the shower moves off), and its fade-in time constant. */
export const LINGER_S = 40;
export const FADE_IN_S = 4;

export const rainbowOn = (search: string): boolean => new URLSearchParams(search).get('rainbow') !== '0';

/** Sun direction (unit vector) for a time of day exactly as sky.ts places its sun (before its y clamp and night swap). */
export function sunVec(timeOfDay: number): { x: number; y: number; z: number } {
  const a = (timeOfDay - 0.25) * Math.PI * 2;
  const x = Math.cos(a) * 180, y = Math.sin(a) * 180, z = Math.sin(a * 0.35) * 40;
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
}

/** Sun elevation in degrees. */
export const sunElevation = (timeOfDay: number): number => (Math.asin(sunVec(timeOfDay).y) * 180) / Math.PI;

/** 0..1 how much of the bow the sun allows: none below the horizon or above PRIMARY_OUT, full below ~34°. */
export function sunAllows(elevDeg: number): number {
  const rise = clamp01((elevDeg + 0.5) / 2.5); // the sun must be up (and not behind the horizon haze)
  const high = clamp01((PRIMARY_OUT - elevDeg) / 8); // the bow sinks below the horizon as the sun climbs
  return rise * high;
}

/**
 * Bow strength target from the game's rainbow timer (state.rainbowT, seconds left) and weather: up while the timer runs,
 * held for LINGER_S after it ends (fading over the last half), none in rain or a storm (no sun) or fog.
 */
export function stepAmount(cur: number, since: number, rainbowT: number, weather: string, dt: number): { amount: number; since: number } {
  const d = Math.max(0, dt);
  const blocked = weather === 'rain' || weather === 'storm' || weather === 'fog';
  const s = rainbowT > 0 ? 0 : since + d;
  let target = rainbowT > 0 ? 1 : s < LINGER_S ? Math.min(1, (LINGER_S - s) / (LINGER_S / 2)) : 0;
  if (blocked) target = 0;
  const k = target > cur ? 1 - Math.exp(-d / FADE_IN_S) : 1 - Math.exp(-d / 1.5);
  return { amount: cur + (target - cur) * k, since: s };
}

/** Where on the spectrum (0 violet .. 1 red) and how strongly (0..1) a ray `deg` from the anti-solar point is lit. */
export function bandAt(deg: number): { t: number; w: number } {
  const soft = 0.35;
  if (deg < PRIMARY_OUT + soft && deg > PRIMARY_IN - soft) {
    const t = clamp01((deg - PRIMARY_IN) / (PRIMARY_OUT - PRIMARY_IN));
    const w = edge(deg, PRIMARY_IN, PRIMARY_OUT, soft);
    return { t, w };
  }
  if (deg < SECONDARY_OUT + soft && deg > SECONDARY_IN - soft) {
    const t = 1 - clamp01((deg - SECONDARY_IN) / (SECONDARY_OUT - SECONDARY_IN));
    return { t, w: SECONDARY_GAIN * edge(deg, SECONDARY_IN, SECONDARY_OUT, soft) };
  }
  return { t: 0, w: 0 };
}

/** Extra light inside the primary bow (the bright disc), 0..1, fading toward the centre. */
export function insideGlow(deg: number): number {
  const k = clamp01((deg - MESH_IN) / (PRIMARY_IN - MESH_IN)); // 0 at the mesh's inner edge: no visible rim
  return deg >= PRIMARY_IN ? 0 : k * k * k;
}

/** Rough spectrum colour (linear RGB) for t (0 violet .. 1 red); the same curve as the GLSL below. */
export function spectrum(t: number): [number, number, number] {
  const r = clamp01(1.6 * t - 0.35) + clamp01(0.35 - 1.2 * t) * 0.9;
  const g = clamp01(1 - Math.abs(t - 0.5) * 2.6);
  const b = clamp01(1.25 - 2.2 * t);
  return [r, g, b];
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
function edge(deg: number, a: number, b: number, soft: number): number {
  return clamp01((deg - (a - soft)) / soft) * clamp01(((b + soft) - deg) / soft);
}

/** The same band rules for the fragment shader (degrees in, linear colour out). */
export const RAINBOW_GLSL = /* glsl */ `
  vec3 tfSpectrum(float t) {
    float r = clamp(1.6 * t - 0.35, 0.0, 1.0) + clamp(0.35 - 1.2 * t, 0.0, 1.0) * 0.9;
    float g = clamp(1.0 - abs(t - 0.5) * 2.6, 0.0, 1.0);
    float b = clamp(1.25 - 2.2 * t, 0.0, 1.0);
    return vec3(r, g, b);
  }
  float tfEdge(float d, float a, float b, float s) {
    return clamp((d - (a - s)) / s, 0.0, 1.0) * clamp(((b + s) - d) / s, 0.0, 1.0);
  }
  vec3 tfBow(float d) {
    float s = 0.35;
    float tp = clamp((d - ${PRIMARY_IN.toFixed(2)}) / ${(PRIMARY_OUT - PRIMARY_IN).toFixed(2)}, 0.0, 1.0);
    vec3 c = tfSpectrum(tp) * tfEdge(d, ${PRIMARY_IN.toFixed(2)}, ${PRIMARY_OUT.toFixed(2)}, s);
    float ts = 1.0 - clamp((d - ${SECONDARY_IN.toFixed(2)}) / ${(SECONDARY_OUT - SECONDARY_IN).toFixed(2)}, 0.0, 1.0);
    c += tfSpectrum(ts) * ${SECONDARY_GAIN.toFixed(2)} * tfEdge(d, ${SECONDARY_IN.toFixed(2)}, ${SECONDARY_OUT.toFixed(2)}, s);
    float k = clamp((d - ${MESH_IN.toFixed(1)}) / ${(PRIMARY_IN - MESH_IN).toFixed(2)}, 0.0, 1.0);
    float inside = d < ${PRIMARY_IN.toFixed(2)} ? k * k * k : 0.0;
    c = mix(c, vec3(dot(c, vec3(0.33))), 0.2); // real bows are a little washed out by the sky behind them
    c += vec3(0.9, 0.92, 0.95) * inside * 0.06;
    return c;
  }
`;
