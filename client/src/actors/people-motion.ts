/**
 * Shared human motion for the player and villagers. Pure numbers — no three.js.
 *
 * One rig contract (hip → knee → foot, shoulder → elbow) already driven by Poser +
 * Grounding. This module only fills the pose the rig plays:
 *  - idle: a breath you can see, and a slow weight shift
 *  - walk / run: arms swing opposite the legs; feet stay Grounding's job (planted IK)
 *  - turn-in-place: the torso and head lead, the feet stay
 *  - look-at and dialogue gestures (nod, open hand, point, shrug)
 *  - a short crossfade when the clip changes
 *
 * Hero / Adam meshes and horse gaits are not built here. `?people=0` turns the
 * overlay off. Villager body types, garments and phone LODs live in the same
 * module so the lineup and the budget stay one decision.
 */

export type PeopleClip = 'idle' | 'walk' | 'run' | 'sprint' | 'talk' | 'turn';
export type Gesture = 'nod' | 'open' | 'point' | 'shrug';
export type BodyKind = 'average' | 'stocky' | 'lean' | 'tall' | 'broad' | 'slight';
export type Garment = 'vest' | 'coat' | 'neckerchief' | 'suspenders';
export type PeopleLod = 'near' | 'mid' | 'far';

export interface PeopleSample {
  breath: number;
  torsoRX: number;
  torsoRY: number;
  torsoRZ: number;
  headRX: number;
  headRY: number;
  sLx: number;
  sRx: number;
  sLz: number;
  sRz: number;
  eLx: number;
  eRx: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export function blankSample(): PeopleSample {
  return {
    breath: 0, torsoRX: 0, torsoRY: 0, torsoRZ: 0, headRX: 0, headRY: 0,
    sLx: 0, sRx: 0, sLz: 0, sRz: 0, eLx: 0, eRx: 0,
  };
}

function addInto(a: PeopleSample, b: PeopleSample): PeopleSample {
  return {
    breath: a.breath + b.breath,
    torsoRX: a.torsoRX + b.torsoRX,
    torsoRY: a.torsoRY + b.torsoRY,
    torsoRZ: a.torsoRZ + b.torsoRZ,
    headRX: a.headRX + b.headRX,
    headRY: a.headRY + b.headRY,
    sLx: a.sLx + b.sLx,
    sRx: a.sRx + b.sRx,
    sLz: a.sLz + b.sLz,
    sRz: a.sRz + b.sRz,
    eLx: a.eLx + b.eLx,
    eRx: a.eRx + b.eRx,
  };
}

/** Chest rise (~1.8 cm) and a hip sway the shoulders answer. `scale` is 1 adult, smaller for a child. */
export function peopleIdle(t: number, seed: number, scale = 1): PeopleSample {
  const s = Number.isFinite(scale) ? scale : 1;
  const breath = Math.sin(t * 2.15 + seed) * 0.018 * s;
  const shift = Math.sin(t * 0.72 + seed * 0.37) * 0.11 * s;
  return {
    breath,
    torsoRX: breath * 1.6,
    torsoRY: -shift * 0.15,
    torsoRZ: shift,
    headRX: -breath * 0.55,
    headRY: -shift * 0.5,
    sLx: 0,
    sRx: 0,
    sLz: shift * 0.45,
    sRz: -shift * 0.45,
    eLx: 0,
    eRx: 0,
  };
}

/**
 * Arm swing opposite the legs Grounding writes (`hLx = -sin(phase)`).
 * Positive shoulder X swings the arm forward, same as a positive hip X swings the leg forward,
 * so the arm uses `+sin` while that leg uses `-sin`. Elbows bend more on the backswing, and more when running.
 * Feet are intentionally absent: Grounding plants them.
 */
export function peopleGait(phase: number, speed: number, clip: 'walk' | 'run' | 'sprint', scale = 1): PeopleSample {
  const s = Number.isFinite(scale) ? scale : 1;
  const run = clip === 'sprint' ? 1 : clip === 'run' ? 0.72 : clamp((speed - 0.5) / 2.4, 0, 0.28);
  const swing = Math.sin(phase);
  const amp = (1.02 + 0.28 * run) * s;
  return {
    breath: Math.abs(Math.cos(phase)) * (0.01 + 0.012 * run) * s,
    torsoRX: (0.04 + 0.1 * run) * s,
    torsoRY: -swing * (0.14 + 0.06 * run) * s,
    torsoRZ: Math.cos(phase) * (0.045 + 0.02 * run) * s,
    headRX: -0.02 * run,
    headRY: swing * 0.05 * s,
    sLx: swing * amp,
    sRx: -swing * amp,
    sLz: 0.1 * s,
    sRz: -0.1 * s,
    eLx: -0.38 - 0.62 * run - Math.max(0, -swing) * 0.28,
    eRx: -0.38 - 0.62 * run - Math.max(0, swing) * 0.28,
  };
}

/** Torso and head lead a turn; arms counterbalance. Feet are not in this pose. */
export function peopleTurn(turnRate: number, scale = 1): PeopleSample {
  const s = Number.isFinite(scale) ? scale : 1;
  const y = clamp(turnRate, -3.2, 3.2) * 0.16 * s;
  const o = blankSample();
  o.torsoRY = y;
  o.headRY = y * 0.62;
  o.sLz = -y * 0.55;
  o.sRz = -y * 0.2;
  return o;
}

/** Head takes most of a look, the chest takes the rest, so the turn reads at play distance. */
export function peopleLook(yaw: number, pitch: number): { headRX: number; headRY: number; torsoRX: number; torsoRY: number } {
  const y = clamp(yaw, -1.2, 1.2);
  const p = clamp(pitch, -0.4, 0.4);
  return { headRY: y * 0.74, torsoRY: y * 0.32, headRX: p * 0.85, torsoRX: p * 0.18 };
}

const GESTURES: readonly Gesture[] = ['open', 'nod', 'point', 'shrug'];

/** One gesture at a time, ~2.6 s each, stable for a seed. */
export function gestureAt(t: number, seed: number): Gesture {
  const span = 2.6;
  const u = Math.floor((t + seed * 1.7) / span);
  const i = ((u % 4) + 4) % 4;
  return GESTURES[i]!;
}

export function peopleGesture(kind: Gesture, t: number, seed: number): PeopleSample {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.1 + seed);
  const o = blankSample();
  if (kind === 'nod') {
    o.headRX = 0.28 * Math.sin(t * 3.6 + seed);
    o.torsoRX = 0.06 * Math.sin(t * 3.6 + seed);
    return o;
  }
  if (kind === 'open') {
    o.sLx = -0.85;
    o.sLz = 0.7;
    o.eLx = -0.42;
    o.sRx = -0.9 - 0.28 * pulse;
    o.sRz = -0.7;
    o.eRx = -0.45;
    o.torsoRX = 0.05;
    o.headRX = 0.06 * Math.sin(t * 2.4 + seed);
    return o;
  }
  if (kind === 'point') {
    o.sRx = -1.45;
    o.sRz = -0.2;
    o.eRx = -0.2;
    o.sLx = -0.4;
    o.sLz = 0.2;
    o.eLx = -0.85;
    o.headRY = 0.18;
    o.torsoRY = 0.1;
    return o;
  }
  o.sLx = -0.42;
  o.sLz = 0.95;
  o.eLx = -1.35;
  o.sRx = -0.42;
  o.sRz = -0.95;
  o.eRx = -1.35;
  o.torsoRX = -0.08;
  o.headRX = 0.14;
  return o;
}

export function addSamples(a: PeopleSample, b: PeopleSample): PeopleSample {
  return addInto(a, b);
}

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

export function lerpSample(a: PeopleSample, b: PeopleSample, u: number): PeopleSample {
  const k = (x: number, y: number) => lerp(x, y, u);
  return {
    breath: k(a.breath, b.breath),
    torsoRX: k(a.torsoRX, b.torsoRX),
    torsoRY: k(a.torsoRY, b.torsoRY),
    torsoRZ: k(a.torsoRZ, b.torsoRZ),
    headRX: k(a.headRX, b.headRX),
    headRY: k(a.headRY, b.headRY),
    sLx: k(a.sLx, b.sLx),
    sRx: k(a.sRx, b.sRx),
    sLz: k(a.sLz, b.sLz),
    sRz: k(a.sRz, b.sRz),
    eLx: k(a.eLx, b.eLx),
    eRx: k(a.eRx, b.eRx),
  };
}

export const BLEND_SEC = 0.18;

/** Crossfade the locomotion overlay when the clip name changes. First sample is immediate. */
export class PeopleBlend {
  clip = '';
  /** 0 at a clip change, 1 once the crossfade has finished. */
  w = 1;
  private prev: PeopleSample | null = null;
  private last: PeopleSample = blankSample();

  step(clip: string, dt: number, next: PeopleSample): PeopleSample {
    if (clip !== this.clip) {
      this.prev = this.clip ? this.last : null;
      this.clip = clip;
      this.w = this.prev ? 0 : 1;
    }
    const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    this.w = Math.min(1, this.w + stepDt / BLEND_SEC);
    const u = this.w * this.w * (3 - 2 * this.w);
    const out = this.prev && this.w < 1 ? lerpSample(this.prev, next, u) : next;
    this.last = out;
    return out;
  }
}

export function peopleOn(search = ''): boolean {
  return !/[?&]people=0(?:&|$)/.test(search);
}

/** Clips whose arms replace the base pose. Idle and turn only add a sway. */
export function armsAreSet(clip: string): boolean {
  return clip === 'walk' || clip === 'run' || clip === 'sprint' || clip === 'talk' || clip.startsWith('talk:');
}

export function profileScale(profile: 'adult' | 'child' | 'toddler'): number {
  return profile === 'toddler' ? 0.7 : profile === 'child' ? 0.86 : 1;
}

/* ---- villagers: one skeleton, different bodies and clothes, cheaper far away ---- */

const BODIES: readonly BodyKind[] = ['average', 'stocky', 'lean', 'tall', 'broad', 'slight'];

export function bodyKind(h: number, child: boolean, elder: boolean): BodyKind {
  const u = ((h % 1) + 1) % 1;
  if (child) return 'average';
  if (elder) return u < 0.5 ? 'slight' : 'stocky';
  return BODIES[Math.floor(u * BODIES.length) % BODIES.length]!;
}

/** Width / height / depth / shoulder reach. Height stays near 1 so a crowd reads as people, not clones. */
export function bodyScale(kind: BodyKind): { x: number; y: number; z: number; shoulder: number } {
  switch (kind) {
    case 'stocky': return { x: 1.14, y: 0.96, z: 1.08, shoulder: 1.16 };
    case 'lean': return { x: 0.9, y: 1.06, z: 0.92, shoulder: 0.9 };
    case 'tall': return { x: 0.96, y: 1.1, z: 0.94, shoulder: 1.02 };
    case 'broad': return { x: 1.18, y: 1.0, z: 1.08, shoulder: 1.22 };
    case 'slight': return { x: 0.88, y: 0.97, z: 0.9, shoulder: 0.86 };
    default: return { x: 1, y: 1, z: 1, shoulder: 1 };
  }
}

export function garmentFor(h: number, female: boolean, elder: boolean): Garment {
  const u = ((h % 1) + 1) % 1;
  if (elder) return u < 0.55 ? 'coat' : 'neckerchief';
  const row: readonly Garment[] = female
    ? ['neckerchief', 'vest', 'coat', 'suspenders']
    : ['vest', 'coat', 'suspenders', 'neckerchief'];
  return row[Math.floor(u * row.length) % row.length]!;
}

/** Wool, linen, leather, a red neck cloth. Readable against the tunic, no neon. */
export const GARMENT_COLOR: Record<Garment, string> = {
  vest: '#3e2a22',
  coat: '#2a3036',
  neckerchief: '#8c2c24',
  suspenders: '#6b4424',
};

/** Play distance keeps the face. Past 12 m the mid rig. Past 26 m the far mesh. */
export function peopleLod(distance: number): PeopleLod {
  if (!Number.isFinite(distance) || distance < 12) return 'near';
  if (distance < 26) return 'mid';
  return 'far';
}

export function lodLatheSegments(lod: PeopleLod): number {
  return lod === 'near' ? 12 : lod === 'mid' ? 8 : 6;
}

export function lodRadial(lod: PeopleLod): number {
  return lod === 'near' ? 8 : lod === 'mid' ? 6 : 5;
}

export function lodFaceDetail(lod: PeopleLod): 'near' | 'far' {
  return lod === 'near' ? 'near' : 'far';
}

/** Drawn triangles per villager the phone path should stay under. Near includes the face. */
/** Measured 2026-12-13 on the studio lineup: near 5.3k–6.4k tris and 1–2 calls; far rest geometry ~3.7k tris, flattened to 1 call in the game. */
export const NPC_TRI_BUDGET = { near: 7200, mid: 4600, far: 4000 } as const;
