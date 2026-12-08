/**
 * OD-2b (COMBAT, claude5; owner 2026-12-05 «анимации бойцов и боссов примитивные») — body motion for mobs and bosses.
 *
 * The G7 creature / boss shaders already swing limbs per clip. What was missing is the body itself:
 * - a mob that wandered or walked home kept the *idle* clip and slid over the ground; the leg cycle ignored the real speed;
 * - a boss has no walk clip at all and glided when it approached;
 * - no lean into a run, no banking in turns, no hop when a mob notices you, no rear-back before a strike, no wobble
 *   when staggered, no settling when calmed.
 *
 * `Motion.step` measures each creature's real ground speed and turn rate from its drawn position, picks the leg clip
 * and its playback speed, and returns a body pose (offsets, lean, roll, squash) that the renderer layers on top of
 * the hit-reaction feel. View only, no rules; no three.js import (unit-tested in the root suite); no per-frame
 * allocations (one record per creature, reused; one shared output object).
 */

export type Kind = 'mob' | 'boss';
/** Hit shape of the attack being wound up / struck (data/bosses.json, data/mobs.json): circle = slam around itself,
 *  cone = sweep in front, strip = charge along a line. '' = unknown (generic pose). */
export type Shape = '' | 'circle' | 'cone' | 'strip';
/** Murk creatures that drift instead of walking (stage 2). */
export const FLOATERS: ReadonlySet<string> = new Set(['mist_wisp', 'murk_swarm', 'light_eater']);
export interface BodyPose {
  /** Leg clip for mobs ('idle' | 'walk' | 'run'); null = keep the mode's clip. */
  clip: 'idle' | 'walk' | 'run' | null;
  /** Shader clip playback speed (legs match the ground speed). */
  clipSpeed: number;
  /** Offsets in metres: up, and forward along the facing. */
  dy: number;
  fwd: number;
  /** Radians: lean forward (+) / back (−) around the local x axis; roll (bank) around the local z axis. */
  lean: number;
  roll: number;
  /** Radians: twist around the vertical axis on top of the facing (a sweep winds back, then swings through). */
  yawOff: number;
  /** Squash and stretch multipliers. */
  sxz: number;
  sy: number;
  /** Measured ground speed (m/s), for tests and stats. */
  speed: number;
  /** OD-2b: dust to kick up this frame (particle count, 0 = none) — boss footfalls and ground strikes. */
  dust: number;
  /** Where the dust goes, in metres forward of the body (a slam lands in front, a footfall under it). */
  dustFwd: number;
  /** …and metres to the right (a footfall lands under the left or the right foot in turn). */
  dustSide: number;
  /** S-5260b51: a foot came down this frame (any walking body; mob-render plays it for the big beasts). */
  foot?: boolean;
}

interface Rec {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  yawRate: number;
  gait: number;
  mode: string;
  t: number;
  seed: number;
  seen: boolean;
  /** Last drawn pose (eased toward the target, so mode changes never snap). */
  p: [number, number, number, number, number, number, number];
}
/** Pose easing rate (1/s): fast enough for a 0.3 s strike, slow enough to hide mode switches. */
export const EASE_RATE = 16;

/** Mob leg-speed references (m/s) at which the shader walk / run cycles look right. */
export const WALK_REF = 1.4;
export const RUN_REF = 4.2;
export const WALK_MIN = 0.25;
export const RUN_FROM = 2.4;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const ease = (f: number): number => Math.sin(Math.PI * clamp(f, 0, 1));

/** OD-2b stage 4: each boss moves in its own way on top of the shared poses (view only). */
export type BossStyle = '' | 'flyer' | 'serpent' | 'crab' | 'stag' | 'golem' | 'regal' | 'swagger' | 'blob';
export const BOSS_STYLE: Readonly<Record<string, BossStyle>> = {
  boss_squall: 'flyer', // wing beat, swoops into its dive
  boss_python_king: 'serpent', // body weaves, coils before the strike
  boss_il: 'serpent',
  boss_hermit_crab: 'crab', // scuttles sideways, shell spin
  boss_dark_deer: 'stag', // prances, lowers the antlers to sweep
  boss_white_elk: 'stag',
  boss_artel_golem: 'golem', // stiff, very heavy steps, machine judder
  boss_breakwood: 'golem',
  boss_murk_guardian: 'golem',
  boss_thorn_queen: 'regal', // glides, slow regal sway
  boss_captain_soot: 'swagger', // shoulder swagger, long step-lunge
  boss_soot_murk: 'swagger',
  boss_tinnik: 'blob', // mud jiggle, sinks into the ground on 'sink'
};

/** OD-2b stage 5: big and distinctive mobs reuse the boss styles at their own (smaller) size. Drifters keep their hover. */
export const MOB_STYLE: Readonly<Record<string, BossStyle>> = {
  touched_raven: 'flyer',
  cave_bat: 'flyer',
  touched_pike: 'serpent',
  touched_eel: 'serpent',
  touched_gator: 'serpent',
  ore_beetle: 'crab',
  harvestman_spider: 'crab',
  touched_boar: 'golem', // stocky, heavy-footed
  murk_guardian: 'golem',
  murk_slug: 'blob',
  shadow_leaper: 'stag', // bounds along
  artel_thug: 'swagger',
  artel_drover: 'swagger',
};

/**
 * Adds a boss's signature motion to the pose `o` (before easing). Returns an extra spin (radians) that is added after
 * easing: a full turn must not be eased back the long way.
 */
function signature(o: BodyPose, st: BossStyle, mode: string, t: number, tm: number, s: number, gait: number, amp: number, shape: Shape, teleDur: number): number {
  const moving = s > WALK_MIN && mode !== 'calmed' && mode !== 'defeated';
  const sp = Math.min(1, s / 3);
  const tf = mode === 'telegraph' ? clamp(t / (teleDur > 0 ? teleDur : 1.2), 0, 1) : 0;
  const af = mode === 'attack' ? clamp(t / (shape === 'strip' ? 0.5 : 0.45), 0, 1) : 0;
  const ae = mode === 'attack' ? ease(af) : 0;
  const foot = 1 - Math.abs(Math.sin(gait)); // 1 at a footfall
  let spin = 0;
  if (mode === 'calmed' || mode === 'defeated' || mode === 'sleep') return 0;
  switch (st) {
    case 'flyer': {
      const beat = Math.sin(tm * 7);
      o.sy *= 1 + 0.06 * beat;
      o.sxz *= 1 - 0.04 * beat;
      o.dy += 0.06 * amp * Math.max(0, beat);
      o.roll += Math.sin(tm * 1.3) * 0.07;
      if (shape === 'strip') o.lean += 0.3 * tf + 0.35 * ae; // tips into the dive
      break;
    }
    case 'serpent': {
      o.roll += Math.sin(tm * 2.1 + gait) * 0.09;
      o.yawOff += Math.sin(tm * 2.1 + gait + 1.2) * (moving ? 0.17 : 0.06);
      if (shape === 'cone') {
        // coil: squeeze down and widen, a quick rattle before the lash
        o.sy *= 1 - 0.12 * tf;
        o.sxz *= 1 + 0.09 * tf;
        o.yawOff += Math.sin(tm * 11) * 0.07 * tf;
      }
      break;
    }
    case 'crab': {
      if (moving) {
        o.yawOff += 0.9 * sp; // walks sideways
        o.dy += Math.abs(Math.sin(gait * 2)) * 0.04 * amp * sp;
        o.roll *= 0.4;
      }
      if (shape === 'strip' && mode === 'attack') spin = Math.PI * 2 * af * af * (3 - 2 * af); // shell spin
      if (shape === 'cone') o.yawOff -= 0.25 * tf; // claw raised wide
      break;
    }
    case 'stag': {
      if (moving) {
        o.dy += Math.abs(Math.sin(gait)) * 0.08 * amp * sp; // prance
        o.lean -= 0.05 * sp; // head held high
      }
      if (shape === 'cone') o.lean += 0.3 * tf + 0.15 * ae; // antlers lowered for the sweep
      break;
    }
    case 'golem': {
      o.roll *= 0.35;
      if (moving) o.dy -= 0.05 * amp * foot * sp; // heavier footfalls
      if (mode === 'telegraph') o.roll += (Math.sin(tm * 55) > 0 ? 1 : -1) * 0.014 * tf; // machine judder
      break;
    }
    case 'regal': {
      if (moving) o.dy += 0.04 * amp * foot * sp; // glides: cancels most of the footfall dip
      o.roll *= 0.5;
      o.yawOff += Math.sin(tm * 0.8) * 0.07;
      if (shape === 'circle') o.sy *= 1 + 0.06 * tf; // rises to release the spores
      break;
    }
    case 'swagger': {
      if (moving) {
        o.roll += Math.sin(gait) * 0.11 * sp;
        o.yawOff += Math.sin(gait) * 0.09 * sp;
      }
      if (shape === 'strip') o.fwd += 0.35 * amp * ae; // long step-lunge
      break;
    }
    case 'blob': {
      const j = moving ? Math.cos(gait * 2) * sp : Math.sin(tm * 3) * 0.4;
      o.sy *= 1 + 0.05 * j;
      o.sxz *= 1 - 0.035 * j;
      if (shape === 'circle') {
        // 'sink': melts down into the mud
        o.dy -= 0.15 * amp * ae;
        o.sy *= 1 - 0.1 * ae;
        o.sxz *= 1 + 0.1 * ae;
      }
      break;
    }
    default:
      break;
  }
  return spin;
}

export class Motion {
  private readonly recs = new Map<string, Rec>();
  private readonly out: BodyPose = { clip: null, clipSpeed: 1, dy: 0, fwd: 0, lean: 0, roll: 0, yawOff: 0, sxz: 1, sy: 1, speed: 0, dust: 0, dustFwd: 0, dustSide: 0 };
  private clock = 0;

  /** Call once per frame before the creatures' step. */
  tick(dt: number): void {
    this.clock += dt;
  }

  /**
   * One creature, one frame. `x, z, yaw` = its drawn (smoothed) pose; `mode` = its rule mode (MobMode / BossMode);
   * `size` ≈ its height in metres (amplitudes scale with it). `shape` = the current attack's hit shape and `teleDur`
   * its wind-up time (s), so the pose builds over the real telegraph; `float` = a Murk drifter (no legs).
   * `waiting` (C-B1e, rules `wt`): the creature waits its turn at the target — it paces at a walk, crouched and leaning
   * back with a slow sway, so a child can see it is not coming yet. The returned object is shared: read it at once.
   */
  step(uid: string, kind: Kind, mode: string, x: number, z: number, yaw: number, dt: number, size = 1, shape: Shape = '', teleDur = 0, float = false, style: BossStyle = '', waiting = false): BodyPose {
    let r = this.recs.get(uid);
    if (!r) {
      let h = 0;
      for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) | 0;
      r = { x, z, yaw, speed: 0, yawRate: 0, gait: 0, mode, t: 0, seed: (h >>> 0) % 1000 / 159, seen: true, p: [0, 0, 0, 0, 0, 1, 1] };
      this.recs.set(uid, r);
    }
    r.seen = true;
    if (dt > 0) {
      const d = Math.hypot(x - r.x, z - r.z);
      const v = d > 3 ? r.speed : d / dt; // a teleport (respawn, reload) is not a sprint
      const k = clamp(dt * 6, 0, 1);
      r.speed += (v - r.speed) * k;
      r.yawRate += (wrap(yaw - r.yaw) / dt - r.yawRate) * k;
    }
    r.x = x;
    r.z = z;
    r.yaw = yaw;
    const entered = mode !== r.mode;
    if (entered) {
      r.mode = mode;
      r.t = 0;
    } else r.t += dt;
    const o = this.out;
    const s = r.speed;
    const amp = clamp(size, 0.4, 6);
    const tm = this.clock + r.seed;
    // gait phase advances with the distance covered (feet do not skate)
    const stride = kind === 'boss' ? 1.1 * amp : 0.55 + 0.25 * amp;
    const foot0 = Math.floor(r.gait / Math.PI);
    r.gait += (s * dt) / stride * Math.PI;
    o.speed = s;
    o.dust = 0;
    o.dustFwd = 0;
    o.dustSide = 0;
    o.foot = false;
    o.clip = null;
    o.clipSpeed = 1;
    o.dy = 0;
    o.fwd = 0;
    o.lean = 0;
    o.roll = 0;
    o.yawOff = 0;
    // idle breathing (every creature, every mode unless replaced below)
    const breath = Math.sin(tm * (kind === 'boss' ? 1.4 : 2.2));
    o.sy = 1 + 0.018 * breath;
    o.sxz = 1 - 0.009 * breath;
    const moving = s > WALK_MIN;
    if (float && mode !== 'calmed' && mode !== 'dissolve' && mode !== 'sleep') {
      // Murk drifters hover and sway; they glide on purpose (no leg clip), tilting into their drift
      o.dy += 0.3 * amp + Math.sin(tm * 1.7) * 0.1 * amp;
      o.roll += Math.sin(tm * 1.1) * 0.08;
      o.lean += clamp(s / RUN_REF, 0, 1) * 0.25;
      o.sy *= 1 + 0.05 * Math.sin(tm * 2.6);
    } else if (kind === 'mob') {
      const legs = mode === 'idle' || mode === 'notice' || mode === 'recover' || mode === 'approach' || mode === 'flee';
      if (legs && moving) {
        const run = waiting ? s >= RUN_FROM : mode === 'approach' || mode === 'flee' || s >= RUN_FROM; // C-B1e: a waiting mob paces
        o.clip = run ? 'run' : 'walk';
        o.clipSpeed = clamp(s / (run ? RUN_REF : WALK_REF), 0.4, 2.6);
      } else if (legs && (mode === 'approach' || mode === 'flee')) o.clip = 'idle'; // standing: no running on the spot
    }
    if (moving && !float && mode !== 'calmed' && mode !== 'defeated' && mode !== 'dissolve' && mode !== 'sleep') {
      const sp = clamp(s / (kind === 'boss' ? 3 : RUN_REF), 0, 1.4);
      const step = Math.abs(Math.sin(r.gait));
      o.dy += (kind === 'boss' ? -0.05 * amp * (1 - step) : 0.04 * amp * step) * sp; // bosses dip on each heavy footfall
      o.lean += (kind === 'boss' ? 0.07 : 0.16) * sp;
      o.roll += Math.sin(r.gait) * (kind === 'boss' ? 0.045 : 0.03) * sp;
      o.roll += clamp(-r.yawRate * 0.06, -0.22, 0.22) * clamp(s / 2, 0, 1); // bank into turns
      if (mode === 'flee') o.lean += 0.08;
      if (Math.floor(r.gait / Math.PI) > foot0) o.foot = true; // S-5260b51
      // a boss's heavy footfall (the lowest point of the dip) kicks up a little dust
      if (kind === 'boss' && Math.floor(r.gait / Math.PI) > foot0) {
        o.dust = Math.round(6 + 3 * amp * Math.min(1, sp));
        o.dustSide = (Math.floor(r.gait / Math.PI) % 2 === 0 ? 0.35 : -0.35) * amp;
        o.dustFwd = 0.25 * amp;
      }
    }
    // a boss's ground strike throws a cloud where it lands
    if (kind === 'boss' && entered && mode === 'attack' && (shape === 'circle' || shape === 'strip')) {
      o.dust = Math.round((shape === 'circle' ? 10 : 6) + 3 * amp);
      o.dustFwd = (shape === 'circle' ? 0.9 : 1.4) * amp;
    }
    if (waiting && kind === 'mob' && mode === 'approach') {
      // C-B1e waiting its turn: crouched, weight back, head low, a slow pacing sway
      o.lean -= 0.12;
      o.sy *= 0.93;
      o.sxz *= 1.03;
      o.roll += Math.sin(tm * 2.4) * 0.05;
    }
    const t = r.t;
    switch (mode) {
      case 'notice': {
        // a small startled hop and a look up
        const f = t / 0.4;
        if (f < 1) {
          o.dy += 0.22 * amp * ease(f);
          o.lean -= 0.18 * ease(f);
        }
        break;
      }
      case 'telegraph': {
        const f = clamp(t / (teleDur > 0 ? teleDur : kind === 'boss' ? 1.2 : 0.8), 0, 1);
        const shake = Math.sin(tm * 38) * 0.025 * f * f;
        if (shape === 'circle') {
          // slam: rise tall, lean back, hold up high
          o.dy += 0.22 * amp * f;
          o.lean -= 0.12 * f;
          o.sy *= 1 + 0.09 * f;
          o.sxz *= 1 - 0.03 * f;
        } else if (shape === 'cone') {
          // sweep: wind the body back to one side and crouch
          o.yawOff -= 0.55 * f;
          o.lean -= 0.08 * f;
          o.sy *= 1 - 0.05 * f;
        } else if (shape === 'strip') {
          // charge: drop low, head down, paw the ground
          o.lean += 0.22 * f;
          o.sy *= 1 - 0.12 * f;
          o.sxz *= 1 + 0.06 * f;
          o.dy += Math.abs(Math.sin(tm * 13)) * 0.03 * amp * f;
        } else {
          // gather: rear back and crouch
          o.lean -= (kind === 'boss' ? 0.16 : 0.2) * f;
          o.sy *= 1 - 0.07 * f;
          o.sxz *= 1 + 0.05 * f;
        }
        o.roll += shake;
        break;
      }
      case 'attack': {
        const dur = shape === 'strip' ? 0.5 : kind === 'boss' ? 0.45 : 0.3;
        const f = t / dur;
        if (f < 1) {
          const e = ease(f);
          if (shape === 'circle') {
            // come down hard from the raised pose and squash on impact
            const down = clamp(f * 2.5, 0, 1);
            o.dy += 0.22 * amp * (1 - down) - 0.1 * amp * e;
            o.lean += 0.18 * e;
            o.sy *= 1 - 0.13 * e;
            o.sxz *= 1 + 0.09 * e;
          } else if (shape === 'cone') {
            // swing through from the wound-back side
            const sw = f * f * (3 - 2 * f);
            o.yawOff += -0.55 + 1.2 * sw - 0.65 * clamp((f - 0.7) / 0.3, 0, 1);
            o.lean += 0.14 * e;
            o.fwd += 0.15 * amp * e;
          } else if (shape === 'strip') {
            // burst forward along the line
            o.fwd += (kind === 'boss' ? 1.1 : 0.7) * amp * e;
            o.lean += 0.32 * e;
            o.sy *= 1 - 0.06 * e;
          } else {
            o.fwd += (kind === 'boss' ? 0.5 : 0.35) * amp * e;
            o.lean += 0.28 * e;
            o.sy *= 1 + 0.06 * e;
          }
        }
        break;
      }
      case 'stagger': {
        const k = Math.exp(-t * 2.2);
        o.roll += Math.sin(t * 17) * 0.22 * k;
        o.lean -= 0.12 * k;
        o.dy -= 0.06 * amp * k;
        break;
      }
      case 'phase': {
        // rear up, then slam down
        const f = clamp(t / 0.9, 0, 1);
        o.lean -= 0.3 * ease(Math.min(1, f * 1.4));
        o.dy += 0.25 * amp * ease(Math.min(1, f * 1.4));
        if (f > 0.7) o.sy *= 1 - 0.08 * ease((f - 0.7) / 0.3);
        break;
      }
      case 'calmed':
      case 'sleep': {
        // settle down and breathe slowly
        const f = clamp(t / 1.2, 0, 1);
        const slow = Math.sin(tm * 1.1);
        o.dy -= 0.08 * amp * f;
        o.lean += 0.08 * f;
        o.sy = 1 + 0.035 * slow;
        o.sxz = 1 - 0.015 * slow;
        break;
      }
      case 'defeated': {
        // Hardcore only: sag and tip over to one side
        const f = clamp(t / 1.1, 0, 1);
        const e = f * f * (3 - 2 * f);
        o.roll += 1.25 * e;
        o.dy -= 0.3 * amp * e;
        break;
      }
      case 'dissolve': {
        const f = clamp(t / 1, 0, 1);
        o.dy -= 0.25 * amp * f;
        o.sy *= 1 - 0.3 * f;
        break;
      }
      default:
        break;
    }
    const spin = style ? signature(o, style, mode, t, tm, s, r.gait, amp, shape, teleDur) : 0;
    const k = dt > 0 ? 1 - Math.exp(-dt * EASE_RATE) : 1;
    const q = r.p;
    o.dy = q[0] += (o.dy - q[0]) * k;
    o.fwd = q[1] += (o.fwd - q[1]) * k;
    o.lean = q[2] += (o.lean - q[2]) * k;
    o.roll = q[3] += (o.roll - q[3]) * k;
    o.yawOff = q[4] += (o.yawOff - q[4]) * k;
    o.sxz = q[5] += (o.sxz - q[5]) * k;
    o.sy = q[6] += (o.sy - q[6]) * k;
    o.yawOff += spin;
    return o;
  }

  /** Forget creatures that left (call after a frame's steps). */
  sweep(): void {
    for (const [k, r] of this.recs) {
      if (!r.seen) this.recs.delete(k);
      else r.seen = false;
    }
  }

  get size(): number {
    return this.recs.size;
  }
}

/** Apply a pose to an Object3D-like group whose yaw and base scale are already set (rotation order must be 'YXZ'). */
export function applyBody(
  g: { position: { x: number; y: number; z: number }; rotation: { x: number; y: number; z: number }; scale: { x: number; y: number; z: number }; userData?: Record<string, unknown> },
  yaw: number,
  p: BodyPose,
): void {
  // OD-2b flinch (feel.ts): a world-space tilt away from the blow → forward lean + side roll in the creature's frame
  const tx = (g.userData?.feelTx as number | undefined) ?? 0;
  const tz = (g.userData?.feelTz as number | undefined) ?? 0;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  g.position.x += Math.sin(yaw) * p.fwd;
  g.position.z += Math.cos(yaw) * p.fwd;
  g.position.y += p.dy;
  g.rotation.y += p.yawOff;
  g.rotation.x = p.lean + tx * s + tz * c; // along forward (sin yaw, cos yaw): top tips forward
  g.rotation.z = p.roll - tx * c + tz * s; // along the right side (−cos yaw, sin yaw): YXZ +z tips the top to the right
  g.scale.x *= p.sxz;
  g.scale.y *= p.sy;
  g.scale.z *= p.sxz;
}
