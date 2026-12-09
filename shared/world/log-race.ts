/**
 * WORLD W41 (S-fbf81c2): kids «race the log». A felled log floating down a v2 river near a child offers a little goal:
 * a flag on the child's bank some way downstream — get there before the log does. Purely local to the viewer (no
 * state, no server, no reward beyond a cheer): it only reads the replicated `state.logs` and the river model.
 * Gentle by design: losing just says "the log won — try again"; a new race waits a short cooldown.
 */
import type { River } from './rivers.ts';
import type { World2Model } from './model.ts';

export const LOG_RACE = {
  /** A floating log this close to the child starts a race (m). */
  startR: 10,
  /** The flag stands this far downstream of the log, along the river (m). */
  ahead: 30,
  /** No race if the river ends sooner than this downstream of the log (m). */
  minAhead: 20,
  /** Flag distance beyond the river's edge, on the child's side (m); moved out further while it would stand in water. */
  bankOff: 2.5,
  /** Reaching the flag: within this distance (m). */
  winR: 3,
  /** A race gives up after this long (s) or when the child wanders this far from the flag (m). */
  maxT: 240,
  quitR: 70,
  /** After a race ends: how long its result shows (s), and the pause before the next one (s). */
  show: 4,
  cool: 20,
} as const;

export interface RaceLog {
  id: string;
  x: number;
  z: number;
  phase: string;
}

export interface LogRace {
  logId: string;
  riverId: string;
  /** Flag position. */
  fx: number;
  fz: number;
  /** Flag station along the river (metres from the source): the log has arrived once its station reaches this. */
  fs: number;
  t: number;
}

export type LogRaceView =
  | { phase: 'none' }
  /** W45: a log lying at the river's edge next to the child — push it in and race it. */
  | { phase: 'hint'; x: number; z: number }
  | { phase: 'run'; fx: number; fz: number; dist: number; logLeft: number }
  | { phase: 'won' | 'lost'; fx: number; fz: number };

/** Station (metres from the source) of the point of `river` nearest to (x, z), with the course there and the signed side. */
export function riverStation(river: River, x: number, z: number): { s: number; d: number; ux: number; uz: number; side: number } {
  const pts = river.pts;
  let best = { s: 0, d: Infinity, ux: 0, uz: 1, side: 1 };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const l2 = abx * abx + abz * abz;
    if (!(l2 > 0)) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / l2));
    const qx = x - a.x - abx * t;
    const qz = z - a.z - abz * t;
    const d = Math.hypot(qx, qz);
    if (d < best.d) {
      const l = Math.sqrt(l2);
      const ux = abx / l;
      const uz = abz / l;
      // side > 0: to the right of the flow (the normal (uz, -ux)).
      best = { s: a.s + (b.s - a.s) * t, d, ux, uz, side: qx * uz - qz * ux >= 0 ? 1 : -1 };
    }
  }
  return best;
}

/** Point of `river` at station `s` (clamped), with the course there. */
export function riverPointAt(river: River, s: number): { x: number; z: number; ux: number; uz: number } {
  const pts = river.pts;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (s > b.s && i < pts.length - 1) continue;
    const span = b.s - a.s;
    const t = span > 0 ? Math.max(0, Math.min(1, (s - a.s) / span)) : 0;
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l };
  }
  const p = pts[0]!;
  return { x: p.x, z: p.z, ux: 0, uz: 1 };
}

/** The race a child at (px, pz) could start with a log, or null: the nearest floating log in a river within startR. */
export function startLogRace(logs: readonly RaceLog[] | undefined, w: World2Model, px: number, pz: number): LogRace | null {
  let pick: { l: RaceLog; river: River; d: number } | null = null;
  for (const l of logs ?? []) {
    if (l.phase !== 'float') continue;
    const d = Math.hypot(l.x - px, l.z - pz);
    if (!(d < LOG_RACE.startR) || (pick && d >= pick.d)) continue;
    const rv = w.riverAt(l.x, l.z);
    if (!rv || !(rv.depth > 0.05)) continue;
    pick = { l, river: rv.river, d };
  }
  if (!pick) return null;
  const { l, river } = pick;
  const at = riverStation(river, l.x, l.z);
  const fs = Math.min(at.s + LOG_RACE.ahead, river.length - 2);
  if (!(fs - at.s >= LOG_RACE.minAhead)) return null;
  const side = riverStation(river, px, pz).side;
  const c = riverPointAt(river, fs);
  // Normal to the right of the flow is (uz, -ux); the flag goes to the child's side, out of the water.
  let off = river.width / 2 + LOG_RACE.bankOff;
  let fx = c.x + c.uz * side * off;
  let fz = c.z - c.ux * side * off;
  for (let k = 0; k < 6 && (w.riverAt(fx, fz)?.depth ?? 0) > 0; k++) {
    off += 1;
    fx = c.x + c.uz * side * off;
    fz = c.z - c.ux * side * off;
  }
  return { logId: l.id, riverId: river.id, fx, fz, fs, t: 0 };
}

/** W45 (S-1eb051b): a lying log within reach of the child whose centre is this close to floatable river water (m). */
export const PUSH_HINT = { reachM: 3.5, waterM: 3, depth: 0.3 } as const;

/** A log lying at the river's edge right next to the child at (px, pz), or null. */
export function pushHintLog(logs: readonly RaceLog[] | undefined, w: World2Model, px: number, pz: number): RaceLog | null {
  for (const l of logs ?? []) {
    if ((l.phase !== 'ground' && l.phase !== 'rest') || !(Math.hypot(l.x - px, l.z - pz) < PUSH_HINT.reachM)) continue;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      if ((w.riverAt(l.x + Math.cos(a) * PUSH_HINT.waterM, l.z + Math.sin(a) * PUSH_HINT.waterM)?.depth ?? 0) > PUSH_HINT.depth) return l;
    }
  }
  return null;
}

/** One step of a running race: 'run', 'won' (the child reached the flag first), 'lost' (the log did), 'off' (log gone / gave up). */
export function stepLogRace(
  race: LogRace,
  logs: readonly RaceLog[] | undefined,
  w: World2Model,
  px: number,
  pz: number,
  dt: number,
): 'run' | 'won' | 'lost' | 'off' {
  race.t += dt;
  const dist = Math.hypot(race.fx - px, race.fz - pz);
  if (dist <= LOG_RACE.winR) return 'won';
  const l = logs?.find((g) => g.id === race.logId);
  if (!l) return 'off';
  const river = w.rivers.find((r) => r.id === race.riverId);
  if (!river) return 'off';
  if (riverStation(river, l.x, l.z).s >= race.fs) return 'lost';
  if (l.phase !== 'float') return 'off'; // beached on a bend before the flag
  if (race.t > LOG_RACE.maxT || dist > LOG_RACE.quitR) return 'off';
  return 'run';
}

/**
 * W61 (S-2af7c87): the win line with the cheer counter — how many logs this child has beaten (kept on the device by the
 * client). The first win stays the plain «Ура!»; from the second on the count is added.
 * W62 (S-cd95697): every 10th log is a small wooden medal. (S-f57b40b): the toddler profile gets no numbers at all.
 */
export const MEDAL_EVERY = 10;

/** True when this win is a medal win (10th, 20th, ... log). */
export function medalWin(total: number): boolean {
  return total > 0 && total % MEDAL_EVERY === 0;
}

export function wonLine(total: number, ru: boolean, toddler = false): string {
  if (toddler) return medalWin(total) ? (ru ? '🏅 Ура! Медалька!' : '🏅 Hooray! A medal!') : ru ? '🏁 Ура!' : '🏁 Hooray!';
  const head = ru ? '🏁 Ура, бревно позади!' : '🏁 You beat the log!';
  if (medalWin(total)) return ru ? `🏅 Деревянная медаль: ${total} брёвен обогнано!` : `🏅 A wooden medal: ${total} logs beaten!`;
  if (!(total > 1)) return head;
  return ru ? `${head} Обогнано брёвен: ${total}` : `${head} Logs beaten: ${total}`;
}

/** The viewer's race: starts, steps and ends races and keeps the result on screen a moment. */
export class LogRacer {
  race: LogRace | null = null;
  private result: { phase: 'won' | 'lost'; fx: number; fz: number; left: number } | null = null;
  private cool = 0;
  /** Races won / lost by this viewer this session (for QA and a future cheer counter). */
  won = 0;
  lost = 0;

  update(logs: readonly RaceLog[] | undefined, w: World2Model | undefined, px: number, pz: number, dt: number): LogRaceView {
    if (this.result) {
      this.result.left -= dt;
      if (this.result.left > 0) return { phase: this.result.phase, fx: this.result.fx, fz: this.result.fz };
      this.result = null;
    }
    if (!w) {
      this.race = null;
      return { phase: 'none' };
    }
    if (!this.race) {
      this.cool -= dt;
      if (this.cool > 0) return { phase: 'none' };
      this.race = startLogRace(logs, w, px, pz);
      if (!this.race) {
        const l = pushHintLog(logs, w, px, pz); // W45: no race yet — a log at the water's edge? push it in
        return l ? { phase: 'hint', x: l.x, z: l.z } : { phase: 'none' };
      }
    }
    const r = this.race;
    const step = stepLogRace(r, logs, w, px, pz, dt);
    if (step === 'run') {
      const l = logs?.find((g) => g.id === r.logId);
      const river = w.rivers.find((v) => v.id === r.riverId);
      const logLeft = l && river ? Math.max(0, r.fs - riverStation(river, l.x, l.z).s) : 0;
      return { phase: 'run', fx: r.fx, fz: r.fz, dist: Math.hypot(r.fx - px, r.fz - pz), logLeft };
    }
    this.race = null;
    this.cool = LOG_RACE.cool;
    if (step === 'off') return { phase: 'none' };
    if (step === 'won') this.won++;
    else this.lost++;
    this.result = { phase: step, fx: r.fx, fz: r.fz, left: LOG_RACE.show };
    return { phase: step, fx: r.fx, fz: r.fz };
  }
}
