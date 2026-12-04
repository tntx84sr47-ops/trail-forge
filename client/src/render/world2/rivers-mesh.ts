import * as THREE from 'three';
import type { World2Model } from '@shared/world/index.ts';
import { fx } from '../fx';

/**
 * T-36 A2 — v2 rivers as flowing water ribbons (one draw call for all rivers) and plank bridges at road crossings
 * (one draw call). The ribbon is a little wider than the channel: its edges tuck under the banks, so no shoreline seams.
 */

const RIVER_VERT = /* glsl */ `
  attribute float aEdge;
  varying vec2 vUv;
  varying float vEdge;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vEdge = aEdge;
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
  const index: number[] = [];
  for (const r of w.rivers) {
    const half = r.width / 2 + 1.2;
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

/** Plank decks with low side rails at every road x river crossing (story crossing excluded: the ch1 bridge is built in play). */
function createBridges(w: World2Model): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const b of w.bridges) {
    if (b.surface === 'bridge_or_ferry') continue;
    q.setFromAxisAngle(up, b.yaw);
    const deck = new THREE.BoxGeometry(b.width, 0.22, b.length);
    m.compose(new THREE.Vector3(b.x, b.y + 0.06, b.z), q, new THREE.Vector3(1, 1, 1));
    deck.applyMatrix4(m);
    parts.push(deck);
    for (const side of [-1, 1]) {
      const rail = new THREE.BoxGeometry(0.14, 0.7, b.length);
      const off = new THREE.Vector3(side * (b.width / 2 - 0.07), 0.45, 0).applyQuaternion(q);
      m.compose(new THREE.Vector3(b.x + off.x, b.y + 0.06 + off.y, b.z + off.z), q, new THREE.Vector3(1, 1, 1));
      rail.applyMatrix4(m);
      parts.push(rail);
    }
  }
  const geo = parts.length ? mergeBoxes(parts) : new THREE.BufferGeometry();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.92, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'world2-bridges';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Minimal merge for indexed box geometries (avoids pulling BufferGeometryUtils for one call). */
function mergeBoxes(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const g of list) {
    const base = pos.length / 3;
    pos.push(...(g.attributes.position!.array as Float32Array));
    nor.push(...(g.attributes.normal!.array as Float32Array));
    for (const i of g.index!.array as Uint16Array) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  out.computeBoundingSphere();
  return out;
}
