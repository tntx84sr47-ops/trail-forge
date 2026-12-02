import * as THREE from 'three';

/**
 * R5 atmosphere: height-dependent exponential fog + a soft additive glow around the campfire.
 * Everything here is switched off by `atmosphere.heightFog.value = 0` / `setFireGlow(false)` (Low graphics).
 */
export const atmosphere = {
  /** 1 = valley mist + cooler haze with altitude, 0 = the stock FogExp2 look. */
  heightFog: { value: 0 },
};

let installed = false;

/** Patch three's fog chunks once. Materials that never receive the uniform keep the stock look (uniform stays 0). */
export function installHeightFog(): void {
  if (installed) return;
  installed = true;
  THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogH;
#endif`;
  THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogH = (transpose(mat3(viewMatrix)) * mvPosition.xyz).y + cameraPosition.y;
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float tfHeightFog;
  varying float vFogDepth;
  varying float vFogH;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float tfValley = 1.0 + tfHeightFog * 1.3 * exp(-max(vFogH - 5.0, 0.0) * 0.085);
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * tfValley );
    vec3 tfFog = mix(fogColor, fogColor * vec3(0.84, 0.94, 1.1), tfHeightFog * smoothstep(10.0, 42.0, vFogH));
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    vec3 tfFog = fogColor;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, tfFog, fogFactor );
#endif`;
  const proto = THREE.Material.prototype as unknown as { onBeforeCompile: (shader: { uniforms: Record<string, unknown> }) => void };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (shader) {
    shader.uniforms.tfHeightFog = atmosphere.heightFog;
    prev?.call(this, shader);
  };
}

let glowEl: HTMLDivElement | null = null;

/**
 * Soft campfire glow as a screen-space radial gradient (zero draw calls, zero scene objects).
 * Placed just above the canvas and below the HUD; hidden on Low graphics.
 */
export function updateFireGlow(
  canvas: HTMLElement,
  on: boolean,
  strength: number,
  flicker: number,
  screen: { x: number; y: number; scale: number } | null,
): void {
  if (!glowEl) {
    glowEl = document.createElement('div');
    glowEl.id = 'fire-glow';
    glowEl.setAttribute('aria-hidden', 'true');
    canvas.insertAdjacentElement('afterend', glowEl);
  }
  const show = on && !!screen;
  if (!show || !screen) {
    glowEl.style.display = 'none';
    return;
  }
  const r = Math.max(40, Math.min(230, 150 * screen.scale));
  glowEl.style.display = 'block';
  glowEl.style.opacity = String(Math.min(1, (0.25 + 0.6 * strength) * flicker));
  glowEl.style.width = glowEl.style.height = `${r * 2}px`;
  glowEl.style.transform = `translate(${screen.x - r}px, ${screen.y - r}px)`;
}

export function fireGlowVisible(): boolean {
  return !!glowEl && glowEl.style.display !== 'none';
}

export interface TimeGrade {
  /** 0 day … 1 deep night */
  night: number;
  /** golden-hour weight (dawn and dusk) */
  gold: number;
  /** dawn only: thin morning mist */
  dawn: number;
  /** multiplier on the tone-mapping exposure: the night is lifted so children can still see */
  exposure: number;
  /** 0..1 overcast: rain / storm / fog desaturate the picture */
  gloom: number;
}

const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pure curve of the day: same sun elevation as sky.ts (day = max(0, sin((t-.25)·2π))). */
export function timeGrade(timeOfDay: number, weather: string): TimeGrade {
  const day = Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));
  const night = 1 - sm(0.0, 0.18, day);
  const gold = sm(0.02, 0.12, day) * (1 - sm(0.2, 0.42, day));
  const dawn = timeOfDay < 0.5 ? gold : 0;
  const gloom = weather === 'storm' ? 1 : weather === 'rain' ? 0.65 : weather === 'fog' ? 0.4 : 0;
  return { night, gold, dawn, exposure: 1 + 0.32 * night + 0.06 * gloom, gloom };
}

let gradeEl: HTMLDivElement | null = null;
let gradeKey = '';

/**
 * Colour grade as one full-screen tint + soft vignette above the canvas (no extra render pass, no draw call).
 * Cool and lifted at night, warm at golden hour, flat grey-blue under rain clouds.
 */
export function updateGrade(canvas: HTMLElement, on: boolean, g: TimeGrade): void {
  if (!gradeEl) {
    gradeEl = document.createElement('div');
    gradeEl.id = 'tf-grade';
    gradeEl.setAttribute('aria-hidden', 'true');
    canvas.insertAdjacentElement('afterend', gradeEl);
  }
  if (!on) {
    gradeEl.style.display = 'none';
    gradeKey = '';
    return;
  }
  const n = g.night;
  const r = Math.round(255 * g.gold * (1 - n) + 70 * n + 118 * g.gloom * (1 - n));
  const gr = Math.round(150 * g.gold * (1 - n) + 105 * n + 126 * g.gloom * (1 - n));
  const b = Math.round(70 * g.gold * (1 - n) + 205 * n + 140 * g.gloom * (1 - n));
  const a = Math.min(0.28, 0.12 * g.gold + 0.15 * n + 0.24 * g.gloom);
  const v = 0.12 + 0.12 * n + 0.08 * g.gloom;
  const key = `${r},${gr},${b},${a.toFixed(2)},${v.toFixed(2)}`;
  if (key === gradeKey) return;
  gradeKey = key;
  gradeEl.style.display = 'block';
  gradeEl.style.background = `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(8,10,24,${v.toFixed(2)}) 100%), rgba(${r},${gr},${b},${a.toFixed(2)})`;
}

let sunGlowEl: HTMLDivElement | null = null;

/**
 * Phone "bloom" on High: a screen-blended glow around the sun (or the moon at night) when it is in view.
 * One CSS element, no render target.
 */
export function updateSunGlow(
  canvas: HTMLElement,
  on: boolean,
  screen: { x: number; y: number } | null,
  strength: number,
  night: number,
): void {
  if (!sunGlowEl) {
    sunGlowEl = document.createElement('div');
    sunGlowEl.id = 'sun-glow';
    sunGlowEl.setAttribute('aria-hidden', 'true');
    canvas.insertAdjacentElement('afterend', sunGlowEl);
  }
  if (!on || !screen || strength < 0.02) {
    sunGlowEl.style.display = 'none';
    return;
  }
  const size = Math.round(Math.max(window.innerWidth, window.innerHeight) * (night > 0.5 ? 0.35 : 0.8));
  sunGlowEl.style.display = 'block';
  sunGlowEl.style.opacity = String(Math.min(1, strength).toFixed(2));
  sunGlowEl.style.width = sunGlowEl.style.height = `${size}px`;
  sunGlowEl.style.transform = `translate(${screen.x - size / 2}px, ${screen.y - size / 2}px)`;
  sunGlowEl.dataset.night = night > 0.5 ? '1' : '0';
}

export function gradeState(): { grade: boolean; sunGlow: boolean } {
  return { grade: !!gradeEl && gradeEl.style.display !== 'none', sunGlow: !!sunGlowEl && sunGlowEl.style.display !== 'none' };
}
