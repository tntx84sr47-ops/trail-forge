import * as THREE from 'three';
import type { World2Model } from '@shared/world/index.ts';
import { fx } from '../fx';
import { riverRibbonHalf } from './terrain-graded';
import { bridgeGeometry, bridgeLook } from './bridge-mesh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * T-36 A2 — v2 rivers as flowing water ribbons (one draw call for all rivers) and plank bridges at road crossings
 * (one draw call). The ribbon is a little wider than the channel: its edges tuck under the banks, so no shoreline seams.
 */

const RIVER_VERT = /* glsl */ `
  attribute float aEdge;
  attribute float aHalf;
  varying vec2 vUv;
  varying float vEdge;
  varying float vHalf;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vEdge = aEdge;
    vHalf = aHalf;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const RIVER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  uniform float uRain;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uSky;
  varying vec2 vUv;
  varying float vEdge;
  varying float vHalf;
  varying vec3 vW;
  #include <fog_pars_fragment>
  float rHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), f.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    // flow along v (downstream), two noise layers at different speeds
    vec2 a = vec2(vUv.x * 2.0, vUv.y * 0.9 - uTime * 0.55);
    vec2 b = vec2(vUv.x * 5.0 + 3.0, vUv.y * 2.3 - uTime * 1.1);
    float n = rNoise(a) * 0.6 + rNoise(b) * 0.4;
    float centre = 1.0 - abs(vEdge);
    vec3 body = mix(uShallow, uDeep, smoothstep(0.1, 0.8, centre));
    body *= 0.25 + 0.75 * uDay;
    vec3 toCam = normalize(cameraPosition - vW);
    float fres = 0.04 + 0.6 * pow(1.0 - max(toCam.y, 0.0), 4.0);
    vec3 col = mix(body, uSky * (0.35 + 0.65 * uDay), fres);
    // ripples and white streaks where the flow is fast
    col += vec3(0.85, 0.9, 0.95) * smoothstep(0.72, 0.95, n) * (0.18 + 0.2 * uRain) * centre;
    // foam line at the banks
    col = mix(col, vec3(0.9, 0.93, 0.95) * (0.4 + 0.6 * uDay), smoothstep(0.78, 0.98, abs(vEdge)) * (0.35 + 0.3 * n));
    float alpha = mix(0.55, 0.9, centre);
    // W46 (S-537b18f): a few leaves drift downstream at the river's own pace (~0.45 m/s, the physics current of
    // shared/world/water.ts), so a child sees which way it flows. Metres: along = v * 6, across = edge * half.
    float along = vUv.y * 6.0 - uTime * 0.45;
    float across = vEdge * vHalf;
    float cell = floor(along / 5.0);
    float h1 = rHash(vec2(cell, 3.7));
    if (h1 > 0.3) {
      float h2 = rHash(vec2(cell, 9.1));
      float h3 = rHash(vec2(cell, 17.3));
      float lc = cell * 5.0 + 1.0 + h2 * 3.0;
      float xc = (h3 - 0.5) * vHalf * 0.5 + 0.12 * sin(uTime * 0.7 + cell); // the middle of the ribbon: the real channel
      float ang = (h2 - 0.5) * 1.2 + 0.25 * sin(uTime * 0.9 + cell * 1.7);
      vec2 q = vec2(across - xc, along - lc);
      q = vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
      float e = length(q / vec2(0.26, 0.48)); // a leaf clump ~0.5 x 1 m: big enough to read from the bank on a phone
      float leaf = 1.0 - smoothstep(0.75, 1.0, e);
      vec3 lcol = h1 > 0.8 ? vec3(0.86, 0.62, 0.16) : h1 > 0.6 ? vec3(0.78, 0.36, 0.12) : vec3(0.42, 0.58, 0.2);
      lcol *= 0.35 + 0.75 * uDay;
      col = mix(col, lcol, leaf);
      alpha = mix(alpha, 0.97, leaf);
    }
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createRiverMeshes(w: World2Model, florida = false): THREE.Group {
  const group = new THREE.Group();
  group.name = 'world2-water';
  const pos: number[] = [];
  const uv: number[] = [];
  const edge: number[] = [];
  const halves: number[] = [];
  const index: number[] = [];
  for (const r of w.rivers) {
    const half = riverRibbonHalf(r.width); // wide enough to cover the grid vertices the terrain lowers under it
    const base = pos.length / 3;
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i]!;
      const a = r.pts[Math.max(0, i - 1)]!;
      const b = r.pts[Math.min(r.pts.length - 1, i + 1)]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      const y = p.surface + 0.03;
      pos.push(p.x + nx * half, y, p.z + nz * half, p.x - nx * half, y, p.z - nz * half);
      uv.push(0, p.s / 6, 1, p.s / 6);
      edge.push(-1, 1);
      halves.push(half, half);
      if (i > 0) {
        const k = base + (i - 1) * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  geo.setAttribute('aHalf', new THREE.Float32BufferAttribute(halves, 1)); // W46: metres across for the drifting leaves
  geo.setIndex(index);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    vertexShader: RIVER_VERT,
    fragmentShader: RIVER_FRAG,
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uShallow: { value: new THREE.Color(florida ? 0x5fb8b0 : 0x5a9a8a) },
        uDeep: { value: new THREE.Color(florida ? 0x1f7a86 : 0x2a5f6a) },
        uSky: { value: new THREE.Color(0xa8c8e0) },
      },
    ]),
  });
  // shared per-frame uniforms
  mat.uniforms.uTime = fx.time;
  mat.uniforms.uDay = fx.day;
  mat.uniforms.uRain = fx.rain;
  const water = new THREE.Mesh(geo, mat);
  water.name = 'world2-rivers';
  water.renderOrder = 3;
  group.add(water);
  group.add(createBridges(w));
  return group;
}

/**
 * Bridges at every road x river crossing (story crossing excluded: the ch1 bridge is built in play, story-world.ts):
 * planks, stringers, rails on posts and piles, or stone slabs and parapets on piers (bridge-mesh.ts), one draw call.
 */
function createBridges(w: World2Model): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const list: { x: number; z: number; yaw: number; length: number }[] = [];
  (window as unknown as { __tfBridges?: unknown }).__tfBridges = list; // e2e
  for (const b of w.bridges) {
    if (b.surface === 'bridge_or_ferry') continue;
    list.push({ x: b.x, z: b.z, yaw: b.yaw, length: b.length });
    const look = bridgeLook(b.surface, w.regionAt(b.x, b.z).id);
    parts.push(bridgeGeometry({ x: b.x, z: b.z, y: b.y, yaw: b.yaw, length: b.length, width: b.width, ...look, groundAt: (x, z) => w.heightAt(x, z) }));
  }
  const geo = parts.length ? mergeGeometries(parts, false)! : new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'world2-bridges';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

