/**
 * C-B3 — ranged realism: gravity + drag + wind per projectile, from data/ranged.json.
 *
 * Before: every dart, net and stone flew the same (g, wind ×0.6, no drag) and the launch was corrected with a no-drag
 * guess (vy += g·T/2, vx += wind·1.8), so a strong wind or a slow net missed the reticle. Now:
 * - each tool has `drag` (linear, 1/s: a net brakes hard, a sling stone or a crossbow bolt hardly at all) and `wind`
 *   (how hard wind pushes it: a light net / dart drifts, a stone or bolt barely);
 * - flight is the exact closed form of v' = a − k·v, so the server tick, the aim preview and the solver agree whatever
 *   the step size (no Euler drift between a 50 ms tick and a 16 ms preview);
 * - `aimVelocity` corrects the launch direction until the arc passes through the reticle point (or, out of range,
 *   gets as close as it can), so the red reticle stays honest at the 35 m reach for every tool.
 * Projectiles without a `tool` (old saves, mid-flight) keep the legacy numbers (no drag, wind 0.6).
 */
import rangedJson from '../../data/ranged.json';

export const GRAVITY = 9.8;

export interface Ballistic {
  /** Linear drag (1/s). 0 = none. */
  drag: number;
  /** Wind acceleration factor (m/s² per unit of state.wind, along +x). */
  wind: number;
  /** Seconds before an unspent projectile is removed. */
  life: number;
}

export const LEGACY_BALLISTIC: Ballistic = { drag: 0, wind: 0.6, life: 2.8 };

type RangedRow = { drag?: number; wind?: number; life?: number };
const ROWS = rangedJson.weapons as Record<string, RangedRow>;

export function ballisticOf(tool: string | null | undefined): Ballistic {
  const r = tool ? ROWS[tool] : undefined;
  if (!r) return LEGACY_BALLISTIC;
  return { drag: r.drag ?? LEGACY_BALLISTIC.drag, wind: r.wind ?? LEGACY_BALLISTIC.wind, life: r.life ?? LEGACY_BALLISTIC.life };
}

export interface Body {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** One axis of v' = a − k·v after t seconds: [position offset, velocity]. */
function axis(v0: number, a: number, k: number, t: number): [number, number] {
  if (k < 1e-6) return [v0 * t + 0.5 * a * t * t, v0 + a * t];
  const e = Math.exp(-k * t);
  const vt = a / k;
  return [vt * t + ((v0 - vt) * (1 - e)) / k, vt + (v0 - vt) * e];
}

/** The body `t` seconds later (exact, any t). */
export function flight(b: Body, bal: Ballistic, wind: number, t: number): Body {
  const [dx, vx] = axis(b.vx, wind * bal.wind, bal.drag, t);
  const [dy, vy] = axis(b.vy, -GRAVITY, bal.drag, t);
  const [dz, vz] = axis(b.vz, 0, bal.drag, t);
  return { x: b.x + dx, y: b.y + dy, z: b.z + dz, vx, vy, vz };
}

/** Advance a projectile in place by dt. */
export function stepFlight<T extends Body>(pr: T, bal: Ballistic, wind: number, dt: number): T {
  const n = flight(pr, bal, wind, dt);
  pr.x = n.x;
  pr.y = n.y;
  pr.z = n.z;
  pr.vx = n.vx;
  pr.vy = n.vy;
  pr.vz = n.vz;
  return pr;
}

type V3 = { x: number; y: number; z: number };

/** Closest approach of the arc launched with `v` from `m` to `tgt` within the projectile's life: miss vector. */
function missOf(m: V3, v: V3, tgt: V3, bal: Ballistic, wind: number): V3 {
  const body: Body = { x: m.x, y: m.y, z: m.z, vx: v.x, vy: v.y, vz: v.z };
  const d2 = (t: number) => {
    const p = flight(body, bal, wind, t);
    return (p.x - tgt.x) ** 2 + (p.y - tgt.y) ** 2 + (p.z - tgt.z) ** 2;
  };
  const N = 48;
  let bi = 0;
  let bv = Infinity;
  for (let i = 0; i <= N; i++) {
    const v = d2((i / N) * bal.life);
    if (v < bv) {
      bv = v;
      bi = i;
    }
  }
  let lo = (Math.max(0, bi - 1) / N) * bal.life;
  let hi = (Math.min(N, bi + 1) / N) * bal.life;
  for (let i = 0; i < 24; i++) {
    const a = lo + (hi - lo) / 3;
    const b = hi - (hi - lo) / 3;
    if (d2(a) < d2(b)) hi = b;
    else lo = a;
  }
  const p = flight(body, bal, wind, (lo + hi) / 2);
  return { x: tgt.x - p.x, y: tgt.y - p.y, z: tgt.z - p.z };
}

/**
 * Launch velocity (|v| = speed) from `m` whose arc passes through `tgt`, compensating gravity, drag and wind.
 * Out of range it returns the closest arc found. Deterministic (fixed iterations, no randomness).
 */
export function aimVelocity(m: V3, tgt: V3, speed: number, bal: Ballistic, wind: number): V3 {
  const fromAngles = (yaw: number, pitch: number): V3 => ({
    x: Math.sin(yaw) * Math.cos(pitch) * speed,
    y: Math.sin(pitch) * speed,
    z: Math.cos(yaw) * Math.cos(pitch) * speed,
  });
  let best: V3 = { x: 0, y: 0, z: speed };
  let bestMiss = Infinity;
  const tryV = (v: V3): V3 => {
    const miss = missOf(m, v, tgt, bal, wind);
    const mm = Math.hypot(miss.x, miss.y, miss.z);
    if (mm < bestMiss) {
      bestMiss = mm;
      best = v;
    }
    return miss;
  };
  // 1) fixed point on the aim point: converges in 2–3 rounds for flat, fast shots
  const P = { x: tgt.x, y: tgt.y, z: tgt.z };
  for (let i = 0; i < 4 && bestMiss >= 0.02; i++) {
    const d = Math.hypot(P.x - m.x, P.y - m.y, P.z - m.z) || 1;
    const miss = tryV({ x: ((P.x - m.x) / d) * speed, y: ((P.y - m.y) / d) * speed, z: ((P.z - m.z) / d) * speed });
    P.x += miss.x;
    P.y += miss.y;
    P.z += miss.z;
  }
  if (bestMiss < 0.02) return best;
  // 2) Newton on (yaw, pitch) for lobbed shots (a slow, draggy net): miss split into sideways and vertical parts
  let yaw = Math.atan2(best.x, best.z);
  let pitch = Math.asin(Math.max(-1, Math.min(1, best.y / speed)));
  const err = (yw: number, pt: number): [number, number] => {
    const miss = tryV(fromAngles(yw, pt));
    return [miss.x * Math.cos(yw) - miss.z * Math.sin(yw), miss.y];
  };
  const h = 1e-3;
  for (let i = 0; i < 8 && bestMiss >= 0.02; i++) {
    const [e1, e2] = err(yaw, pitch);
    const [a1, a2] = err(yaw + h, pitch);
    const [b1, b2] = err(yaw, pitch + h);
    const j11 = (a1 - e1) / h, j21 = (a2 - e2) / h, j12 = (b1 - e1) / h, j22 = (b2 - e2) / h;
    const det = j11 * j22 - j12 * j21;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9) break;
    const dy = Math.max(-0.3, Math.min(0.3, -(j22 * e1 - j12 * e2) / det));
    const dp = Math.max(-0.3, Math.min(0.3, -(j11 * e2 - j21 * e1) / det));
    yaw += dy;
    pitch = Math.max(-1.4, Math.min(0.8, pitch + dp)); // the low arc (≤ ~45°): never a mortar lob
  }
  return best;
}

/** Miss distance (m) of `aimVelocity` for a target — for tests and the balance notes. */
export function aimMiss(m: V3, tgt: V3, speed: number, bal: Ballistic, wind: number): number {
  const v = aimVelocity(m, tgt, speed, bal, wind);
  const miss = missOf(m, v, tgt, bal, wind);
  return Math.hypot(miss.x, miss.y, miss.z);
}

// ── Aim assist values (FULL tier only) ───────────────────────────────────────────────────────────
export interface AimAssist {
  /** Half-angle (rad) of the cone in which a foe slows the look. 0 = no assist. */
  cone: number;
  /** Look-speed multiplier inside the cone (1 = no slow-down). */
  slow: number;
}

const ASSIST = rangedJson.aimAssist as Record<string, AimAssist>;

/**
 * Assist for an input: a gamepad on a FULL device gets a small slow-down cone; a mouse gets none (PC mouse = no
 * assist, queue C-B3); touch keeps today's reticle snap (aimFoeAt), so it is not covered here.
 */
export function aimAssistFor(input: 'gamepad' | 'mouse' | 'touch'): AimAssist {
  return ASSIST[input] ?? { cone: 0, slow: 1 };
}

const reachCache = new Map<string, number>();
/**
 * Farthest flat-ground distance (m, whole metres) a tool's projectile reaches in calm air, launched 1.2 m up at its
 * speed with the best elevation up to 45° (the solver's low arc), within its life. The weapon chip shows
 * min(this, the 35 m aim reach): a thrown net reads ~22 m, a blowpipe or bow the full 35 m.
 */
export function maxReach(tool: string, speed: number): number {
  const key = `${tool}:${speed}`;
  const hit = reachCache.get(key);
  if (hit !== undefined) return hit;
  const bal = ballisticOf(tool);
  let best = 0;
  for (let deg = 0; deg <= 45; deg += 1) {
    const th = (deg * Math.PI) / 180;
    const b0: Body = { x: 0, y: 1.2, z: 0, vx: 0, vy: speed * Math.sin(th), vz: speed * Math.cos(th) };
    for (let t = 0.02; t <= bal.life; t += 0.02) {
      const p = flight(b0, bal, 0, t);
      if (p.y <= 0) {
        best = Math.max(best, p.z);
        break;
      }
      if (t + 0.02 > bal.life) best = Math.max(best, p.z);
    }
  }
  const r = Math.floor(best);
  reachCache.set(key, r);
  return r;
}
