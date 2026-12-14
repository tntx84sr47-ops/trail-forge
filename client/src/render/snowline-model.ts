/**
 * GFX-SNOWLINE — pure rules (no three.js): where the snow on the high ridge starts, how the line moves with the weather, and
 * the GLSL that three's light chunk gets (render/snowline.ts installs it).
 *
 * The v2 ridge (data/world-map.json, region `ridge`, around (-650, -490)) tops out at ~200 m (camp ~8 m). Real mountains keep
 * snow above a line that moves: rain in the valley falls as fresh snow up high (the line drops fast), sun melts it back slowly,
 * and at night it stays put and a thin frost forms just below it. The snow sits only on up-facing surfaces (flat ground, rock
 * tops, tree crowns, roofs) and slides off steep cliffs; its edge is broken up by noise so it never reads as a contour line.
 * People and horses (skinned meshes) never get it.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

/** World-height bounds of the line (metres). The peaks (~196–202 m) stay white even at its highest. */
export const LINE_FRESH = 132; // after rain / a storm: fresh snow reaches down the upper slopes
export const LINE_MELT = 172; // after a long sunny day
export const LINE_START = 158; // a fresh page: somewhere in between
/** Time constants (seconds): snow falls in about a minute, melts over tens of minutes of sun. */
export const TAU_FALL = 45;
export const TAU_MELT = 900;
/** Half width of the soft edge band and how far the noise pushes it (metres). */
export const EDGE = 7;
export const RAGGED = 11;
/** Frost fringe below the line at night (metres). */
export const FROST_DEPTH = 16;
/** Below line - LOW_REACH nothing can be white (edge + frost fringe + noise): the shader skips the cover maths there. */
export const LOW_REACH = EDGE + FROST_DEPTH + RAGGED;
/** Snow-noise cells per metre (blobs ~25 m). */
export const SNOW_SCALE = 0.04;

export const snowOn = (search: string): boolean => new URLSearchParams(search).get('snow') !== '0';

/** Sun height factor exactly as sky.ts computes it (0 at night, 1 at noon). */
export const dayFactor = (timeOfDay: number): number => Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));

/** Move the line one step: down toward LINE_FRESH while it rains, up toward LINE_MELT in the sun, held at night and in fog. */
export function stepLine(line: number, weather: string, timeOfDay: number, dt: number): number {
  const t = Math.max(0, Math.min(dt, 1));
  let next = line;
  if (weather === 'rain' || weather === 'storm') {
    const tau = weather === 'storm' ? TAU_FALL * 0.6 : TAU_FALL;
    next = LINE_FRESH + (line - LINE_FRESH) * Math.exp(-t / tau);
  } else if (weather !== 'fog') {
    const sun = dayFactor(timeOfDay);
    if (sun > 0.05) next = LINE_MELT + (line - LINE_MELT) * Math.exp((-t * sun) / TAU_MELT);
  }
  return Math.max(LINE_FRESH, Math.min(LINE_MELT, next));
}

/** Frost amount 0..1: full at night, none from mid-morning; eased so dawn and dusk blend. */
export function frostTarget(timeOfDay: number): number {
  const sun = dayFactor(timeOfDay);
  return Math.max(0, Math.min(1, 1 - sun / 0.35));
}
export function easeFrost(cur: number, target: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-Math.max(0, dt) / 20));
}

/** Value noise in [0,1] — the JS twin of the GLSL below (used by the tests). */
export function hash(x: number, y: number): number {
  const s = Math.sin(x * 157.31 + y * 113.97) * 43758.5453;
  return s - Math.floor(s);
}
export function vnoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * ux;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * ux;
  return a + (b - a) * uy;
}
const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Snow cover 0..1 at a world point with an up-component `up` (world normal y) — mirrors tfSnowCover in the GLSL. */
export function coverAt(x: number, y: number, z: number, up: number, line: number, frost: number): number {
  const n = vnoise(x * SNOW_SCALE, z * SNOW_SCALE) * 0.7 + vnoise(x * SNOW_SCALE * 3.1 + 7.7, z * SNOW_SCALE * 3.1 + 2.3) * 0.3;
  const h = y + (n - 0.5) * 2 * RAGGED;
  const flat = smoothstep(0.5, 0.82, up);
  const snow = smoothstep(line - EDGE, line + EDGE, h);
  const rime = 0.42 * frost * smoothstep(line - EDGE - FROST_DEPTH, line - EDGE, h);
  return flat * Math.max(snow, rime);
}

/** Marker so the chunk is patched once. */
export const MARK = 'TF_SNOWLINE';

/** Global-scope GLSL appended to three's lights_pars_begin. tfSnow = (line m, frost 0..1, unused, on 0/1). */
export function snowParsGlsl(): string {
  const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  return /* glsl */ `
// ${MARK} (GFX-SNOWLINE)
uniform vec4 tfSnow;
float tfSnowHash( vec2 p ) { return fract( sin( p.x * 157.31 + p.y * 113.97 ) * 43758.5453 ); }
float tfSnowNoise( vec2 p ) {
  vec2 i = floor( p ); vec2 f = fract( p ); vec2 u = f * f * ( 3.0 - 2.0 * f );
  float a = mix( tfSnowHash( i ), tfSnowHash( i + vec2( 1.0, 0.0 ) ), u.x );
  float b = mix( tfSnowHash( i + vec2( 0.0, 1.0 ) ), tfSnowHash( i + vec2( 1.0, 1.0 ) ), u.x );
  return mix( a, b, u.y );
}
float tfSnowCover( vec3 wp, float up ) {
  vec2 p = wp.xz * ${f(SNOW_SCALE)};
  float n = tfSnowNoise( p ) * 0.7 + tfSnowNoise( p * 3.1 + vec2( 7.7, 2.3 ) ) * 0.3;
  float h = wp.y + ( n - 0.5 ) * ${f(2 * RAGGED)};
  float tfFlat = smoothstep( 0.5, 0.82, up );
  float tfS = smoothstep( tfSnow.x - ${f(EDGE)}, tfSnow.x + ${f(EDGE)}, h );
  float tfRime = 0.42 * tfSnow.y * smoothstep( tfSnow.x - ${f(EDGE + FROST_DEPTH)}, tfSnow.x - ${f(EDGE)}, h );
  return tfFlat * max( tfS, tfRime );
}
`;
}

/** Snow albedo (linear) and roughness: old, wind-packed snow — bright but not paper white, so ACES keeps some shape in it. */
export const SNOW_RGB = [0.8, 0.83, 0.88] as const;
export const SNOW_ROUGH = 0.78;

/** The three chunk text this relies on (three r187: the physical diffuse BRDF reads `diffuseContribution`, the specular F0 `specularColorBlended`). */
export function fieldsOk(lightsBegin: string, physicalFragment: string): boolean {
  return lightsBegin.includes('vec3 geometryNormal = normal;') &&
    physicalFragment.includes('material.diffuseContribution =') && physicalFragment.includes('material.specularColorBlended =');
}

/** Prepended to three's lights_fragment_begin (before any light is summed): turns the material toward snow. */
export function snowFragGlsl(): string {
  const [r, g, b] = SNOW_RGB;
  const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  return /* glsl */ `// ${MARK}
#ifndef USE_SKINNING
if ( tfSnow.w > 0.5 ) {
  mat3 tfSnowInv = transpose( mat3( viewMatrix ) );
  vec3 tfSnowWorld = cameraPosition + tfSnowInv * ( - vViewPosition );
  float tfSnowK = tfSnowWorld.y < tfSnow.x - ${f(LOW_REACH)} ? 0.0 : tfSnowCover( tfSnowWorld, ( tfSnowInv * normalize( normal ) ).y );
  if ( tfSnowK > 0.001 ) {
    material.diffuseColor = mix( material.diffuseColor, vec3( ${r}, ${g}, ${b} ), tfSnowK );
    #ifdef STANDARD
    material.diffuseContribution = mix( material.diffuseContribution, vec3( ${r}, ${g}, ${b} ), tfSnowK ); // three r187+: the diffuse BRDF reads this
    material.roughness = mix( material.roughness, ${SNOW_ROUGH}, tfSnowK );
    material.specularColorBlended = mix( material.specularColorBlended, vec3( 0.04 ), tfSnowK );
    #endif
  }
}
#endif
`;
}
