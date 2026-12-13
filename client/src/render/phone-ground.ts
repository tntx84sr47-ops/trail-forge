/**
 * GX-GROUND: moss, moving cloud shade, near grain and damp soil on the live
 * terrain MeshStandardMaterial — the ALU already in GFX-02 installTerrainArt,
 * without ?gfx=1 and without the 1000 litter instances GraphicsArt would add.
 *
 * Chains the WORLD terrain onBeforeCompile. Skips when ?gfx=1 already owns the hook.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { stepSurfaceWetness } from './gfx/surface-moisture.ts';
import { phoneGround } from './phone-ground-model.ts';
import { climateU } from './phone-climate.ts';
import { installPhoneLandwet } from './phone-landwet.ts';

const LAND_MARK = 'vec3 col = grassC * b4.x + dirtC * b4.y + rockC * b4.z + sandC * b4.w;';
const MAPN = 'mapN.xy *= normalScale;';
const ROUGH = 'roughnessFactor = mix(roughnessFactor, 0.42, tfWetK);';

const U = {
  art: { value: 0 },
  wet: { value: new THREE.Vector4() },
};
const hooked = new WeakSet<THREE.Material>();
let force: 'auto' | 'off' = 'auto';
let frozenTime: number | null = null;
let patches = 0;
let wetAt = -1;

const GROUND_GLSL = /* glsl */ `
        if (tfLand > 0.5) {
          float dryK = smoothstep(0.34, 0.72, nLow * 0.65 + nMid * 0.35 + clamp((vTfPos.y - 9.0) * 0.025, -0.15, 0.2));
          vec3 dryC = tfAntiTile(map, wp + vec2(13.7, 7.1), 3.2, far) * vec3(1.02, 0.90, 0.65);
          col = grassC * vec3(0.84, 0.86, 0.87) * b4.x * (1.0 - dryK) + dryC * b4.x * dryK + dirtC * b4.y + rockC * vec3(0.92, 0.94, 0.95) * b4.z + sandC * b4.w;
          vec2 cloudP = wp * 0.018 + (tfClimaShadow > 0.001 ? tfCloudDrift * tfCloudTime : vec2(tfCloudTime * 0.008, tfCloudTime * 0.004));
          float cloudField = sin(cloudP.x + sin(cloudP.y * 0.7)) * 0.55 + sin(cloudP.y * 1.4 + cloudP.x * 0.3) * 0.45;
          float cloudShade = smoothstep(0.15, 0.8, cloudField) * tfCloudDay * (1.0 - 0.65 * tfCloudRain);
          col *= 1.0 - mix(0.24, 0.52, tfClimaShadow) * cloudShade;
          float grain = sin(wp.x * 18.3 + sin(wp.y * 11.7)) * sin(wp.y * 17.1);
          float detail = (1.0 - smoothstep(12.0, 48.0, length(vTfPos - cameraPosition)));
          col *= 1.0 + grain * detail * (0.025 * b4.x + 0.065 * b4.y + 0.045 * b4.z + 0.035 * b4.w);
          float mossPatch = smoothstep(0.46, 0.78, nLow * 0.65 + nMid * 0.35);
          float moss = mossPatch * b4.z * (0.20 + 0.55 * tfSurfaceWet);
          col = mix(col, col * vec3(0.73, 1.09, 0.59), moss);
          float damp = smoothstep(0.25, 0.72, tfMaterialWet.y + nMid * 0.16 - 0.08) * b4.y;
          col *= mix(1.0, 0.86, damp);
        }
`;

type ShaderArg = {
  uniforms: Record<string, unknown>;
  fragmentShader: string;
};

function patchShader(shader: ShaderArg): boolean {
  if (shader.fragmentShader.includes('tfLand') || shader.fragmentShader.includes('uTfArt')) return shader.fragmentShader.includes('tfLand');
  if (!shader.fragmentShader.includes(LAND_MARK)) return false;
  shader.uniforms.tfLand = U.art;
  shader.uniforms.tfCloudTime = fx.time;
  shader.uniforms.tfCloudDay = fx.day;
  shader.uniforms.tfCloudRain = fx.rain;
  shader.uniforms.tfSurfaceWet = fx.wet;
  shader.uniforms.tfMaterialWet = U.wet;
  shader.uniforms.tfCloudDrift = climateU.wind;
  shader.uniforms.tfClimaShadow = climateU.shadow;
  shader.fragmentShader =
    'uniform float tfLand;\nuniform float tfCloudTime;\nuniform float tfCloudDay;\nuniform float tfCloudRain;\nuniform float tfSurfaceWet;\nuniform vec4 tfMaterialWet;\nuniform vec2 tfCloudDrift;\nuniform float tfClimaShadow;\n' +
    shader.fragmentShader
      .replace(LAND_MARK, LAND_MARK + GROUND_GLSL)
      .replace(
        MAPN,
        `${MAPN}
        if (tfLand > 0.5 && uDetail > 1.5) {
          float fadeMicro = 1.0 - smoothstep(9.0, 32.0, length(vTfPos - cameraPosition));
          vec2 microP = vTfPos.xz * vec2(13.7, 17.3);
          vec2 microN = vec2(sin(microP.x + sin(microP.y * 0.57)), cos(microP.y + sin(microP.x * 0.61)));
          float microStrength = dot(vec4(tfNwG, tfNwD, tfNwR, tfNwS), vec4(0.025, 0.075, 0.11, 0.045));
          mapN.xy += microN * microStrength * fadeMicro * (1.0 - 0.55 * tfSurfaceWet);
        }`,
      )
      .replace(
        ROUGH,
        `${ROUGH}
        if (tfLand > 0.5) {
          float localWet = clamp(dot(vec4(tfNwG, tfNwD, tfNwR, tfNwS), tfMaterialWet), 0.0, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.36, localWet * 0.38);
        }`,
      );
  patches++;
  return true;
}

function wrapMat(m: THREE.MeshStandardMaterial): void {
  if (hooked.has(m)) {
    const existing = (m.userData as { shader?: ShaderArg }).shader;
    if (existing && !existing.fragmentShader.includes('tfLand')) {
      patchShader(existing);
      m.needsUpdate = true;
    }
    return;
  }
  hooked.add(m);
  const prev = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'gx-ground-v2-clima';
  m.onBeforeCompile = (shader: ShaderArg, renderer?: unknown) => {
    prev.call(m, shader, renderer as never);
    patchShader(shader);
    (m.userData as { shader?: ShaderArg }).shader = shader;
  };
  const existing = (m.userData as { shader?: ShaderArg }).shader;
  if (existing) patchShader(existing);
  m.needsUpdate = true;
}

export function installPhoneGround(terrain: THREE.Mesh): void {
  terrain.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mm of list) {
      if (mm && (mm as THREE.MeshStandardMaterial).isMeshStandardMaterial) wrapMat(mm as THREE.MeshStandardMaterial);
    }
  });
}

export function syncPhoneGround(
  terrain: THREE.Mesh,
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
): void {
  const gfxOn = /[?&]gfx=1(?:&|$)/.test(search);
  if (!gfxOn) installPhoneGround(terrain);
  // Landwet terrain inject after ground so the damp-line anchor exists.
  if (!gfxOn) installPhoneLandwet(terrain.parent ?? terrain, null);
  if (frozenTime !== null) fx.time.value = frozenTime;
  const enabled = force !== 'off' && !/[?&]groundart=0(?:&|$)/.test(search) && !gfxOn;
  U.art.value = phoneGround(q, soft, enabled);
  const now = performance.now() / 1000;
  const dt = wetAt < 0 ? 0 : Math.min(1, Math.max(0, now - wetAt));
  if (wetAt < 0) U.wet.value.setScalar(THREE.MathUtils.clamp(fx.wet.value, 0, 1));
  wetAt = now;
  const rain = THREE.MathUtils.clamp(fx.rain.value, 0, 1);
  for (let i = 0; i < 4; i++) {
    U.wet.value.setComponent(i, stepSurfaceWetness(U.wet.value.getComponent(i), i, rain, fx.day.value, dt));
  }
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneGround?: unknown }).__tfPhoneGround = {
    read: () => ({ art: U.art.value, patches }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') U.art.value = 0;
    },
    freezeTime: () => {
      frozenTime = fx.time.value;
    },
  };
}
