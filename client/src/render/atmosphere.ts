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

let glowTex: THREE.CanvasTexture | null = null;
function glowTexture(): THREE.CanvasTexture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,214,140,1)');
  grd.addColorStop(0.25, 'rgba(255,160,70,0.55)');
  grd.addColorStop(0.6, 'rgba(255,110,30,0.16)');
  grd.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** Soft halo + a flat light pool on the ground around the fire; returns the group (hidden on Low). */
export function ensureFireGlow(fire: THREE.Object3D): THREE.Group {
  let glow = fire.getObjectByName('fire-glow') as THREE.Group | undefined;
  if (glow) return glow;
  glow = new THREE.Group();
  glow.name = 'fire-glow';
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(),
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const halo = new THREE.Sprite(mat);
  halo.name = 'halo';
  halo.position.y = 0.9;
  halo.scale.set(5.5, 5.5, 1);
  halo.raycast = () => undefined;
  glow.add(halo);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 28),
    new THREE.MeshBasicMaterial({
      map: glowTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.4,
      fog: false,
    }),
  );
  pool.name = 'pool';
  pool.raycast = () => undefined;
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.06;
  glow.add(pool);
  fire.add(glow);
  return glow;
}

/** strength 0..1 (dusk/night = 1); `on` false hides it entirely. */
export function updateFireGlow(fire: THREE.Object3D, on: boolean, strength: number, flicker: number): void {
  const glow = ensureFireGlow(fire);
  glow.visible = on;
  if (!on) return;
  const halo = glow.getObjectByName('halo') as THREE.Sprite;
  const pool = glow.getObjectByName('pool') as THREE.Mesh;
  (halo.material as THREE.SpriteMaterial).opacity = (0.22 + 0.55 * strength) * flicker;
  (pool.material as THREE.MeshBasicMaterial).opacity = (0.12 + 0.42 * strength) * flicker;
}
