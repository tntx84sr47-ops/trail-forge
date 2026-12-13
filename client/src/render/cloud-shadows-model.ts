/**
 * GFX-5 cloud shadows — pure rules (no three.js): how much of the land lies under cloud shade, how dark the shade is, how
 * fast it drifts, and the GLSL that three's light chunks get (render/cloud-shadows.ts installs it).
 *
 * The shade multiplies only the SUN's direct light (directional light 0 = the shadow caster), so ambient / sky / fill light
 * stay: a patch of cloud shade looks like a real cloud passing — cooler and flatter, never black. None at night.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

/** Cloud cells per metre (one blob ≈ 60–90 m across). */
export const CLOUD_SCALE = 0.012;
/** The noise lattice repeats every PERIOD cells: offsets wrap there without a jump. */
export const PERIOD = 289;

export interface CloudParams {
  /** fraction of the ground under a cloud, 0..1 */
  cover: number;
  /** how much of the sun a cloud takes away, 0..1 */
  strength: number;
}

const BY_WEATHER: Record<Weather, CloudParams> = {
  clear: { cover: 0.42, strength: 0.62 },
  rain: { cover: 0.72, strength: 0.6 },
  storm: { cover: 0.85, strength: 0.62 },
  fog: { cover: 0.5, strength: 0.2 }, // the fog already flattens the light
};

export const cloudsOn = (search: string): boolean => new URLSearchParams(search).get('clouds') !== '0';

/** Sun height factor exactly as sky.ts computes it (0 at night, 1 at noon). */
export const dayFactor = (timeOfDay: number): number => Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));

/** Target cover/strength for the weather and the time of day: strength fades out as the sun goes down. */
export function cloudTarget(weather: string, timeOfDay: number): CloudParams {
  const w = BY_WEATHER[(weather in BY_WEATHER ? weather : 'clear') as Weather];
  const day = dayFactor(timeOfDay);
  const sunK = Math.min(1, Math.max(0, (day - 0.08) / 0.25)); // low sun: long soft light, clouds read less
  return { cover: w.cover, strength: w.strength * sunK };
}

/** Ease current params toward the target (weather changes roll in over ~10 s, not in one frame). */
export function easeParams(cur: CloudParams, target: CloudParams, dt: number): CloudParams {
  const k = 1 - Math.exp(-Math.max(0, dt) / 4);
  return { cover: cur.cover + (target.cover - cur.cover) * k, strength: cur.strength + (target.strength - cur.strength) * k };
}

/** Drift in metres per second: wind blows along +x (state.wind), a slow sideways component keeps it from looking like a belt. */
export const driftSpeed = (wind: number): { x: number; z: number } => ({ x: 1.6 + 6 * Math.max(0, wind), z: 0.45 });

/** Advance the offset (in noise cells) and wrap it at PERIOD so highp floats stay small. */
export function advance(off: { x: number; y: number }, wind: number, dt: number): { x: number; y: number } {
  const v = driftSpeed(wind);
  const wrap = (a: number) => ((a % PERIOD) + PERIOD) % PERIOD;
  // the texture moves with the wind: the sample point moves against it
  return { x: wrap(off.x - v.x * dt * CLOUD_SCALE), y: wrap(off.y - v.z * dt * CLOUD_SCALE) };
}

/** Value noise in [0,1] with a PERIOD lattice — the JS twin of the GLSL below (used by the tests). */
export function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function vnoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const m = (a: number) => ((a % PERIOD) + PERIOD) % PERIOD;
  const h = (a: number, b: number) => hash(m(a), m(b));
  const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * ux;
  const b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * ux;
  return a + (b - a) * uy;
}
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Sun multiplier at world (x, z): 1 = full sun, 1 - strength = deep under a cloud. */
export function shadeAt(x: number, z: number, off: { x: number; y: number }, p: CloudParams): number {
  if (p.strength <= 0.001) return 1;
  const px = x * CLOUD_SCALE + off.x, pz = z * CLOUD_SCALE + off.y;
  const n = vnoise(px, pz) * 0.65 + vnoise(px * 2.7 + 5.2, pz * 2.7 + 1.3) * 0.35;
  const c = smoothstep(1 - p.cover, 1 - p.cover + 0.22, n);
  return 1 - p.strength * c;
}

/** Marker so the chunk is patched once. */
export const MARK = 'TF_CLOUD_SHADOWS';

/** Global-scope GLSL appended to three's lights_pars_begin. tfCloud = (offset x, offset z, cover, strength). */
export function cloudParsGlsl(): string {
  const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  return /* glsl */ `
// ${MARK} (GFX-5)
uniform vec4 tfCloud;
float tfCloudHash( vec2 p ) { return fract( sin( p.x * 127.1 + p.y * 311.7 ) * 43758.5453 ); }
float tfCloudNoise( vec2 p ) {
  vec2 i = floor( p ); vec2 f = fract( p ); vec2 u = f * f * ( 3.0 - 2.0 * f );
  vec2 i0 = mod( i, ${f(PERIOD)} ); vec2 i1 = mod( i + 1.0, ${f(PERIOD)} );
  float a = mix( tfCloudHash( i0 ), tfCloudHash( vec2( i1.x, i0.y ) ), u.x );
  float b = mix( tfCloudHash( vec2( i0.x, i1.y ) ), tfCloudHash( i1 ), u.x );
  return mix( a, b, u.y );
}
float tfCloudShade( vec3 wp ) {
  if ( tfCloud.w <= 0.001 ) return 1.0;
  vec2 p = wp.xz * ${f(CLOUD_SCALE)} + tfCloud.xy;
  float n = tfCloudNoise( p ) * 0.65 + tfCloudNoise( p * 2.7 + vec2( 5.2, 1.3 ) ) * 0.35;
  float c = smoothstep( 1.0 - tfCloud.z, 1.0 - tfCloud.z + 0.22, n );
  return 1.0 - tfCloud.w * c;
}
`;
}

/** The anchor in lights_fragment_begin (start of the directional-light block) and what goes right after it. */
export const DIR_ANCHOR = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
export const WORLD_POS_GLSL = '\n\tvec3 tfCloudWorld = cameraPosition + transpose( mat3( viewMatrix ) ) * geometryPosition; // ' + MARK;
/** Inside the unrolled loop, before RE_Direct: shade only light 0 (three sorts the shadow-casting sun first). */
export const SUN_ANCHOR = '\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
export const SUN_GLSL = '\t\t#if UNROLLED_LOOP_INDEX == 0\n\t\tdirectLight.color *= tfCloudShade( tfCloudWorld );\n\t\t#endif\n';
