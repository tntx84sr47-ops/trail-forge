/**
 * GFX-PONDS art. Per pond (built once per world from its shore, in world coordinates): pondWaterGeometry (a flat fan
 * at the water's level out to the shore, aShore 0 in the middle → 1 at the shore) drawn with pondWaterMaterial (the
 * live sky mirrored with a Fresnel, a sun glint, a still dark-green body, browner and clearer in the shallows at the
 * shore, faint ripples); pondBankGeometry (the dark muddy margin from the water out onto the ground, fading into the
 * grass, with a stock pond's earth dam on its downhill side: inner face of mud, a grassy crest and outer slope).
 * Instanced, unit-sized (vertex colours, linear values: keep them dark): reedClumpGeometry (reedmace: tall blades and
 * brown cigar heads), rushClumpGeometry (soft rush: a tuft of thin dark needles), lilyPadGeometry (a notched pad and,
 * on some, a white flower), duckGeometry (a mallard on the water: body, tail, head, bill; drake or duck by colour).
 */
import * as THREE from 'three';
import { buf, done, leaf, tube } from './burns-art.ts';
import { box } from './riverworks-art.ts';
import { chunk } from './quarry-art.ts';
import { POND, shoreR, type Pond } from './ponds-model.ts';
import { partAt } from './woodcraft-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 61.7 + 27.1) * 43758.5453;
  return s - Math.floor(s);
};

const MUD = [0.075, 0.058, 0.04], MUD_WET = [0.045, 0.036, 0.026], DAM_GRASS = [0.1, 0.15, 0.045], DAM_SIDE = [0.12, 0.13, 0.06];
const REED = [0.13, 0.17, 0.06], REED_D = [0.08, 0.11, 0.04], HEAD = [0.14, 0.075, 0.035], RUSH = [0.05, 0.09, 0.025];
const PAD = [0.1, 0.2, 0.05], PAD_L = [0.15, 0.27, 0.07], PETAL = [0.6, 0.6, 0.55], YELLOW = [0.5, 0.36, 0.05];
const BODY_D = [0.26, 0.24, 0.22], BREAST = [0.22, 0.1, 0.06], HEAD_D = [0.02, 0.12, 0.05], HEN = [0.2, 0.14, 0.08], BILL = [0.45, 0.32, 0.04];
const STONE = [0.2, 0.19, 0.17];

const WATER_VS = /* glsl */ `
attribute float aShore;
varying vec3 vWorld;
varying float vShore;
#include <fog_pars_vertex>
void main() {
  vShore = aShore;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const WATER_FS = /* glsl */ `
uniform vec3 skyTop, skyMid, sunDir, sunColor, deep, shallow;
uniform float time, reflBase;
varying vec3 vWorld;
varying float vShore;
#include <fog_pars_fragment>
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  float cosT = clamp(V.y, 0.0, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
  vec3 sky = mix(skyMid, skyTop, pow(cosT, 1.2));
  // three wave trains at odd angles (one product of two sines tiled into a visible grid on a wide water)
  vec2 q = vWorld.xz;
  float rip = 0.5 + 0.17 * (sin(dot(q, vec2(2.3, 1.1)) + time * 0.9) + sin(dot(q, vec2(-0.9, 2.9)) - time * 0.7) + sin(dot(q, vec2(1.7, -2.2)) * 0.73 + time * 0.5));
  float refl = clamp(reflBase + fres * 1.5 + (rip - 0.5) * 0.05, 0.0, 0.92);
  vec3 body = mix(deep, shallow, smoothstep(0.55, 1.0, vShore));
  vec3 col = mix(body, sky * 1.05, refl);
  vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
  col += sunColor * pow(max(dot(R, normalize(sunDir)), 0.0), 260.0) * step(0.0, sunDir.y) * 1.5;
  float a = 0.985 - 0.4 * smoothstep(0.8, 1.0, vShore); // the open water opaque: the ground's own pattern never shows through
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}`;

/** The pond water's material; its sky uniforms are linked to the sky dome's by the renderer. */
export function pondWaterMaterial(time: { value: number }): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    vertexShader: WATER_VS,
    fragmentShader: WATER_FS,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        skyTop: { value: new THREE.Color(0x5aa0e8) },
        skyMid: { value: new THREE.Color(0xa8c8e8) },
        sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
        sunColor: { value: new THREE.Color(0xffe8b0) },
        deep: { value: new THREE.Color(0x0d1a12) },
        shallow: { value: new THREE.Color(0x2a2414) },
        /** the sky's share looking straight down (a deep tarn's dark body shows more: lower) */
        reflBase: { value: 0.3 },
      },
    ]),
    transparent: true,
    depthWrite: false,
    fog: true,
    // pulled toward the eye: the coarse terrain triangles bulge over a hollow's shallows
    polygonOffset: true,
    polygonOffsetFactor: -8,
    polygonOffsetUnits: -8,
  });
  m.uniforms.time = time;
  return m;
}

const RINGS = 4;

/** The water's fan out to the shore, at the level (world coordinates). */
export function pondWaterGeometry(p: Pick<Pond, 'x' | 'z' | 'yaw' | 'level' | 'radii'>): THREE.BufferGeometry {
  const pos: number[] = [p.x, p.level, p.z], shore: number[] = [0], idx: number[] = [];
  const n = POND.rays * 2;
  for (let j = 1; j <= RINGS; j++) {
    const f = j / RINGS;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, r = shoreR(p, t) * f + (j === RINGS ? 0.12 : 0);
      const w = partAt(p, Math.sin(t) * r, Math.cos(t) * r);
      pos.push(w.x, p.level, w.z);
      shore.push(f);
    }
  }
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  for (let j = 1; j < RINGS; j++) for (let i = 0; i < n; i++) {
    const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + ((i + 1) % n), c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/**
 * The bank (world coordinates, RGBA vertex colours): rows outward from the shore — wet mud at the water, mud, then
 * fading out over the grass; where the pond has a dam, its inner face, crest and outer slope down to the ground.
 */
export function pondBankGeometry(p: Pond, h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const n = POND.rays * 2, M = POND.margin;
  // rows: [extra radius (m), height rule, colour, alpha]
  const rows = 5;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, r = shoreR(p, t);
    const damH = p.dam[Math.round((i / n) * POND.rays) % POND.rays]!;
    const crestR = 0.7, outR = crestR + 0.5 + damH * 1.8;
    const ring = damH > 0.05
      ? [[-0.15, -1, MUD_WET, 1], [0.15, 0, MUD_WET, 1], [crestR * 0.6, 0.7, MUD, 1], [crestR, 1, DAM_GRASS, 1], [outR, 2, DAM_SIDE, 0]]
      : [[-0.15, -1, MUD_WET, 1], [0.15, 0, MUD_WET, 1], [M * 0.45, 2, MUD, 0.95], [M * 0.8, 2, MUD, 0.55], [M * 1.25, 2, MUD, 0]];
    for (const [dr, rule, c, a] of ring as [number, number, number[], number][]) {
      const rr = r + dr, w = partAt(p, Math.sin(t) * rr, Math.cos(t) * rr), g = h(w.x, w.z);
      // -1: just under the water; 0: at the water's edge; 0.7/1: up the dam to its crest; 2: on the ground
      // in a hollow the drawn triangles lie above the true (concave) ground: the near rows keep up to 22 cm over it
      const lift = a > 0.5 ? 0.22 : 0.1;
      const y = rule === -1 ? p.level - 0.06 : rule === 0 ? Math.max(p.level + 0.02, g + lift) : rule === 2 ? g + lift : p.level + POND.stock.crest * rule;
      pos.push(w.x, Math.max(y, rule === 2 ? y : g + lift), w.z);
      const v = 0.85 + 0.3 * rnd(i * 7 + rule * 3 + 11);
      col.push(c[0]! * v, c[1]! * v, c[2]! * v, a);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows - 1; j++) {
    const a = i * rows + j, b = ((i + 1) % n) * rows + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** A few stones set at a stock pond's drinking place and along the dam (in the pond's frame, unit-free: world m). */
export function pondStonesGeometry(p: Pond, h: (x: number, z: number) => number): THREE.BufferGeometry {
  const b = buf();
  if (p.kind !== 'stock') return done(b);
  for (let i = 0; i < 16; i++) {
    const t = (rnd(i + p.tint * 100) - 0.5) * 1.2, r = shoreR(p, t) + 0.25 + 0.4 * rnd(i * 3 + 1);
    const w = partAt(p, Math.sin(t) * r, Math.cos(t) * r);
    chunk(b, [w.x, Math.max(h(w.x, w.z), p.level) + 0.02, w.z], 0.16 + 0.14 * rnd(i * 5), STONE.map((q) => q * (0.7 + 0.5 * rnd(i * 7))), i);
  }
  return done(b);
}

/** Reedmace: ~16 long arching blades and 3–4 brown cigar heads on stems, 1 m high (scaled per clump). */
export function reedClumpGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (let i = 0; i < 16; i++) {
    const a = rnd(i) * Math.PI * 2, out = 0.15 + 0.35 * rnd(i + 30), l = 0.75 + 0.35 * rnd(i + 60);
    const p0 = [Math.sin(a) * 0.12 * rnd(i + 5), -0.05, Math.cos(a) * 0.12 * rnd(i + 5)];
    leaf(b, p0, [Math.sin(a) * out, 1, Math.cos(a) * out], [Math.cos(a), 0, -Math.sin(a)], l, 0.025, (i % 3 ? REED : REED_D).map((q) => q * (0.85 + 0.3 * rnd(i + 90))));
  }
  for (let i = 0; i < 4; i++) {
    const a = rnd(i + 200) * Math.PI * 2, x = Math.sin(a) * 0.1, z = Math.cos(a) * 0.1, top = 0.95 + 0.2 * rnd(i + 210);
    tube(b, [x, 0, z], [x * 1.4, top, z * 1.4], 0.008, 0.006, 3, 1, () => REED_D, false);
    tube(b, [x * 1.4, top - 0.2, z * 1.4], [x * 1.4, top, z * 1.4], 0.035, 0.035, 6, 1, () => HEAD, true);
    tube(b, [x * 1.4, top, z * 1.4], [x * 1.45, top + 0.12, z * 1.45], 0.006, 0.004, 3, 1, () => HEAD, false);
  }
  return done(b);
}

/** Soft rush: a dense tuft of ~28 thin dark needles, 1 m high (scaled per clump), a few brown flower knots. */
export function rushClumpGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (let i = 0; i < 28; i++) {
    const a = rnd(i + 400) * Math.PI * 2, out = 0.06 + 0.3 * rnd(i + 430), l = 0.7 + 0.35 * rnd(i + 460);
    leaf(b, [Math.sin(a) * 0.06, -0.05, Math.cos(a) * 0.06], [Math.sin(a) * out, 1, Math.cos(a) * out], [Math.cos(a), 0, -Math.sin(a)], l, 0.012, RUSH.map((q) => q * (0.8 + 0.4 * rnd(i + 490))));
    if (i % 7 === 0) chunk(b, [Math.sin(a) * out * 0.6, l * 0.62, Math.cos(a) * out * 0.6], 0.03, HEAD, i);
  }
  return done(b);
}

/** A lily pad: a flat round leaf with a notch, unit radius, a hair above the water; a white flower on top (flower 1). */
export function lilyPadGeometry(flower: boolean): THREE.BufferGeometry {
  const b = buf();
  const n = 12, c = b.pos.length / 3;
  b.pos.push(0, 0.01, 0);
  b.col.push(...PAD_L);
  for (let i = 0; i <= n; i++) {
    const t = 0.35 + (i / n) * (Math.PI * 2 - 0.7);
    b.pos.push(Math.sin(t), 0.01 + 0.015 * rnd(i), Math.cos(t));
    b.col.push(...(i % 2 ? PAD : PAD_L));
  }
  for (let i = 0; i < n; i++) b.idx.push(c, c + 1 + i, c + 2 + i);
  if (flower) {
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      leaf(b, [0.15, 0.05, 0.1], [Math.sin(t) * 0.8, 0.6, Math.cos(t) * 0.8], [Math.cos(t), 0, -Math.sin(t)], 0.35, 0.12, PETAL);
    }
    chunk(b, [0.15, 0.12, 0.1], 0.08, YELLOW, 7);
  }
  return done(b);
}

/** A mallard on the water (0.55 m long, facing +z): drake (green head, grey body, brown breast) or duck (brown). */
export function duckGeometry(drake: boolean): THREE.BufferGeometry {
  const b = buf();
  const body = drake ? BODY_D : HEN, breast = drake ? BREAST : HEN.map((q) => q * 0.85), head = drake ? HEAD_D : HEN.map((q) => q * 0.9);
  // the body: an egg lying on the water, the breast in front, the tail turned up behind
  const S = 8, R = 4;
  const base = b.pos.length / 3;
  for (let j = 0; j <= R; j++) {
    const u = j / R, z = -0.27 + 0.54 * u, rad = Math.sin(Math.PI * (0.08 + 0.84 * u)) * 0.13;
    for (let i = 0; i < S; i++) {
      const t = (i / S) * Math.PI * 2;
      b.pos.push(Math.cos(t) * rad * 1.05, 0.07 + Math.sin(t) * rad * 0.75 + (u < 0.2 ? (0.2 - u) * 0.35 : 0), z);
      const c = u > 0.65 ? breast : body;
      const v = 0.85 + 0.3 * rnd(i + j * 9);
      b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
    }
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) {
    const a = base + j * S + i, bb = base + j * S + ((i + 1) % S);
    b.idx.push(a, bb, a + S, bb, bb + S, a + S);
  }
  // neck and head, the bill
  tube(b, [0, 0.12, 0.2], [0, 0.26, 0.24], 0.045, 0.04, 6, 1, () => head, false);
  chunk(b, [0, 0.29, 0.25], 0.065, head, 3);
  box(b, [0, 0.27, 0.33], [0.05, 0.022, 0.09], BILL, 5, 0, 0.1);
  if (drake) tube(b, [0, 0.19, 0.22], [0, 0.205, 0.225], 0.047, 0.047, 6, 1, () => PETAL, false); // the white collar
  return done(b);
}
