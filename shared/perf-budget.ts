/**
 * LEAD G3 — phone-tier frame budget (draw calls, triangles, fps) with a LITE and a FULL tier, the client counterpart of the
 * room-server byte budget. Pure data + judging: no DOM, no three, so root tests can import it. The client prints the verdict in
 * the `?fps=1` meter; tests/e2e/lead-g3-perf-budget.spec.ts checks a real camp frame against it.
 */
import budgets from '../data/perf-budget.json';

export type PerfTier = 'lite' | 'full';
export interface PerfBudget {
  drawCalls: number;
  triangles: number;
  minFps: number;
}
export interface PerfSample {
  fps: number;
  drawCalls: number;
  triangles: number;
}
export type PerfLevel = 'good' | 'warn' | 'over';
export interface PerfVerdict {
  level: PerfLevel;
  /** the metrics that are over (or near) their limit, e.g. ['draws 163/150'] */
  over: string[];
  near: string[];
  /** one short line for the meter: "draws 98/150 · tris 120k/200k · LITE" */
  line: string;
}

/** Share of a limit at which the meter turns to a warning. */
export const WARN_AT = 0.85;

export function budgetFor(tier: PerfTier): PerfBudget {
  return (budgets as unknown as Record<PerfTier, PerfBudget>)[tier] ?? (budgets as unknown as Record<PerfTier, PerfBudget>).lite;
}

const k = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : String(n));

export function judgePerf(tier: PerfTier, s: PerfSample): PerfVerdict {
  const b = budgetFor(tier);
  const over: string[] = [];
  const near: string[] = [];
  const check = (label: string, val: number, limit: number, fmt: (n: number) => string) => {
    if (val > limit) over.push(`${label} ${fmt(val)}/${fmt(limit)}`);
    else if (val > limit * WARN_AT) near.push(`${label} ${fmt(val)}/${fmt(limit)}`);
  };
  check('draws', s.drawCalls, b.drawCalls, String);
  check('tris', s.triangles, b.triangles, k);
  // fps is a floor, not a ceiling: below minFps is over, within 15 % above it is near. A zero reading is "no data yet".
  if (s.fps > 0) {
    if (s.fps < b.minFps) over.push(`fps ${s.fps}/${b.minFps}`);
    else if (s.fps < b.minFps / WARN_AT) near.push(`fps ${s.fps}/${b.minFps}`);
  }
  const level: PerfLevel = over.length ? 'over' : near.length ? 'warn' : 'good';
  return {
    level,
    over,
    near,
    line: `draws ${s.drawCalls}/${b.drawCalls} · tris ${k(s.triangles)}/${k(b.triangles)} · ${tier.toUpperCase()}`,
  };
}
