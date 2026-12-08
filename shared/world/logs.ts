/**
 * WORLD W-C1 (physics P2) — tree felling. A chopped tree no longer just vanishes: it falls away from the cutter (a hinge
 * at the stump), lands as a log, rolls down slopes, floats on lakes and rivers (and drifts down a river's surface),
 * can be pushed by walking into it, and stays in the world until someone picks it up ('action' next to it → wood).
 *
 * A small deterministic integrator in the shared sim (fixed sub-steps, no randomness), like ITEMS' drop-physics: the room
 * server, the host and every guest compute the same logs and the server's replicated `state.logs` is the authority.
 * Jolt (async, capped per process) is not needed for this; a Jolt body can replace `stepLog` later behind this file.
 * Non-violent: a falling log never hurts anyone, it only pushes walkers aside.
 */
import type { HeightContext } from '../terrain.ts';
import { nearestBank, riverCurrentAt, waterAt } from './water.ts';

export interface FelledLog {
  id: string;
  /** Stump (hinge) — the tree's base. */
  sx: number;
  sz: number;
  /** Log centre (on the axis). */
  x: number;
  y: number;
  z: number;
  /** Horizontal axis direction: (sin yaw, cos yaw), from the butt to the top. */
  yaw: number;
  /** Fall angle from upright: 0 = standing, π/2 = lying. */
  tilt: number;
  /** Angular speed of the fall, rad/s. */
  w: number;
  /** Rolling angle about the axis (render only, but deterministic). */
  roll: number;
  /** Velocity of the centre perpendicular-plus-along the ground, m/s. */
  vx: number;
  vz: number;
  len: number;
  r: number;
  phase: 'fall' | 'ground' | 'float' | 'rest';
  /** Wood it gives when picked up. */
  qty: number;
  /** Seconds it has been moving (falling, rolling, floating) since it was felled. */
  t: number;
}

export const LOG_PHYS = {
  g: 9.81,
  tilt0: 0.06, // rad — a tree starts leaning a little away from the last cut
  sub: 1 / 60,
  rollAcc: 5.2, // m/s² per unit slope across the axis (a rolling cylinder: 2/3 g)
  slideAcc: 1.2, // m/s² per unit slope along the axis (sliding, much harder)
  rollFric: 1.6, // 1/s on the ground
  floatFric: 0.5, // 1/s on water
  drift: 2.2, // m/s² per unit slope of a river's surface
  staticSlope: 0.12, // below this slope across the axis a resting log stays put
  restSpeed: 0.06, // m/s
  pushR: 0.45, // walker radius
  pushK: 0.85, // share of the walker's speed into the log
  pickR: 2.4, // m from the axis segment for 'action'
  maxLogs: 32, // oldest beyond this turns into a wood pile (never lost)
  swim: 1.3,
} as const;

export interface LogEnv {
  ctx: HeightContext;
  /** Walkers that push logs and are pushed by them (position mutated). */
  walkers: { position: { x: number; y: number; z: number }; velocity: { x: number; z: number } }[];
}

/** Log size for a tree node: about the drawn trunk (5.5 m), ±12 % from its id so a woodland is not uniform. */
export function logSize(id: string): { len: number; r: number; qty: number } {
  let hsh = 7;
  for (let i = 0; i < id.length; i++) hsh = (hsh * 31 + id.charCodeAt(i)) >>> 0;
  const s = 0.88 + ((hsh % 1000) / 1000) * 0.24;
  return { len: 5.5 * s, r: 0.22 * s, qty: 3 };
}

/** A tree at (x, z) was felled by someone standing at (cx, cz): it falls away from them. */
export function fellTree(
  logs: FelledLog[],
  id: string,
  tree: { id: string; x: number; y: number; z: number },
  cx: number,
  cz: number,
): FelledLog {
  const { len, r, qty } = logSize(tree.id);
  let dx = tree.x - cx;
  let dz = tree.z - cz;
  if (Math.hypot(dx, dz) < 1e-3) dz = 1;
  dx = dx || 1e-6;
  const yaw = Math.atan2(dx, dz);
  const log: FelledLog = {
    id, sx: tree.x, sz: tree.z, x: tree.x, y: tree.y + len / 2, z: tree.z, yaw, tilt: LOG_PHYS.tilt0, w: 0, roll: 0,
    vx: 0, vz: 0, len, r, phase: 'fall', qty, t: 0,
  };
  logs.push(log);
  return log;
}

/** Ends of the log axis (butt, top) on the ground plane. */
export function logEnds(l: FelledLog): [number, number, number, number] {
  const ux = Math.sin(l.yaw) * (l.len / 2);
  const uz = Math.cos(l.yaw) * (l.len / 2);
  return [l.x - ux, l.z - uz, l.x + ux, l.z + uz];
}

/** Distance from (px, pz) to the log's axis segment on the ground plane, and the closest point. */
export function logDistance(l: FelledLog, px: number, pz: number): { d: number; qx: number; qz: number } {
  const [ax, az, bx, bz] = logEnds(l);
  const ex = bx - ax;
  const ez = bz - az;
  const L2 = ex * ex + ez * ez || 1;
  const s = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / L2));
  const qx = ax + ex * s;
  const qz = az + ez * s;
  return { d: Math.hypot(px - qx, pz - qz), qx, qz };
}

function waterTop(ctx: HeightContext, x: number, z: number): number {
  const w = waterAt(ctx, x, z, LOG_PHYS.swim);
  return w.depth > 0.05 ? w.surface : NaN;
}

/** Mean ground under the log: three samples along the axis. */
function groundUnder(l: FelledLog, h: (x: number, z: number) => number): number {
  const [ax, az, bx, bz] = logEnds(l);
  return Math.max(h(ax, az), h(l.x, l.z), h(bx, bz));
}

function stepFall(l: FelledLog, dt: number, env: LogEnv): void {
  const P = LOG_PHYS;
  // a thin rod hinged at its base: θ'' = (3g / 2L) sin θ
  l.w += ((3 * P.g) / (2 * l.len)) * Math.sin(l.tilt) * dt;
  l.tilt += l.w * dt;
  const h = env.ctx.heightAt;
  const ux = Math.sin(l.yaw);
  const uz = Math.cos(l.yaw);
  // stops early on rising ground: the top touches the slope before π/2
  const tipX = l.sx + ux * l.len * Math.sin(l.tilt);
  const tipZ = l.sz + uz * l.len * Math.sin(l.tilt);
  const base = h(l.sx, l.sz);
  const tipY = base + l.len * Math.cos(l.tilt);
  const landed = l.tilt >= Math.PI / 2 || tipY <= h(tipX, tipZ) + l.r;
  const k = Math.sin(Math.min(l.tilt, Math.PI / 2)) * 0.5;
  l.x = l.sx + ux * l.len * k;
  l.z = l.sz + uz * l.len * k;
  l.y = base + (l.len / 2) * Math.cos(Math.min(l.tilt, Math.PI / 2));
  if (landed) {
    l.tilt = Math.PI / 2;
    // the butt slides off the stump: centre half a length out
    l.x = l.sx + ux * (l.len / 2 + 0.3);
    l.z = l.sz + uz * (l.len / 2 + 0.3);
    l.y = groundUnder(l, h) + l.r;
    // a little sideways roll from the impact, deterministic from the yaw
    const side = Math.sin(l.yaw * 7.3) * 0.6;
    l.vx = Math.cos(l.yaw) * side;
    l.vz = -Math.sin(l.yaw) * side;
    l.w = 0;
    l.phase = 'ground';
  }
}

function stepMove(l: FelledLog, dt: number, env: LogEnv): void {
  const P = LOG_PHYS;
  const h = env.ctx.heightAt;
  const ux = Math.sin(l.yaw);
  const uz = Math.cos(l.yaw);
  const nx = uz; // across the axis
  const nz = -ux;
  const surf = waterTop(env.ctx, l.x, l.z);
  const floating = surf === surf && surf - h(l.x, l.z) > l.r * 1.6;
  l.phase = floating ? 'float' : 'ground';
  const e = 0.6;
  let gx: number;
  let gz: number;
  if (floating) {
    // drift down the water surface (a river falls along its course; a lake is flat)
    const sx1 = waterTop(env.ctx, l.x + e, l.z);
    const sx0 = waterTop(env.ctx, l.x - e, l.z);
    const sz1 = waterTop(env.ctx, l.x, l.z + e);
    const sz0 = waterTop(env.ctx, l.x, l.z - e);
    gx = sx1 === sx1 && sx0 === sx0 ? (sx1 - sx0) / (2 * e) : 0;
    gz = sz1 === sz1 && sz0 === sz0 ? (sz1 - sz0) / (2 * e) : 0;
    l.vx -= gx * P.drift * dt;
    l.vz -= gz * P.drift * dt;
    // W37: water drag pulls the log toward the river's own current (still water: toward rest), so a log rides the
    // river downstream on flat reaches too
    const cur = riverCurrentAt(env.ctx, l.x, l.z);
    const k = Math.exp(-P.floatFric * dt);
    l.vx = cur.x + (l.vx - cur.x) * k;
    l.vz = cur.z + (l.vz - cur.z) * k;
  } else {
    gx = (h(l.x + e, l.z) - h(l.x - e, l.z)) / (2 * e);
    gz = (h(l.x, l.z + e) - h(l.x, l.z - e)) / (2 * e);
    const across = gx * nx + gz * nz;
    const along = gx * ux + gz * uz;
    const moving = Math.hypot(l.vx, l.vz) > P.restSpeed;
    if (moving || Math.abs(across) > P.staticSlope) {
      l.vx -= (nx * across * P.rollAcc + ux * along * P.slideAcc) * dt;
      l.vz -= (nz * across * P.rollAcc + uz * along * P.slideAcc) * dt;
    }
    const k = Math.exp(-P.rollFric * dt);
    l.vx *= k;
    l.vz *= k;
  }
  // walkers push it (only the part of their motion that goes into the log) and are kept out of it
  for (const wk of env.walkers) {
    const p = wk.position;
    const q = logDistance(l, p.x, p.z);
    const minD = l.r + P.pushR;
    if (q.d >= minD || Math.abs(p.y - l.y) > 2.2) continue;
    let ox = p.x - q.qx;
    let oz = p.z - q.qz;
    const od = Math.hypot(ox, oz);
    if (od < 1e-6) {
      ox = nx;
      oz = nz;
    } else {
      ox /= od;
      oz /= od;
    }
    const into = -(wk.velocity.x * ox + wk.velocity.z * oz);
    if (into > 0) {
      // only the across-axis part rolls it; along the axis it barely slides
      const a = -(ox * nx + oz * nz);
      const b = -(ox * ux + oz * uz);
      const want = into * P.pushK;
      const cur = l.vx * nx + l.vz * nz;
      const dn = want * a - cur;
      if ((a > 0 && dn > 0) || (a < 0 && dn < 0)) {
        l.vx += nx * dn;
        l.vz += nz * dn;
      }
      l.vx += ux * want * b * 0.15 * dt * 10;
      l.vz += uz * want * b * 0.15 * dt * 10;
    }
    p.x = q.qx + ox * minD;
    p.z = q.qz + oz * minD;
  }
  const nxp = l.x + l.vx * dt;
  const nzp = l.z + l.vz * dt;
  l.x = nxp;
  l.z = nzp;
  l.roll += ((l.vx * nx + l.vz * nz) / l.r) * dt;
  l.y = floating ? surf - l.r * 0.35 : groundUnder(l, h) + l.r;
  if (!floating && Math.hypot(l.vx, l.vz) < P.restSpeed) {
    const across = Math.abs(gx * nx + gz * nz);
    if (across <= P.staticSlope) {
      l.vx = 0;
      l.vz = 0;
      l.phase = 'rest';
    }
  }
}

/** One log for dt seconds (fixed sub-steps). */
export function stepLog(l: FelledLog, dt: number, env: LogEnv): void {
  if (l.phase === 'rest') {
    // wake up when someone walks into it or the ground changes under it
    const h = env.ctx.heightAt;
    const y = groundUnder(l, h) + l.r;
    const touched = env.walkers.some((wk) => logDistance(l, wk.position.x, wk.position.z).d < l.r + LOG_PHYS.pushR);
    if (!touched && Math.abs(y - l.y) < 1e-6) return;
    l.phase = 'ground';
  }
  l.t += dt; // only while moving: a resting log is unchanged state (no room diff every tick)
  const n = Math.max(1, Math.ceil(dt / LOG_PHYS.sub));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    if (l.phase === 'fall') stepFall(l, h, env);
    else stepMove(l, h, env);
    if ((l.phase as FelledLog['phase']) === 'rest') break;
  }
}

/** W43: below this drift speed (m/s) a log afloat in still water (the lake, not a river) has settled. */
export const LOG_WASH_SPEED = 0.08;

/**
 * WORLD W43 (S-7a51143): the river delivers wood. A log in the lake — carried out of a river (it strands in the
 * shallows of the mouth) or felled into it — washes up once it has settled: the bank point it lands on, or null while it
 * still drifts, rides a river or lies on land. Deterministic (no stored timer), so the server, the host and the guests agree.
 */
export function washedUpAt(l: FelledLog, ctx: HeightContext): { x: number; z: number } | null {
  if (l.phase === 'fall' || Math.hypot(l.vx, l.vz) > LOG_WASH_SPEED) return null; // afloat, or stranded in the lake shallows
  if (waterAt(ctx, l.x, l.z, LOG_PHYS.swim).source !== 'lake') return null;
  return nearestBank(ctx, l.x, l.z, LOG_PHYS.swim);
}

/**
 * Advance every log; the oldest beyond the cap become wood piles via `toPile` (their wood is never lost). W43: with
 * `toPile`, a log settled in the lake washes up as a wood pile on the nearest bank (without it, logs stay as they are).
 */
export function stepLogs(
  logs: FelledLog[] | undefined,
  dt: number,
  env: LogEnv,
  toPile?: (l: FelledLog) => void,
): void {
  if (!logs?.length || !(dt > 0)) return;
  for (const l of logs) stepLog(l, dt, env);
  if (toPile) {
    for (let i = logs.length - 1; i >= 0; i--) {
      const l = logs[i]!;
      const bank = washedUpAt(l, env.ctx);
      if (!bank) continue;
      logs.splice(i, 1);
      l.x = bank.x;
      l.z = bank.z;
      l.y = env.ctx.heightAt(bank.x, bank.z);
      toPile(l);
    }
  }
  while (logs.length > LOG_PHYS.maxLogs) {
    const old = logs.shift()!;
    toPile?.(old);
  }
}

/** The log a player at (x, z) can pick up with 'action' (nearest, lying, within reach), or null. */
export function logToPick(logs: FelledLog[] | undefined, x: number, z: number): FelledLog | null {
  let best: FelledLog | null = null;
  let bd: number = LOG_PHYS.pickR;
  for (const l of logs ?? []) {
    if (l.phase === 'fall') continue;
    const d = logDistance(l, x, z).d;
    if (d < bd) {
      bd = d;
      best = l;
    }
  }
  return best;
}

/** Logs from a save: only well-formed entries, at most the cap; a log saved mid-fall lands where it was going. */
export function sanitizeLogs(raw: unknown[]): FelledLog[] {
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const out: FelledLog[] = [];
  for (const r of raw.slice(-LOG_PHYS.maxLogs)) {
    const l = r as FelledLog;
    if (!l || typeof l.id !== 'string' || !['x', 'y', 'z', 'sx', 'sz', 'yaw', 'len', 'r', 'qty'].every((k) => num((l as unknown as Record<string, unknown>)[k]))) continue;
    out.push({
      id: l.id, sx: l.sx, sz: l.sz, x: l.x, y: l.y, z: l.z, yaw: l.yaw, tilt: num(l.tilt) ? l.tilt : Math.PI / 2, w: num(l.w) ? l.w : 0,
      roll: num(l.roll) ? l.roll : 0, vx: 0, vz: 0, len: Math.min(12, Math.max(1, l.len)), r: Math.min(1, Math.max(0.05, l.r)),
      phase: l.phase === 'fall' ? 'fall' : 'ground', qty: Math.max(1, Math.min(9, Math.round(l.qty))), t: num(l.t) ? l.t : 0,
    });
  }
  return out;
}
