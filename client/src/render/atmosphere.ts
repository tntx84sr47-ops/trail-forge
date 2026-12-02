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
