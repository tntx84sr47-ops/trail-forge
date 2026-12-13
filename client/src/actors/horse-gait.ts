/**
 * Horse gaits for the live anatomical rig (presentation only).
 *
 * The old path swung every leg on a sine (`sampleAnimal`). A sine never plants, so the hoof
 * slid for the whole stride and a gallop was four legs flailing in the same rhythm.
 *
 * This module is the footfall clock:
 *   walk   — 4-beat, lateral sequence LH → LF → RH → RF, no suspension
 *   trot   — 2-beat diagonal (LF+RH, RF+LH), a short suspension between the beats
 *   canter — 3-beat right lead: LH, then the RH+LF diagonal, then the leading RF, then a suspension
 *   gallop — transverse 4-beat right lead: LH, RH, LF, RF, then a real suspension (all four off)
 *
 * Phase advances by distance / stride. During stance the hoof's along-track offset changes at
 * exactly −speed, so the world position of a planted hoof stays put. Gait weights ease between
 * bands; once a single gait has settled, that lock is exact. A crossfade still mixes two
 * shapes, so a few centimetres of slip during the blend is expected and tested as a bound,
 * not as zero.
 *
 * No `three` import: root tests load this file directly.
 */
export type GaitName = 'walk' | 'trot' | 'canter' | 'gallop';
export type HorseDetail = 'near' | 'mid';

const GAITS: readonly GaitName[] = ['walk', 'trot', 'canter', 'gallop'];

/** Local metres. Hip to knee matches the sculpt split (KNEE_Y −0.55); knee to hoof matches the loft. */
export const HORSE_LEG = { upper: 0.55, lower: 0.58 } as const;
const LEG_LEN = HORSE_LEG.upper + HORSE_LEG.lower;

/** Leg index is FL, FR, HL, HR — the same order as `motionLegs` on the horse mesh. */
const LEG_X = [0.4, 0.4, -0.5, -0.5] as const;
const LEG_Z = [0.22, -0.22, 0.24, -0.24] as const;

interface GaitDef {
  /** Stance-start (footfall) as a fraction of the cycle, per leg. */
  offset: readonly [number, number, number, number];
  /** Fraction of the cycle the hoof is on the ground. */
  duty: number;
  /** Half the stance travel, local metres. Kept inside what a straight leg can reach. */
  reach: number;
  /** Peak hoof clearance in the swing, local metres. */
  lift: number;
}

export const GAIT_DEF: Record<GaitName, GaitDef> = {
  walk: { offset: [0.25, 0.75, 0, 0.5], duty: 0.64, reach: 0.3, lift: 0.1 },
  trot: { offset: [0, 0.5, 0.5, 0], duty: 0.44, reach: 0.36, lift: 0.16 },
  canter: { offset: [0.32, 0.56, 0, 0.28], duty: 0.3, reach: 0.4, lift: 0.2 },
  gallop: { offset: [0.34, 0.48, 0, 0.12], duty: 0.24, reach: 0.44, lift: 0.26 },
};

export function gaitStride(gait: GaitName): number {
  const d = GAIT_DEF[gait];
  return (2 * d.reach) / d.duty;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const frac = (x: number) => {
  const f = x - Math.floor(x);
  return f < 0 ? f + 1 : f;
};

/** `?horsegait=0` keeps the old sine legs. `?horselod=near|mid|0` forces the sculpt detail. */
export function horseQuery(search: string): { gait: boolean; lod: HorseDetail | null } {
  const gait = !/(?:^|[?&])horsegait=0(?:&|$)/.test(search);
  let lod: HorseDetail | null = null;
  if (/(?:^|[?&])horselod=mid(?:&|$)/.test(search)) lod = 'mid';
  else if (/(?:^|[?&])horselod=(?:near|0)(?:&|$)/.test(search)) lod = 'near';
  return { gait, lod };
}

export function horseGaitOn(): boolean {
  const search = typeof location === 'undefined' ? '' : location.search;
  return horseQuery(search).gait;
}

/**
 * Near sculpt up close and on the horse you are riding; mid past ~16 m so a second horse
 * does not pay the full triangle count. `lite` (Low / battery / software GL) is always mid
 * unless the page forces `horselod=near`.
 */
export function horseDetail(distance: number, mounted: boolean, prev: HorseDetail | undefined, lite: boolean, search?: string): HorseDetail {
  const q = horseQuery(search ?? (typeof location === 'undefined' ? '' : location.search));
  if (q.lod === 'near') return 'near';
  if (lite || q.lod === 'mid') return 'mid';
  if (mounted) return 'near';
  const d = Number.isFinite(distance) ? distance : 0;
  if (prev === 'mid') return d < 11 ? 'near' : 'mid';
  if (prev === 'near') return d > 18 ? 'mid' : 'near';
  return d > 16 ? 'mid' : 'near';
}

export interface GaitWeights {
  walk: number;
  trot: number;
  canter: number;
  gallop: number;
}

/** Bands in world m/s. A ridden trail horse (~8 m/s) is a gallop; a loose walk stays a walk. */
export function gaitWeights(speed: number): GaitWeights {
  const v = clamp(speed, 0, 16);
  const moving = smooth((v - 0.12) / 0.5);
  const trot = smooth((v - 1.7) / 0.85);
  const canter = smooth((v - 3.45) / 1.05);
  const gallop = smooth((v - 6.15) / 1.25);
  return {
    walk: moving * (1 - trot),
    trot: moving * trot * (1 - canter),
    canter: moving * trot * canter * (1 - gallop),
    gallop: moving * trot * canter * gallop,
  };
}

export function dominantGait(w: GaitWeights): 'idle' | GaitName {
  let best: 'idle' | GaitName = 'idle';
  let n = 0.04;
  for (const g of GAITS) {
    if (w[g] > n) {
      n = w[g];
      best = g;
    }
  }
  return best;
}

export interface HoofSample {
  forward: number;
  lift: number;
  stance: boolean;
}

/**
 * One hoof in one gait. `forward` is local +X (the horse's nose). During stance it runs from
 * +reach to −reach at a constant slope of −stride per cycle, which is what cancels the body's speed.
 */
export function hoofAt(gait: GaitName, phase: number, index: number, out: HoofSample): HoofSample {
  const d = GAIT_DEF[gait];
  const u = frac((Number.isFinite(phase) ? phase : 0) - (d.offset[index] ?? 0));
  const stride = gaitStride(gait);
  if (u < d.duty) {
    out.forward = d.reach - u * stride;
    out.lift = 0;
    out.stance = true;
    return out;
  }
  const q = (u - d.duty) / (1 - d.duty);
  const q2 = q * q;
  const q3 = q2 * q;
  const half = d.reach;
  // Cubic Hermite: leaves −reach at the liftoff speed and arrives at +reach at the same speed.
  const vel = -stride * (1 - d.duty);
  out.forward = (2 * q3 - 3 * q2 + 1) * -half + (q3 - 2 * q2 + q) * vel + (-2 * q3 + 3 * q2) * half + (q3 - q2) * vel;
  out.lift = d.lift * Math.sin(Math.PI * q) ** 2;
  out.stance = false;
  return out;
}

export interface LegAngles {
  hip: number;
  knee: number;
  /** Hoof height above the reference ground, local metres. 0 = planted on flat ground. */
  footY: number;
}

/** Two-bone law of cosines. Fore knee folds back (negative); hind hock folds under the belly (positive). */
export function solveHorseLeg(forward: number, down: number, hind: boolean): { hip: number; knee: number } {
  const upper = HORSE_LEG.upper;
  const lower = HORSE_LEG.lower;
  const bend = hind ? 1 : -1;
  const raw = Math.hypot(forward, down);
  const reach = clamp(raw, Math.abs(upper - lower) + 1e-4, upper + lower - 1e-4);
  const joint = bend * Math.acos(clamp((reach * reach - upper * upper - lower * lower) / (2 * upper * lower), -1, 1));
  const hip = Math.atan2(forward, Math.max(0.02, down)) - Math.atan2(lower * Math.sin(joint), upper + lower * Math.cos(joint));
  return { hip, knee: joint };
}

function footFromLeg(hip: number, knee: number): { x: number; y: number } {
  const upper = HORSE_LEG.upper;
  const lower = HORSE_LEG.lower;
  const ang = hip + knee;
  return {
    x: Math.sin(hip) * upper + Math.sin(ang) * lower,
    y: -Math.cos(hip) * upper - Math.cos(ang) * lower,
  };
}

export interface HoofPose extends HoofSample {
  hip: number;
  knee: number;
  footY: number;
}

export interface HorsePose {
  phase: number;
  /** World m/s the clock was given. */
  speed: number;
  gait: 'idle' | GaitName;
  weights: GaitWeights;
  /** Body height offset, local metres. Negative = the back drops onto a reaching leg. */
  bob: number;
  /** Topline rock, radians. Positive = nose up. The body mesh has no lumbar joint, so the whole back rocks. */
  pitch: number;
  spine: number;
  neck: number;
  roll: number;
  /** Extra nod on the head pivot, opposite the topline so the gaze stays steady. */
  head: number;
  look: number;
  tail: number;
  /** 1 when no hoof is in stance. */
  suspension: number;
  hooves: HoofPose[];
}

export interface RiderSeat {
  y: number;
  pitch: number;
  roll: number;
  live: boolean;
}

const SEAT: RiderSeat = { y: 0, pitch: 0, roll: 0, live: false };
export function riderSeat(): RiderSeat {
  return SEAT;
}
export function publishRiderSeat(y: number, pitch: number, roll: number, live: boolean): void {
  SEAT.y = y;
  SEAT.pitch = pitch;
  SEAT.roll = roll;
  SEAT.live = live;
}
if (typeof window !== 'undefined') {
  (window as unknown as { __tfRiderSeat?: () => RiderSeat }).__tfRiderSeat = () => ({ ...SEAT });
}

let groundFn: ((x: number, z: number) => number) | null = null;
export function setHorseGround(fn: ((x: number, z: number) => number) | null): void {
  groundFn = fn;
}
export function horseGround(): ((x: number, z: number) => number) | null {
  return groundFn;
}

/** Hoof−body ground difference, local metres, written into `into` (no allocation). Positive = the hoof's ground is higher. */
export function sampleHoofGround(into: number[], x: number, z: number, y: number, yaw: number, scale: number, groundAt: (x: number, z: number) => number): void {
  const ref = groundAt(x, z);
  const base = Number.isFinite(ref) ? ref : y;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const sc = Math.max(0.25, scale);
  for (let i = 0; i < 4; i++) {
    const lx = LEG_X[i]! * sc;
    const lz = LEG_Z[i]! * sc;
    const gy = groundAt(x + lx * s - lz * c, z + lx * c + lz * s);
    const d = (Number.isFinite(gy) ? gy : base) - base;
    into[i] = clamp(d / sc, -0.28, 0.28);
  }
}

export class HorseGaitSim {
  private phase = 0;
  private time = 0;
  private readonly weights: GaitWeights = { walk: 0, trot: 0, canter: 0, gallop: 0 };
  private readonly scratch: HoofSample = { forward: 0, lift: 0, stance: true };
  private readonly hooves: HoofPose[] = [0, 1, 2, 3].map(() => ({ forward: 0, lift: 0, stance: true, hip: 0, knee: 0, footY: 0 }));
  readonly pose: HorsePose = {
    phase: 0,
    speed: 0,
    gait: 'idle',
    weights: { walk: 0, trot: 0, canter: 0, gallop: 0 },
    bob: 0,
    pitch: 0,
    spine: 0,
    neck: 0,
    roll: 0,
    head: 0,
    look: 0,
    tail: 0,
    suspension: 0,
    hooves: this.hooves,
  };

  /** `worldSpeed` m/s, `scale` of the mesh, `turn` rad/s, `ground` four local hoof−body heights or null. The returned pose is reused. */
  update(dt: number, worldSpeed: number, scale: number, turn = 0, ground: ArrayLike<number> | null = null, fear = 0): HorsePose {
    dt = clamp(dt, 0, 0.05);
    const speed = clamp(worldSpeed, 0, 16);
    const sc = Math.max(0.25, Number.isFinite(scale) ? scale : 1);
    this.time += dt;
    const target = gaitWeights(speed);
    const gain = 1 - Math.exp(-dt * 8);
    let sum = 0;
    for (const g of GAITS) {
      this.weights[g] += (target[g] - this.weights[g]) * gain;
      sum += this.weights[g];
    }
    const pose = this.pose;
    pose.speed = speed;
    pose.weights.walk = this.weights.walk;
    pose.weights.trot = this.weights.trot;
    pose.weights.canter = this.weights.canter;
    pose.weights.gallop = this.weights.gallop;
    pose.gait = dominantGait(this.weights);
    const moving = clamp(sum, 0, 1);
    if (moving < 0.04) {
      const breath = Math.sin(this.time * 1.5);
      pose.phase = this.phase;
      pose.bob = 0.012 * breath;
      pose.pitch = pose.spine = pose.neck = 0.012 * Math.sin(this.time * 0.8);
      pose.roll = 0;
      pose.head = 0.02 * Math.sin(this.time * 0.55) + clamp(fear, 0, 1) * 0.1;
      pose.look = 0;
      pose.tail = 0.04 * Math.sin(this.time * 1.2);
      pose.suspension = 0;
      for (const h of this.hooves) {
        h.forward = 0;
        h.lift = 0;
        h.stance = true;
        h.hip = 0;
        h.knee = 0;
        h.footY = pose.bob;
      }
      return pose;
    }
    let stride = 0;
    for (const g of GAITS) stride += this.weights[g] * gaitStride(g);
    stride = Math.max(0.4, stride / sum);
    const localSpeed = speed / sc;
    this.phase = frac(this.phase + (dt * localSpeed) / stride);
    pose.phase = this.phase;
    let stanceN = 0;
    for (let i = 0; i < 4; i++) {
      const h = this.hooves[i]!;
      let forward = 0;
      let lift = 0;
      let stanceW = 0;
      for (const g of GAITS) {
        const a = this.weights[g];
        if (a < 1e-4) continue;
        hoofAt(g, this.phase, i, this.scratch);
        forward += a * this.scratch.forward;
        lift += a * this.scratch.lift;
        stanceW += a * (this.scratch.stance ? 1 : 0);
      }
      h.forward = forward;
      h.lift = lift;
      h.stance = stanceW > 0.55 * sum;
      if (h.stance) stanceN++;
    }
    // Hip height: low enough that every planted hoof can still reach its own ground.
    let hip = LEG_LEN;
    if (stanceN === 0) hip = LEG_LEN + 0.055;
    else {
      let set = false;
      for (let i = 0; i < 4; i++) {
        const h = this.hooves[i]!;
        if (!h.stance) continue;
        const gnd = ground ? clamp(ground[i] ?? 0, -0.28, 0.28) : 0;
        const vertical = Math.sqrt(Math.max(0.04, LEG_LEN * LEG_LEN - h.forward * h.forward));
        const hMax = gnd + vertical;
        hip = set ? Math.min(hip, hMax) : hMax;
        set = true;
      }
    }
    pose.bob = hip - LEG_LEN;
    pose.suspension = stanceN === 0 ? 1 : 0;
    const ang = this.phase * Math.PI * 2;
    const w = this.weights;
    const pitch =
      (w.walk * 0.028 * Math.sin(ang) +
        w.trot * 0.04 * Math.sin(ang * 2) +
        w.canter * 0.05 * Math.sin(ang) +
        w.gallop * -0.06 * Math.cos(ang)) /
      sum;
    pose.pitch = pitch;
    pose.spine = pitch;
    pose.neck = pitch;
    const yawRate = clamp(turn, -3, 3);
    pose.roll = (yawRate * 0.03 + w.walk * 0.012 * Math.sin(ang)) / Math.max(sum, 0.25);
    pose.head = -0.72 * pitch + 0.012 * Math.sin(this.time * 1.3) + clamp(fear, 0, 1) * 0.08;
    pose.look = clamp(yawRate * 0.05, -0.2, 0.2);
    pose.tail = 0.16 * Math.sin(ang) * moving + clamp(speed / 10, 0, 1) * 0.08;
    for (let i = 0; i < 4; i++) {
      const h = this.hooves[i]!;
      const gnd = ground ? clamp(ground[i] ?? 0, -0.28, 0.28) : 0;
      const down = hip - gnd - (h.stance ? 0 : h.lift);
      const solved = solveHorseLeg(h.forward, Math.max(0.05, down), i >= 2);
      h.hip = solved.hip;
      h.knee = solved.knee;
      const fk = footFromLeg(h.hip, h.knee);
      h.footY = hip + fk.y;
    }
    return pose;
  }

  reset(): void {
    this.phase = 0;
    this.time = 0;
    this.weights.walk = this.weights.trot = this.weights.canter = this.weights.gallop = 0;
  }
}
