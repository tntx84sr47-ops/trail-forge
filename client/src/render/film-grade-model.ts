/**
 * GFX-1 film grade — the pure model (no three.js), shared by the GLSL and the root tests.
 *
 * The phone never runs a ShaderPass (main.ts: composer off on mobileUa), so the only place every pixel passes through on
 * iPhone is three's tone mapping at the end of each material's fragment shader. The grade lives there: ACES first (as
 * before), then on the display-linear colour
 *   1. split tone: shadows lean cool teal (less red: purple shade turns green-blue, not violet), highlights lean warm (sunlit gold), by perceptual luma;
 *   2. vibrance: dull colours gain saturation, already-vivid ones barely move (no neon skin, no clipped flowers);
 *   3. a gentle S-curve in perceptual space for depth, faded out in the toe so night and shade stay readable for kids.
 * Zero extra passes, draw calls or triangles. `?grade=0` restores plain ACES.
 */
export const GRADE = {
  /** multiplier on deep shadows (r, g, b) */
  shadow: [0.93, 1.0, 1.035] as const,
  /** multiplier on bright highlights (r, g, b) */
  highlight: [1.07, 1.01, 0.89] as const,
  /** perceptual-luma band over which shadow → highlight tint blends */
  splitLo: 0.18,
  splitHi: 0.82,
  /** vibrance strength (0 = off) */
  vibrance: 0.32,
  /** S-curve strength (0 = off) and its toe guard (curve fades in over this perceptual band) */
  curve: 0.55,
  toeLo: 0.22,
  toeHi: 0.52,
} as const;

export const LUMA = [0.2126, 0.7152, 0.0722] as const;
type V3 = [number, number, number];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const luma = (c: readonly number[]) => LUMA[0] * c[0]! + LUMA[1] * c[1]! + LUMA[2] * c[2]!;

/** The grade on a display-linear colour in [0, 1] (what ACES returns). Mirrors GRADE_GLSL line by line. */
export function grade(rgb: readonly number[], p = GRADE): V3 {
  let c: V3 = [clamp01(rgb[0]!), clamp01(rgb[1]!), clamp01(rgb[2]!)];
  // 1. split tone
  const w = smooth(p.splitLo, p.splitHi, Math.sqrt(luma(c)));
  c = [0, 1, 2].map((i) => c[i]! * (p.shadow[i]! + (p.highlight[i]! - p.shadow[i]!) * w)) as V3;
  // 2. vibrance
  const sat = Math.max(...c) - Math.min(...c);
  const l = luma(c);
  const k = 1 + p.vibrance * (1 - sat);
  c = c.map((v) => l + (v - l) * k) as V3;
  // 3. S-curve in perceptual space with a toe guard
  c = c.map((v) => {
    const q = Math.sqrt(Math.max(v, 0));
    const s = q * q * (3 - 2 * q);
    const m = p.curve * smooth(p.toeLo, p.toeHi, q);
    const r = q + (s - q) * m;
    return clamp01(r * r);
  }) as V3;
  return c;
}

const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : String(x));
const v3 = (a: readonly number[]) => `vec3( ${a.map(f).join(', ')} )`;

/** GLSL for three's CustomToneMapping: ACES (three's own, with toneMappingExposure) then the grade above. */
export function gradeGlsl(p = GRADE): string {
  return `// TF_FILM_GRADE (client/src/render/film-grade-model.ts)
vec3 tfFilmGrade( vec3 c ) {
	const vec3 L = ${v3(LUMA)};
	c = clamp( c, 0.0, 1.0 );
	float w = smoothstep( ${f(p.splitLo)}, ${f(p.splitHi)}, sqrt( dot( c, L ) ) );
	c *= mix( ${v3(p.shadow)}, ${v3(p.highlight)}, w );
	float sat = max( c.r, max( c.g, c.b ) ) - min( c.r, min( c.g, c.b ) );
	float l = dot( c, L );
	c = vec3( l ) + ( c - vec3( l ) ) * ( 1.0 + ${f(p.vibrance)} * ( 1.0 - sat ) );
	vec3 q = sqrt( max( c, vec3( 0.0 ) ) );
	vec3 s = q * q * ( 3.0 - 2.0 * q );
	vec3 m = ${f(p.curve)} * smoothstep( vec3( ${f(p.toeLo)} ), vec3( ${f(p.toeHi)} ), q );
	q = q + ( s - q ) * m;
	return clamp( q * q, 0.0, 1.0 );
}
vec3 CustomToneMapping( vec3 color ) { return tfFilmGrade( ACESFilmicToneMapping( color ) ); }`;
}

/** Off with ?grade=0. */
export const filmGradeOn = (search: string): boolean => new URLSearchParams(search).get('grade') !== '0';

/**
 * GFX-2: how the #tf-grade time-of-day overlay (atmosphere.ts updateGrade) blends over the canvas while the grade is on.
 * With normal blending its flat rgba lifts every pixel toward the tint: at blue hour rgba(181,192,255,.28) turns the scene into
 * lavender fog (mean luma 61→93, contrast and saturation down). soft-light tints mid-tones and keeps blacks and highlights, so
 * the golden / blue-hour / night mood stays without the haze. '' = leave the overlay as it is (?gradeblend=0 or ?grade=0).
 */
export function gradeBlendMode(search: string): '' | 'soft-light' {
  const q = new URLSearchParams(search);
  return q.get('grade') === '0' || q.get('gradeblend') === '0' ? '' : 'soft-light';
}

/** The CSS injected for the overlay blend (one rule, no layout change). */
export const gradeBlendCss = (mode: string): string => (mode ? `#tf-grade{mix-blend-mode:${mode}}` : '');
