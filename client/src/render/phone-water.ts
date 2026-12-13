/**
 * GX-WATER: Beer-Lambert lake colour, shallow caustics, quieter foam — the ALU
 * already in GFX-02 installWaterArt, now on the live water ShaderMaterial without
 * ?gfx=1 and without the 1000 litter instances GraphicsArt would add.
 *
 * Does not edit WORLD terrain.ts or ChatGPT gfx/runtime.ts. Idempotent: skips
 * materials already hooked by ?gfx=1 (uTfArt).
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { phoneWater } from './phone-water-model.ts';
import { bindWaterClimate } from './phone-climate.ts';
import { syncPhoneFlow, type PhoneFlowCtx } from './phone-flow.ts';

const U = { art: { value: 0 } };
const hooked = new WeakSet<THREE.ShaderMaterial>();
let force: 'auto' | 'off' = 'auto';
let frozenTime: number | null = null;
let patches = 0;

const BODY = 'vec3 body = mix(uShallow, uDeep, dT);';
const FRES = 'fres = clamp(fres + 0.06, 0.0, 1.0);';
const DAY = 'body *= 0.22 + 0.78 * uDay;';
const GLINT = 'calm * 1.4;';
const BAND = 'float band = 0.28 + 0.2 * lap;';

export function installPhoneWater(water: THREE.Group): void {
  const mesh = water.getObjectByName('water-surface') as THREE.Mesh | undefined;
  const m = mesh?.material;
  if (!(m instanceof THREE.ShaderMaterial) || hooked.has(m)) return;
  const f = m.fragmentShader;
  if (f.includes('uTfArt') || f.includes('tfWater')) return;
  if (!f.includes(BODY) || !f.includes(FRES) || !f.includes(DAY)) return;
  hooked.add(m);
  m.uniforms.tfWater = U.art;
  bindWaterClimate(m);
  m.fragmentShader =
    'uniform float tfWater;\nuniform float tfClimaRain;\n' +
    f
      .replace(FRES, `fres = mix(clamp(fres + 0.06, 0.0, 1.0), 0.0204 + 0.9796 * pow(1.0 - max(dot(n, v), 0.0), 5.0), tfWater);`)
      .replace(
        BODY,
        `${BODY} if (tfWater > 0.5) { vec3 tr = exp(-vec3(0.32, 0.14, 0.07) * depth); body = uShallow * tr + uDeep * (vec3(1.0) - tr); } body *= 1.0 - 0.16 * tfClimaRain;`,
      )
      .replace(
        DAY,
        `if (tfWater > 0.5 && uQ > 1.5) {
          vec2 cp = vW.xz * 2.1;
          float a = abs(sin(cp.x + sin(cp.y * 0.7 + t * 0.45) + t * 0.22));
          float b = abs(sin(cp.y - cp.x * 0.32 + sin(cp.x * 0.8 - t * 0.38)));
          float caustic = pow(1.0 - min(a, b), 5.0);
          float visibility = smoothstep(0.02, 0.16, depth) * (1.0 - smoothstep(0.45, 3.4, depth)) * (1.0 - smoothstep(12.0, 70.0, dist)) * uDay * (1.0 - uRain);
          body += vec3(0.32, 0.42, 0.18) * caustic * visibility;
          float sediment = wNoise(vW.xz * 0.65) * 0.65 + wNoise(vW.xz * 2.3) * 0.35;
          float bottomVisible = (1.0 - smoothstep(0.3, 2.6, depth)) * (1.0 - smoothstep(35.0, 95.0, dist));
          body = mix(body, body * mix(vec3(0.82, 0.91, 0.85), vec3(1.04, 1.02, 0.92), sediment), bottomVisible * 0.65);
        }
        ${DAY}`,
      )
      .replace(GLINT, 'calm * mix(1.4, 0.65, tfWater);')
      .replace(BAND, 'float band = mix(0.28 + 0.2 * lap, 0.16 + 0.16 * lap, tfWater);');
  m.needsUpdate = true;
  patches++;
}

export function syncPhoneWater(
  water: THREE.Group,
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  ctx?: PhoneFlowCtx,
): void {
  installPhoneWater(water);
  if (frozenTime !== null) fx.time.value = frozenTime;
  const enabled = force !== 'off' && !/[?&]waterart=0(?:&|$)/.test(search) && !/[?&]gfx=1(?:&|$)/.test(search);
  U.art.value = phoneWater(q, soft, enabled);
  const mesh = water.getObjectByName('water-surface') as THREE.Mesh | undefined;
  const m = mesh?.material;
  if (m instanceof THREE.ShaderMaterial && m.uniforms.tfWater) m.uniforms.tfWater.value = U.art.value;
  syncPhoneFlow(water, q, soft, search, ctx);
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneWater?: unknown }).__tfPhoneWater = {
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
