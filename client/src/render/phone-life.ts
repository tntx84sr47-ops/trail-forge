/**
 * GX-LIFE: ambient bird/bat flocks (1 InstancedMesh), fish jump rings,
 * day insects (1 Points), distant fleeing fauna (1 InstancedMesh).
 * No NPCs, no forest, no WORLD terrain. Hooks from sky.update (0 new main.ts).
 * `?life=0` / Low / software off.
 */
import * as THREE from 'three';
import { audioEngine } from '../audio/engine.ts';
import { fx } from './fx.ts';
import {
  FAUNA_FLEE_M,
  FLUSH_M,
  LIFE_EXTRA,
  batFlockAmount,
  birdFlockAmount,
  distantFaunaAmount,
  fishJumpRate,
  insectAmount,
  lifeEnabled,
  type Weather,
} from './phone-life-model.ts';

let force: 'auto' | 'off' = 'auto';
let budgetOff = false;
let frozen = false;
let root: THREE.Group | null = null;

/** GX-BUDGET: shed ambient life without touching e2e `force`. */
export function setLifeBudgetOff(off: boolean): void {
  budgetOff = off;
  if (off) {
    if (birdMesh) birdMesh.visible = false;
    if (insectPoints) insectPoints.visible = false;
    if (faunaMesh) faunaMesh.visible = false;
    if (jumpRing) jumpRing.visible = false;
    insectOn.value = 0;
  }
}

const BIRD_N = 20;
const INSECT_N = 48;
const FAUNA_N = 8;

type Bird = { x: number; y: number; z: number; vx: number; vy: number; vz: number; flush: number };
const birds: Bird[] = [];
let birdMesh: THREE.InstancedMesh | null = null;
let birdHome = new THREE.Vector3();
let birdTint = { value: 1 }; // 1 = day birds, 0 = bats

type Insect = { x: number; y: number; z: number; seed: number };
const insects: Insect[] = [];
let insectPoints: THREE.Points | null = null;

type Fauna = { x: number; z: number; ox: number; oz: number; flee: number; kind: number };
const fauna: Fauna[] = [];
let faunaMesh: THREE.InstancedMesh | null = null;

let jumpRing: THREE.Mesh | null = null;
let jumpT = 99;
let jumpNext = 2;
let chirpAt = 0;

const tmp = new THREE.Object3D();
const _v = new THREE.Vector3();

const BIRD_FRAG = /* glsl */ `
  uniform float uBat;
  varying float vA;
  void main() {
    vec3 col = mix(vec3(0.12, 0.10, 0.14), vec3(0.18, 0.18, 0.20), uBat);
    gl_FragColor = vec4(col, 0.85 * vA);
  }
`;

const INSECT_VERT = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uOn;
  varying float vA;
  varying float vKind;
  void main() {
    vKind = step(0.55, aSeed);
    float wob = sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 8.0);
    vec3 p = position;
    p.x += wob * 0.55;
    p.y += sin(uTime * (2.0 + aSeed) + aSeed * 3.0) * 0.4;
    p.z += cos(uTime * (1.5 + aSeed * 0.7)) * 0.45;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float pulse = 0.55 + 0.45 * abs(sin(uTime * (3.0 + aSeed * 4.0)));
    vA = pulse * uOn;
    gl_PointSize = clamp((vKind > 0.5 ? 11.0 : 8.0) * 160.0 / max(1.0, -mv.z), 2.0, 22.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const INSECT_FRAG = /* glsl */ `
  varying float vA;
  varying float vKind;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    float a = (1.0 - smoothstep(0.2, 1.0, r)) * vA;
    if (a < 0.02) discard;
    vec3 col = mix(vec3(0.35, 0.75, 0.95), vec3(0.95, 0.7, 0.35), vKind);
    gl_FragColor = vec4(col, a);
  }
`;

const FAUNA_VERT = /* glsl */ `
  attribute float aKind;
  varying float vK;
  void main() {
    vK = aKind;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const FAUNA_FRAG = /* glsl */ `
  varying float vK;
  void main() {
    vec3 col = mix(vec3(0.42, 0.32, 0.22), vec3(0.55, 0.48, 0.40), step(0.5, vK));
    gl_FragColor = vec4(col, 0.92);
  }
`;

const insectOn = { value: 0 };

function ensureRoot(scene: THREE.Object3D): THREE.Group {
  if (root && root.parent) return root;
  root = new THREE.Group();
  root.name = 'tf-phone-life';
  scene.add(root);
  return root;
}

function ensureBirds(parent: THREE.Group): void {
  if (birdMesh) return;
  for (let i = 0; i < BIRD_N; i++) {
    birds.push({
      x: (Math.random() - 0.5) * 24,
      y: 8 + Math.random() * 10,
      z: (Math.random() - 0.5) * 24,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 0.4,
      vz: (Math.random() - 0.5) * 2,
      flush: 0,
    });
  }
  const geo = new THREE.PlaneGeometry(0.55, 0.22);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: fx.time, uBat: birdTint },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uBat;
      varying float vA;
      void main() {
        float id = float(gl_InstanceID);
        float flap = sin(uTime * 14.0 + id * 1.7) * 0.35;
        vec3 p = position;
        p.y += abs(p.x) * flap;
        p.x *= 1.0 + flap * 0.15;
        vA = 0.75 + 0.25 * (1.0 - uBat);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: BIRD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  birdMesh = new THREE.InstancedMesh(geo, mat, BIRD_N);
  birdMesh.name = 'tf-life-birds';
  birdMesh.frustumCulled = false;
  birdMesh.renderOrder = 3;
  birdMesh.visible = false;
  parent.add(birdMesh);
}

function ensureInsects(parent: THREE.Group): void {
  if (insectPoints) return;
  const pos = new Float32Array(INSECT_N * 3);
  const seeds = new Float32Array(INSECT_N);
  for (let i = 0; i < INSECT_N; i++) {
    const ang = (i / INSECT_N) * Math.PI * 2;
    const rad = 1.5 + (i % 9) * 0.85;
    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = 0.5 + (i % 6) * 0.28;
    pos[i * 3 + 2] = Math.sin(ang) * rad;
    seeds[i] = i / INSECT_N;
    insects.push({ x: pos[i * 3]!, y: pos[i * 3 + 1]!, z: pos[i * 3 + 2]!, seed: seeds[i]! });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  insectPoints = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { uTime: fx.time, uOn: insectOn },
      vertexShader: INSECT_VERT,
      fragmentShader: INSECT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  insectPoints.name = 'tf-life-insects';
  insectPoints.frustumCulled = false;
  insectPoints.renderOrder = 5;
  insectPoints.visible = false;
  parent.add(insectPoints);
}

function ensureFauna(parent: THREE.Group): void {
  if (faunaMesh) return;
  for (let i = 0; i < FAUNA_N; i++) {
    const ang = (i / FAUNA_N) * Math.PI * 2;
    const rad = 38 + (i % 4) * 9;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    fauna.push({ x, z, ox: x, oz: z, flee: 0, kind: i % 2 });
  }
  const geo = new THREE.PlaneGeometry(0.9, 0.7);
  const kinds = new Float32Array(FAUNA_N);
  for (let i = 0; i < FAUNA_N; i++) kinds[i] = fauna[i]!.kind;
  geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 1));
  faunaMesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      vertexShader: FAUNA_VERT,
      fragmentShader: FAUNA_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    FAUNA_N,
  );
  faunaMesh.name = 'tf-life-fauna';
  faunaMesh.frustumCulled = false;
  faunaMesh.renderOrder = 2;
  faunaMesh.visible = false;
  parent.add(faunaMesh);
}

function ensureJump(parent: THREE.Group): void {
  if (jumpRing) return;
  jumpRing = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.55, 24),
    new THREE.MeshBasicMaterial({
      color: 0xa8d4e8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  jumpRing.name = 'tf-life-fish-ring';
  jumpRing.rotation.x = -Math.PI / 2;
  jumpRing.visible = false;
  jumpRing.renderOrder = 4;
  parent.add(jumpRing);
}

function stepBirds(dt: number, cam: THREE.Vector3, amount: number, bats: boolean): void {
  if (!birdMesh || amount < 0.04) {
    if (birdMesh) birdMesh.visible = false;
    return;
  }
  birdMesh.visible = true;
  birdTint.value = bats ? 1 : 0;
  birdHome.set(cam.x + 14, cam.y + (bats ? 9 : 14), cam.z - 10);
  const flush =
    Math.hypot(cam.x - (birdHome.x - 14), cam.z - (birdHome.z + 10)) < FLUSH_M ||
    Math.hypot(cam.x - birdHome.x, cam.z - birdHome.z) < FLUSH_M + 4;

  // Centre of mass
  let cx = 0, cy = 0, cz = 0;
  for (const b of birds) {
    cx += b.x;
    cy += b.y;
    cz += b.z;
  }
  cx /= BIRD_N;
  cy /= BIRD_N;
  cz /= BIRD_N;

  for (let i = 0; i < BIRD_N; i++) {
    const b = birds[i]!;
    if (flush) b.flush = Math.min(1, b.flush + dt * 1.8);
    else b.flush = Math.max(0, b.flush - dt * 0.35);

    // Separation
    let sx = 0, sy = 0, sz = 0;
    let ax = 0, ay = 0, az = 0;
    let nSep = 0;
    for (let j = 0; j < BIRD_N; j++) {
      if (j === i) continue;
      const o = birds[j]!;
      const dx = b.x - o.x;
      const dy = b.y - o.y;
      const dz = b.z - o.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 2.2 * 2.2 && d2 > 1e-4) {
        const inv = 1 / Math.sqrt(d2);
        sx += dx * inv;
        sy += dy * inv;
        sz += dz * inv;
        nSep++;
      }
      ax += o.vx;
      ay += o.vy;
      az += o.vz;
    }
    if (nSep > 0) {
      sx /= nSep;
      sy /= nSep;
      sz /= nSep;
    }
    ax = ax / (BIRD_N - 1) - b.vx;
    ay = ay / (BIRD_N - 1) - b.vy;
    az = az / (BIRD_N - 1) - b.vz;
    // Cohesion toward flock centre + home
    const hx = (cx + birdHome.x) * 0.5 - (birdHome.x + b.x);
    const hy = (cy + birdHome.y) * 0.5 - (birdHome.y + b.y);
    const hz = (cz + birdHome.z) * 0.5 - (birdHome.z + b.z);
    // Wait - bird positions are relative to birdHome. Keep them local.
    const cohX = cx - b.x;
    const cohY = cy - b.y;
    const cohZ = cz - b.z;
    void hx;
    void hy;
    void hz;

    b.vx += (sx * 1.4 + ax * 0.35 + cohX * 0.08) * dt;
    b.vy += (sy * 1.2 + ay * 0.3 + cohY * 0.06 + b.flush * 2.5) * dt;
    b.vz += (sz * 1.4 + az * 0.35 + cohZ * 0.08) * dt;
    // Soft bound
    b.vx += -b.x * 0.02 * dt;
    b.vy += (10 - b.y) * 0.04 * dt;
    b.vz += -b.z * 0.02 * dt;
    const sp = Math.hypot(b.vx, b.vy, b.vz);
    const maxSp = 6 + b.flush * 5;
    if (sp > maxSp) {
      b.vx = (b.vx / sp) * maxSp;
      b.vy = (b.vy / sp) * maxSp;
      b.vz = (b.vz / sp) * maxSp;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    tmp.position.set(birdHome.x + b.x, birdHome.y + b.y, birdHome.z + b.z);
    tmp.scale.setScalar(0.7 + amount * 0.4);
    if (sp > 0.05) {
      _v.set(b.vx, b.vy * 0.2, b.vz).normalize();
      tmp.lookAt(tmp.position.x + _v.x, tmp.position.y + _v.y, tmp.position.z + _v.z);
    }
    tmp.updateMatrix();
    birdMesh.setMatrixAt(i, tmp.matrix);
  }
  birdMesh.instanceMatrix.needsUpdate = true;

  if (flush && fx.time.value >= chirpAt) {
    chirpAt = fx.time.value + 2.5;
    audioEngine.play('animal-bird', { x: birdHome.x, y: birdHome.y, z: birdHome.z }, 0.35);
  }
}

function stepInsects(cam: THREE.Vector3, amount: number): void {
  if (!insectPoints) return;
  insectOn.value = amount;
  insectPoints.visible = amount > 0.04;
  if (!insectPoints.visible) return;
  insectPoints.position.set(cam.x, cam.y - 0.7, cam.z);
}

function stepFauna(dt: number, cam: THREE.Vector3, amount: number): void {
  if (!faunaMesh || amount < 0.04) {
    if (faunaMesh) faunaMesh.visible = false;
    return;
  }
  faunaMesh.visible = true;
  const originX = cam.x;
  const originZ = cam.z;
  for (let i = 0; i < FAUNA_N; i++) {
    const f = fauna[i]!;
    const wx = originX + f.x;
    const wz = originZ + f.z;
    const d = Math.hypot(cam.x - wx, cam.z - wz);
    if (d < FAUNA_FLEE_M) f.flee = Math.min(1, f.flee + dt * 1.2);
    else f.flee = Math.max(0, f.flee - dt * 0.25);
    if (f.flee > 0.05) {
      const ang = Math.atan2(f.z, f.x);
      f.x += Math.cos(ang) * f.flee * 9 * dt;
      f.z += Math.sin(ang) * f.flee * 9 * dt;
    } else {
      f.x += (f.ox - f.x) * Math.min(1, dt * 0.15);
      f.z += (f.oz - f.z) * Math.min(1, dt * 0.15);
    }
    const scale = (f.kind > 0.5 ? 0.55 : 1.05) * (0.7 + amount * 0.4);
    tmp.position.set(originX + f.x, cam.y - 1.05 + Math.sin(fx.time.value * 6 + i) * 0.03 * (1 - f.flee), originZ + f.z);
    tmp.scale.set(scale, scale * (1 + f.flee * 0.1), scale);
    tmp.rotation.set(0, Math.atan2(cam.x - tmp.position.x, cam.z - tmp.position.z), 0);
    tmp.updateMatrix();
    faunaMesh.setMatrixAt(i, tmp.matrix);
  }
  faunaMesh.instanceMatrix.needsUpdate = true;
}

function stepFish(dt: number, cam: THREE.Vector3, rate: number, waterY: number): void {
  if (!jumpRing) return;
  jumpNext -= dt;
  if (rate > 0.01 && jumpNext <= 0 && jumpT > 1.5) {
    jumpNext = 3.5 + Math.random() * 5;
    const ang = Math.random() * Math.PI * 2;
    const rad = 4 + Math.random() * 10;
    jumpRing.position.set(cam.x + Math.cos(ang) * rad, waterY + 0.04, cam.z + Math.sin(ang) * rad);
    jumpRing.visible = true;
    jumpT = 0;
    audioEngine.play('splash', { x: jumpRing.position.x, y: waterY, z: jumpRing.position.z }, 0.4);
  }
  jumpT += dt;
  if (jumpT < 1.4) {
    const k = jumpT / 1.4;
    const mat = jumpRing.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - k) * 0.55;
    jumpRing.scale.setScalar(0.6 + k * 2.2);
    jumpRing.visible = true;
  } else {
    jumpRing.visible = false;
  }
}

export function syncPhoneLife(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  opts: {
    tod: number;
    weather: Weather;
    cam?: THREE.Vector3 | null;
    scene?: THREE.Object3D | null;
    nearWater?: boolean;
    waterY?: number;
    dt?: number;
  },
): {
  birds: number;
  bats: number;
  insects: number;
  fauna: number;
  fish: number;
} {
  if (!opts.scene || !opts.cam) {
    return { birds: 0, bats: 0, insects: 0, fauna: 0, fish: 0 };
  }
  const parent = ensureRoot(opts.scene);
  ensureBirds(parent);
  ensureInsects(parent);
  ensureFauna(parent);
  ensureJump(parent);

  const gate = force !== 'off' && !budgetOff && lifeEnabled(q, soft, search);
  const dt = Math.min(0.05, Math.max(0, opts.dt ?? 1 / 30));

  if (!gate) {
    if (birdMesh) birdMesh.visible = false;
    if (insectPoints) insectPoints.visible = false;
    if (faunaMesh) faunaMesh.visible = false;
    if (jumpRing) jumpRing.visible = false;
    insectOn.value = 0;
    return { birds: 0, bats: 0, insects: 0, fauna: 0, fish: 0 };
  }

  // Freeze pins visibility (e2e); skip stepping so set()/jump()/flush() stick.
  if (frozen) {
    return {
      birds: birdMesh?.visible ? 1 : 0,
      bats: 0,
      insects: insectPoints?.visible ? 1 : 0,
      fauna: faunaMesh?.visible ? 1 : 0,
      fish: jumpRing?.visible ? 1 : 0,
    };
  }

  const birdsA = birdFlockAmount(opts.tod, opts.weather, true);
  const batsA = batFlockAmount(opts.tod, opts.weather, true);
  const insectsA = insectAmount(opts.tod, opts.weather, true);
  const faunaA = distantFaunaAmount(opts.tod, opts.weather, true);
  const fishA = fishJumpRate(opts.tod, opts.weather, !!opts.nearWater, true);

  const flock = Math.max(birdsA, batsA);
  stepBirds(dt, opts.cam, flock, batsA > birdsA);
  stepInsects(opts.cam, insectsA);
  stepFauna(dt, opts.cam, faunaA);
  stepFish(dt, opts.cam, fishA, opts.waterY ?? opts.cam.y - 1.2);

  return { birds: birdsA, bats: batsA, insects: insectsA, fauna: faunaA, fish: fishA };
}

export function lifeExtraDraws(): number {
  let n = 0;
  if (birdMesh?.visible) n += 1;
  if (insectPoints?.visible) n += 1;
  if (faunaMesh?.visible) n += 1;
  if (jumpRing?.visible) n += 1;
  return n;
}

export function lifeExtraTris(): number {
  let t = 0;
  if (birdMesh?.visible) t += LIFE_EXTRA.trisBird;
  if (insectPoints?.visible) t += LIFE_EXTRA.trisInsect;
  if (faunaMesh?.visible) t += LIFE_EXTRA.trisFauna;
  if (jumpRing?.visible) t += 48;
  return t;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneLife?: unknown }).__tfPhoneLife = {
    read: () => ({
      birds: birdMesh?.visible ? 1 : 0,
      insects: insectPoints?.visible ? 1 : 0,
      fauna: faunaMesh?.visible ? 1 : 0,
      fish: jumpRing?.visible ? 1 : 0,
      flush: birds.reduce((m, b) => Math.max(m, b.flush), 0),
      extraDraws: lifeExtraDraws(),
      extraTris: lifeExtraTris(),
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        if (birdMesh) birdMesh.visible = false;
        if (insectPoints) insectPoints.visible = false;
        if (faunaMesh) faunaMesh.visible = false;
        if (jumpRing) jumpRing.visible = false;
        insectOn.value = 0;
      }
    },
    set: (birdsOn: number, insectsOn: number, faunaOn: number) => {
      if (birdMesh) birdMesh.visible = birdsOn > 0.04;
      insectOn.value = insectsOn;
      if (insectPoints) insectPoints.visible = insectsOn > 0.04;
      if (faunaMesh) faunaMesh.visible = faunaOn > 0.04;
    },
    flush: () => {
      for (const b of birds) b.flush = 1;
    },
    jump: (cam?: { x: number; y: number; z: number }, waterY = 0) => {
      if (!jumpRing) return;
      const c = cam ?? { x: 0, y: 0, z: 0 };
      jumpRing.position.set(c.x + 6, waterY + 0.04, c.z + 4);
      jumpRing.visible = true;
      jumpRing.scale.setScalar(0.8);
      (jumpRing.material as THREE.MeshBasicMaterial).opacity = 0.55;
      jumpT = 0;
      jumpNext = 8;
      audioEngine.play('splash', { x: jumpRing.position.x, y: waterY, z: jumpRing.position.z }, 0.4);
    },
    freeze: () => {
      frozen = true;
    },
  };
}
