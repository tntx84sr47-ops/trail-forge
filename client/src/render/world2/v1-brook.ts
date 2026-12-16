/**
 * WORLD W112 V1-BROOK — the drawn brook of the family v1 world (course, ponds, stones, reeds and stepping stones:
 * shared/world/v1-brook.ts). Built with the lake (render/terrain.ts createWater) and rebuilt with it on a new world.
 *
 * - Water: one ribbon per brook, flat across and laid on the DRAWN ground (the v1 grid and its near patch: mesh-ground
 *   groundFix), re-laid when the near patch moves. The shader runs the water downstream at a pace set by the fall:
 *   glassy and slow in the calm reaches, quick with white streaks on the rapids, a thin foam line on both banks, the sky
 *   in it at grazing angles (the lake's own sky uniforms). Ponds: flat water at their spill level over the hollow.
 * - Stones (bank and mid-stream, darker and glossy when wet), reed clumps in the calm reaches and at the mouth (they sway
 *   with the wind), stepping stones where a footpath crosses. Instanced: 5 draw calls in all, 0 with no brook.
 * - The bed (bare wet earth, no grass or tufts on it) comes from the ground's path field (v1-paths-field.ts).
 * v1 only; ?brook=0 off. QA: window.__tfBrook { stats, brooks, at(x, z) }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { BROOK_SWELL, V1_BROOK, brookDist, brookWaterAt, pondAt, swellHalf, v1BrooksOf, type Brook } from '@shared/world/v1-brook.ts';
import { wetnessStep } from './puddles-model'; // W113: the rain-puddle wetness clock
import { wetFeet } from './wet-feet'; // W113: steps in the brook splash and soak (the print layer asks wetFeet.water)
import { fx } from '../fx';
import { applyWind } from '../wind';
import { groundFix } from '../mesh-ground';
import { nearPatchStats } from '../near-patch';
import { addBrookBanks } from './v1-brook-banks'; // W114: the wood along the banks
import { addBrookValley } from './v1-brook-valley'; // W116: the wet meadow's plants

export const BROOK_LOOK = {
  /** Water a little above the drawn ground (m), and the ribbon this much wider than the water (tucks under the banks). */
  lift: 0.05,
  tuck: 0.3,
  /** W115: the water's opacity at its very edge (the bed shows through the shallows). */
  shallowAlpha: 0.32,
  /** Flow pace (m/s): calm + fast × steepness (0..1). */
  calmPace: 0.25,
  fastPace: 1.1,
} as const;

export interface BrookStats { brooks: number; metres: number; ponds: number; stones: number; reeds: number; crossings: number; relays: number; ms: number; swell: number; weather: string }

const BROOK_VERT = /* glsl */ `
  attribute float aEdge;
  attribute float aAlong;
  attribute float aFast;
  attribute float aHalf;
  attribute float aShow;
  attribute float aWater;
  uniform float uSwell;
  varying float vWater;
  varying float vEdge;
  varying float vAlong;
  varying float vFast;
  varying float vHalf;
  varying float vShow;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vEdge = aEdge; vAlong = aAlong; vFast = aFast; vHalf = aHalf; vShow = aShow;
    vWater = aWater * (1.0 + ${BROOK_SWELL.widthK.toFixed(3)} * uSwell); // W113: wider when swollen
    vec4 wp = modelMatrix * vec4(position, 1.0);
    wp.y += uSwell * ${BROOK_SWELL.riseM.toFixed(3)};
    vW = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const BROOK_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  uniform float uRain;
  uniform vec3 uSkyHi;
  uniform vec3 uSkyLo;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform float uSwell;
  varying float vWater;
  varying float vEdge;
  varying float vAlong;
  varying float vFast;
  varying float vHalf;
  varying float vShow;
  varying vec3 vW;
  #include <fog_pars_fragment>
  float bHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float bNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(bHash(i), bHash(i + vec2(1.0, 0.0)), f.x), mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    if (vShow < 0.5) discard;
    float across = vEdge * vHalf;               // metres from the centre line
    // W115: the water's edge wanders (each bank on its own), never wider than the ribbon was built
    float wob = (bNoise(vec2(vAlong * 0.42, across > 0.0 ? 3.0 : 9.0)) - 0.5) * 0.5 + (bNoise(vec2(vAlong * 1.7, across > 0.0 ? 5.0 : 13.0)) - 0.5) * 0.14;
    float water = min(vWater * (1.0 + wob), vHalf - ${BROOK_LOOK.tuck.toFixed(2)});
    float fastNow = clamp(vFast + 0.45 * uSwell, 0.0, 1.0); // W113: a swollen brook runs white in more places
    float centre = 1.0 - smoothstep(0.0, max(water, 0.2), abs(across));
    // the flow: two noise layers carried downstream at the reach's own pace, faster in the middle
    float pace = (${BROOK_LOOK.calmPace.toFixed(2)} + ${BROOK_LOOK.fastPace.toFixed(2)} * vFast) * (1.0 + ${BROOK_SWELL.paceK.toFixed(2)} * uSwell);
    float run = uTime * pace * (0.55 + 0.45 * centre);
    // ripple pattern, a little drawn out along the flow
    vec2 a = vec2(across * 1.5, (vAlong - run) * 1.0);
    vec2 b = vec2(across * 3.0 + 7.0, (vAlong - run * 1.35) * 2.0);
    float n = bNoise(a) * 0.6 + bNoise(b) * 0.4;
    // ripples: smooth travelling waves carried downstream (analytic slope: no noise-cell seams in the glints)
    float u = vAlong - run;
    // (the noise bends the wave fronts so they never read as a regular hatch)
    float w1 = u * 2.3 + across * 1.4 + n * 3.0;
    float w2 = u * 3.9 - across * 2.6 + 1.3 + n * 2.2;
    float w3 = (vAlong - run * 1.3) * 6.1 + across * 4.4 + 2.1 - n * 1.6;
    float amp = 0.012 + 0.07 * fastNow;
    float gA = (cos(w1) * 2.3 * 0.5 + cos(w2) * 3.9 * 0.3 + cos(w3) * 6.1 * 0.18) * amp;
    float gX = (cos(w1) * 1.4 * 0.5 - cos(w2) * 2.6 * 0.3 + cos(w3) * 4.4 * 0.18) * amp;
    vec3 nrm = normalize(vec3(-gX, 1.0, -gA));
    vec3 toCam = normalize(cameraPosition - vW);
    // the sky's share from the flat surface (smooth: the ripples only move the glints, no contour lines)
    float fres = 0.02 + 0.98 * pow(1.0 - max(toCam.y, 0.0), 5.0);
    vec3 r = reflect(-toCam, nrm);
    vec3 sky = mix(uSkyLo, uSkyHi, clamp(r.y * 1.6, 0.0, 1.0)) * (0.3 + 0.7 * uDay);
    // clear water: the brown bed shows through at the shallow edges, dark green-brown where deeper (the middle)
    vec3 bed = mix(vec3(0.22, 0.2, 0.14), vec3(0.04, 0.07, 0.06), smoothstep(0.0, 0.6, centre));
    // W113: in spate the water is dark brown with the mud it carries
    float mud = smoothstep(0.1, 0.8, uSwell);
    bed = mix(bed, mix(vec3(0.16, 0.11, 0.06), vec3(0.11, 0.075, 0.04), centre), mud * 0.92);
    vec3 body = bed * (0.3 + 0.7 * uDay);
    // the sky in it in patches (the ripples tilt it in and out), never a flat mirror
    vec3 col = mix(body, sky, clamp(fres * (0.72 + 0.3 * n) * (1.0 - 0.45 * mud), 0.0, 0.6)); // muddy water: duller
    // the sun glitters on the moving ripples
    float glint = pow(max(dot(r, normalize(uSunDir)), 0.0), 160.0);
    #if TF_BDBG == 3
    glint = 0.0;
    #endif
    #if TF_BDBG == 1
    col = body;
    #endif
    col += uSunCol * glint * (0.1 + 0.9 * uDay) * 1.6;
    // white water only where it runs fast: streaks behind the stones and the drops
    // foam flecks: noise turned off the flow axis and bent by the ripples, so they never line up in rows
    vec2 fq = vec2(across * 4.5, (vAlong - run * 1.6) * 1.8);
    fq = mat2(0.8, -0.6, 0.6, 0.8) * fq + vec2(n * 1.7, n * 1.1);
    float fleck = bNoise(fq);
    float white = smoothstep(0.8, 0.95, fleck * 0.6 + n * 0.4) * smoothstep(0.5, 1.0, fastNow) * 0.8 * (0.4 + 0.6 * centre);
    // in spate: long foam streaks carried along the current (drawn out along the flow)
    float streak = bNoise(vec2(across * 2.4 + 11.0, (vAlong - run * 1.2) * 0.35) + n * 0.6);
    white += smoothstep(0.72, 0.97, streak) * mud * 0.42 * (0.3 + 0.7 * centre);
    float foam = clamp(white + uRain * 0.08 * smoothstep(0.7, 0.95, bNoise(vW.xz * 6.0 + uTime)), 0.0, 1.0);
    #if TF_BDBG == 2
    foam = 0.0;
    #endif
    col = mix(col, vec3(0.88, 0.92, 0.94) * (0.35 + 0.65 * uDay), foam);
    // soft water edge (the ribbon's tucked margin fades out instead of ending in a hard line)
    float edge = 1.0 - smoothstep(water, water + ${BROOK_LOOK.tuck.toFixed(2)}, abs(across));
    // W115: clear in the shallows (the wet bed shows through), deeper and darker toward the middle; muddy water hides the bed
    float alpha = mix(mix(${BROOK_LOOK.shallowAlpha.toFixed(2)}, 0.9, smoothstep(0.0, 0.8, centre)), 0.93, mud);
    alpha = max(alpha, fres * 0.8);
    alpha = max(alpha, foam * 0.92) * edge;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const POND_FRAG = /* glsl */ `
  uniform float uSwell;
  uniform float uTime;
  uniform float uDay;
  uniform float uRain;
  uniform vec3 uSkyHi;
  uniform vec3 uSkyLo;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  varying vec3 vW;
  #include <fog_pars_fragment>
  void main() {
    vec2 p = vW.xz;
    float t = uTime;
    vec2 g = vec2(cos(p.x * 1.3 + t * 0.7) + cos(p.y * 1.1 - t * 0.5 + p.x * 0.3), cos(p.y * 1.7 + t * 0.6) + cos(p.x * 0.9 + p.y * 0.8 - t * 0.8)) * (0.025 + 0.05 * uRain);
    vec3 nrm = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 toCam = normalize(cameraPosition - vW);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(nrm, toCam), 0.0), 5.0);
    vec3 r = reflect(-toCam, nrm);
    vec3 sky = mix(uSkyLo, uSkyHi, clamp(r.y * 1.6, 0.0, 1.0)) * (0.3 + 0.7 * uDay);
    vec3 body = mix(vec3(0.09, 0.14, 0.12), vec3(0.18, 0.13, 0.07), smoothstep(0.1, 0.8, uSwell) * 0.85) * (0.28 + 0.72 * uDay);
    vec3 col = mix(body, sky, clamp(fres * 1.2 + 0.1, 0.0, 0.9));
    col += uSunCol * pow(max(dot(r, normalize(uSunDir)), 0.0), 300.0) * (0.15 + 0.85 * uDay) * 1.4;
    gl_FragColor = vec4(col, max(0.78, fres));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const POND_VERT = /* glsl */ `
  uniform float uSwell;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    wp.y += uSwell * ${BROOK_SWELL.pondRiseM.toFixed(3)};
    vW = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

/** Sky colours for the water: the lake's sky uniforms when there is a sky rig, else a fair-weather pair. */
function skyUniforms(sky: Record<string, THREE.IUniform> | undefined): Record<string, THREE.IUniform> {
  return {
    uSkyHi: sky?.topColor ?? { value: new THREE.Color(0x5aa0e8) },
    uSkyLo: sky?.bottomColor ?? { value: new THREE.Color(0xd8e8e8) },
    uSunDir: sky?.sunDir ?? { value: new THREE.Vector3(0.3, 0.8, 0.2) },
    uSunCol: sky?.sunColor ?? { value: new THREE.Color(0xffe8b0) },
  };
}

function waterMaterial(frag: string, vert: string, sky: Record<string, THREE.IUniform> | undefined, swell: THREE.IUniform<number>): THREE.ShaderMaterial {
  const dbg = /[?&]brookdbg=(\d)/.exec(globalThis.location?.search ?? '')?.[1] ?? '0';
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: `#define TF_BDBG ${dbg}\n` + frag,
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  Object.assign(mat.uniforms, skyUniforms(sky), { uTime: fx.time, uDay: fx.day, uRain: fx.rain, uSwell: swell });
  return mat;
}

/** A rough river stone: a flattened, jittered icosahedron (deterministic). */
function stoneGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.82 + 0.3 * Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5 % 1);
    p.setXYZ(i, x * k * 1.15, y * k * 0.55, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A reed clump: n thin tapering blades leaning out a little (one geometry, scaled per clump). */
function reedGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const blades = 9;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + Math.sin(b * 3.1) * 0.4;
    const r = 0.04 + 0.1 * ((b * 7) % 5) / 5;
    const lean = 0.08 + 0.1 * ((b * 3) % 4) / 4;
    const h = 0.75 + 0.25 * ((b * 5) % 7) / 7;
    const x0 = Math.cos(a) * r, z0 = Math.sin(a) * r;
    const w = 0.022;
    const nx = -Math.sin(a) * w, nz = Math.cos(a) * w;
    const base = pos.length / 3;
    pos.push(x0 - nx, 0, z0 - nz, x0 + nx, 0, z0 + nz, x0 + Math.cos(a) * lean * 0.5 - nx * 0.6, h * 0.55, z0 + Math.sin(a) * lean * 0.5 - nz * 0.6, x0 + Math.cos(a) * lean * 0.5 + nx * 0.6, h * 0.55, z0 + Math.sin(a) * lean * 0.5 + nz * 0.6, x0 + Math.cos(a) * lean, h, z0 + Math.sin(a) * lean);
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The drawn height at (x, z): the exact ground plus what the drawn grid / near patch adds there. */
function drawnAt(game: Game, terrain: THREE.Mesh | null, x: number, z: number): number {
  return game.heightAt(x, z) + groundFix(terrain, game.heightAt, x, z);
}

/** Build the v1 brooks (null on v2, with ?brook=0, or when the world has none). `terrainOf` gives the drawn ground mesh. */
export function createBrooks(game: Game, sky: Record<string, THREE.IUniform> | undefined, terrainOf: () => THREE.Mesh | null): THREE.Group | null {
  const stats: BrookStats = { brooks: 0, metres: 0, ponds: 0, stones: 0, reeds: 0, crossings: 0, relays: 0, ms: 0, swell: 0, weather: '' };
  const qa = { stats, brooks: [] as Brook[], at: (_x: number, _z: number): number => Infinity, water: [] as { x: number; z: number; y: number }[], paint: (_hex: number | null): void => {},
    /** QA: hold the swell at v (null = follow the weather again) */ setSwell: (_v: number | null): void => {},
    /** the water surface y at (x, z) or null (what the print layer asks) */ waterY: (_x: number, _z: number): number | null => null };
  wetFeet.water = null;
  (globalThis as unknown as { __tfBrook?: unknown }).__tfBrook = qa;
  if (/[?&]brook=0/.test(globalThis.location?.search ?? '') || game.state.worldV === 2) return null;
  const t0 = performance.now();
  const brooks = v1BrooksOf(game.state);
  if (!brooks.length) return null;
  qa.brooks = brooks;
  qa.at = (x, z) => brookDist(brooks, x, z);
  const group = new THREE.Group();
  group.name = 'v1-brooks';
  const swellU: THREE.IUniform<number> = { value: 0 };

  // ---- water ribbons (one mesh for every brook)
  const water: number[] = [];
  const pos: number[] = [], edge: number[] = [], along: number[] = [], fast: number[] = [], half: number[] = [], show: number[] = [], index: number[] = [];
  /** per ribbon vertex pair: the centre and the across direction, to re-lay heights */
  const lay: { x: number; z: number; nx: number; nz: number; h: number }[] = [];
  for (const b of brooks) {
    const base = pos.length / 3;
    for (let i = 0; i < b.pts.length; i++) {
      const p = b.pts[i]!, a = b.pts[Math.max(0, i - 1)]!, q = b.pts[Math.min(b.pts.length - 1, i + 1)]!;
      const dl = Math.hypot(q.x - a.x, q.z - a.z) || 1;
      const nx = -(q.z - a.z) / dl, nz = (q.x - a.x) / dl;
      const h = swellHalf(p.w, 1) + BROOK_LOOK.tuck; // W113: built at flood width; the shader moves the water's edge
      pos.push(p.x + nx * h, 0, p.z + nz * h, p.x - nx * h, 0, p.z - nz * h);
      edge.push(1, -1);
      along.push(p.s, p.s);
      const f = Math.max(0, Math.min(1, (p.slope - V1_BROOK.calmSlope) / (V1_BROOK.rapidSlope * 1.6 - V1_BROOK.calmSlope)));
      fast.push(f, f);
      half.push(h, h);
      const s = pondAt(b, p.x, p.z) ? 0 : 1; // under a pond's flat water the ribbon is not drawn
      show.push(s, s);
      water.push(p.w / 2, p.w / 2);
      lay.push({ x: p.x, z: p.z, nx, nz, h: p.w / 2 });
      if (i > 0) {
        const k = base + (i - 1) * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    stats.metres += b.length;
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rGeo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  rGeo.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  rGeo.setAttribute('aFast', new THREE.Float32BufferAttribute(fast, 1));
  rGeo.setAttribute('aHalf', new THREE.Float32BufferAttribute(half, 1));
  rGeo.setAttribute('aShow', new THREE.Float32BufferAttribute(show, 1));
  rGeo.setAttribute('aWater', new THREE.Float32BufferAttribute(water, 1));
  rGeo.setIndex(index);
  const ribbon = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(rGeo, waterMaterial(BROOK_FRAG, BROOK_VERT, sky, swellU));
  ribbon.name = 'brook-water';
  ribbon.renderOrder = 2;
  ribbon.frustumCulled = false;
  group.add(ribbon);
  // QA: paint the water one flat colour (null = back to water) to see exactly where it is drawn
  const waterMat = ribbon.material;
  qa.paint = (hex) => { ribbon.material = hex == null ? waterMat : new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }); };

  // ---- ponds: one quad per hollow cell at the spill level
  const pPos: number[] = [], pIdx: number[] = [];
  const pondCells: { x: number; z: number; pond: number }[] = [];
  const pondList = brooks.flatMap((b) => b.ponds);
  pondList.forEach((pd, pi) => {
    const hc = pd.cell / 2 + 0.6;
    for (const q of pd.cells) {
      const k = pPos.length / 3;
      pPos.push(q.x - hc, 0, q.z - hc, q.x + hc, 0, q.z - hc, q.x + hc, 0, q.z + hc, q.x - hc, 0, q.z + hc);
      pIdx.push(k, k + 2, k + 1, k, k + 3, k + 2);
      pondCells.push({ x: q.x, z: q.z, pond: pi });
    }
  });
  let ponds: THREE.Mesh | null = null;
  if (pPos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    g.setIndex(pIdx);
    ponds = new THREE.Mesh(g, waterMaterial(POND_FRAG, POND_VERT, sky, swellU));
    ponds.name = 'brook-ponds';
    ponds.renderOrder = 2;
    ponds.frustumCulled = false;
    group.add(ponds);
  }
  stats.ponds = pondList.length;

  // ---- stones (bank + mid-stream) and stepping stones
  const stoneList = brooks.flatMap((b) => b.stones);
  const stepList = brooks.flatMap((b) => b.crossings.flatMap((x) => x.stones));
  const sGeo = stoneGeometry();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 });
  const stones = new THREE.InstancedMesh(sGeo, stoneMat, Math.max(1, stoneList.length));
  stones.count = stoneList.length;
  stones.name = 'brook-stones';
  const stepGeo = new THREE.CylinderGeometry(1, 1.12, 0.36, 8);
  const steps = new THREE.InstancedMesh(stepGeo, new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.6 }), Math.max(1, stepList.length));
  steps.count = stepList.length;
  steps.name = 'brook-steps';
  const col = new THREE.Color();
  stoneList.forEach((s, i) => {
    const k = (Math.sin(s.x * 3.1 + s.z * 1.7) * 0.5 + 0.5) * 0.25;
    // wet stones: dark and mossy-green tinted; dry bank stones: grey-brown (W115: darker, they read as white bread in the sun)
    col.setRGB(s.wet ? 0.3 + k * 0.3 : 0.27 + k * 0.6, s.wet ? 0.31 + k * 0.32 : 0.27 + k * 0.6, s.wet ? 0.27 + k * 0.25 : 0.25 + k * 0.5);
    stones.setColorAt(i, col);
  });
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  if (stoneList.length) group.add(stones);
  if (stepList.length) group.add(steps);
  stats.stones = stoneList.length;
  stats.crossings = brooks.reduce((s, b) => s + b.crossings.length, 0);

  // ---- reeds
  const reedList = brooks.flatMap((b) => b.reeds);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6f8a3c, roughness: 0.9, side: THREE.DoubleSide });
  applyWind(reedMat, { height: 1.4, amp: 0.25 });
  const reeds = new THREE.InstancedMesh(reedGeometry(), reedMat, Math.max(1, reedList.length));
  reeds.count = reedList.length;
  reeds.name = 'brook-reeds';
  reedList.forEach((r, i) => {
    const k = (Math.sin(r.x * 1.3 + r.z * 2.9) * 0.5 + 0.5) * 0.3;
    col.setRGB(0.85 + k * 0.4, 0.95 + k * 0.2, 0.8);
    reeds.setColorAt(i, col);
  });
  if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true;
  if (reedList.length) group.add(reeds);
  stats.reeds = reedList.length;
  for (const m of [stones, steps, reeds]) m.frustumCulled = false;

  // ---- heights: everything sits on the drawn ground; re-laid when the near patch moves
  const dummy = new THREE.Object3D();
  let laidFor = -1;
  let laidTerrain: THREE.Mesh | null | undefined;
  const relay = (): void => {
    const terrain = terrainOf();
    if (laidFor === nearPatchStats.builds && laidTerrain === terrain) return;
    laidFor = nearPatchStats.builds;
    laidTerrain = terrain;
    stats.relays++;
    const P = rGeo.attributes.position as THREE.BufferAttribute;
    qa.water = [];
    for (let i = 0; i < lay.length; i++) {
      const L = lay[i]!;
      // flat across: the lowest of the two banks and the centre, so the water never hangs above the ground
      const yc = drawnAt(game, terrain, L.x, L.z);
      const yl = drawnAt(game, terrain, L.x + L.nx * L.h, L.z + L.nz * L.h);
      const yr = drawnAt(game, terrain, L.x - L.nx * L.h, L.z - L.nz * L.h);
      const y = Math.max(Math.min(yc, yl, yr), game.waterLevel - 0.3) + BROOK_LOOK.lift;
      P.setY(i * 2, y);
      P.setY(i * 2 + 1, y);
      if (i % 4 === 0) qa.water.push({ x: L.x, z: L.z, y });
    }
    P.needsUpdate = true;
    rGeo.computeBoundingSphere();
    if (ponds) {
      // each pond: its spill level, moved by how far the drawn ground sits off the exact one over the hollow
      const off = pondList.map((pd) => {
        let s = 0;
        for (const q of pd.cells) s += groundFix(terrain, game.heightAt, q.x, q.z);
        return s / pd.cells.length;
      });
      const PP = ponds.geometry.attributes.position as THREE.BufferAttribute;
      pondCells.forEach((pc, i) => {
        const y = pondList[pc.pond]!.level + off[pc.pond]! + 0.03;
        for (let v = 0; v < 4; v++) PP.setY(i * 4 + v, y);
      });
      PP.needsUpdate = true;
      ponds.geometry.computeBoundingSphere();
    }
    stoneList.forEach((s, i) => {
      dummy.position.set(s.x, drawnAt(game, terrain, s.x, s.z) - s.r * 0.18, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.setScalar(s.r);
      dummy.updateMatrix();
      stones.setMatrixAt(i, dummy.matrix);
    });
    stones.instanceMatrix.needsUpdate = true;
    stepList.forEach((s, i) => {
      dummy.position.set(s.x, drawnAt(game, terrain, s.x, s.z) + BROOK_LOOK.lift + 0.06, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(s.r, 1, s.r * 0.85);
      dummy.updateMatrix();
      steps.setMatrixAt(i, dummy.matrix);
    });
    steps.instanceMatrix.needsUpdate = true;
    reedList.forEach((r, i) => {
      dummy.position.set(r.x, drawnAt(game, terrain, r.x, r.z) - 0.05, r.z);
      dummy.rotation.set(0, (r.x * 7.1 + r.z * 3.3) % 6.283, 0);
      dummy.scale.set(1 + r.n * 0.06, r.h, 1 + r.n * 0.06);
      dummy.updateMatrix();
      reeds.setMatrixAt(i, dummy.matrix);
    });
    reeds.instanceMatrix.needsUpdate = true;
  };
  relay();
  const banks = addBrookBanks(group, game, brooks, (x, z) => drawnAt(game, terrainOf(), x, z), () => stats.relays); // W114
  const valley = addBrookValley(group, game, brooks, (x, z) => drawnAt(game, terrainOf(), x, z), () => stats.relays); // W116
  // W113: the brook's own wetness clock (the rain-puddle one: fills in 90 s of rain / 40 s of storm, dries in 5 min)
  let wet = 0, held: number | null = null, last = performance.now();
  const pondOff = (): number[] => pondList.map((pd) => pd.cells.reduce((s2, q) => s2 + groundFix(terrainOf(), game.heightAt, q.x, q.z), 0) / pd.cells.length);
  let offs = pondOff();
  const tick = (): void => {
    const now = performance.now();
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    wet = wetnessStep(wet, game.state.weather, dt);
    const sw = held ?? wet;
    swellU.value = sw;
    stats.swell = +sw.toFixed(3);
    stats.weather = game.state.weather;
  };
  ribbon.onBeforeRender = () => {
    const before = stats.relays;
    relay();
    if (stats.relays !== before) offs = pondOff();
    banks.follow();
    valley.follow();
    tick();
  };
  qa.setSwell = (v) => { held = v == null ? null : Math.max(0, Math.min(1, v)); swellU.value = held ?? wet; stats.swell = swellU.value; };
  const waterY = (x: number, z: number): number | null => {
    const sw = swellU.value;
    const hit = brookWaterAt(brooks, x, z, sw);
    if (!hit) return null;
    if (hit.pond) return hit.pond.level + (offs[pondList.indexOf(hit.pond)] ?? 0) + 0.03 + BROOK_SWELL.pondRiseM * sw;
    return drawnAt(game, terrainOf(), x, z) + BROOK_LOOK.lift + BROOK_SWELL.riseM * sw;
  };
  qa.waterY = waterY;
  wetFeet.water = waterY;
  stats.brooks = brooks.length;
  stats.metres = Math.round(stats.metres);
  stats.ms = +(performance.now() - t0).toFixed(1);
  return group;
}
