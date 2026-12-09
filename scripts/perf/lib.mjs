// LEAD WD-7 — pure helpers of the automated device bench (no network, no browser): URLs, budgets, verdicts, cost attribution.
export const ABLATIONS = ['shadows', 'grass', 'water', 'ground', 'air', 'trees', 'rain', 'bloom', 'pr1', 'all'];

/** The URL one bench run opens. `abl` is one switch name (or a comma list), see client/src/render/ablate.ts. */
export function benchUrl(base, o = {}) {
  const u = new URL(base);
  u.searchParams.set('bench', '1');
  u.searchParams.set('secs', String(o.secs ?? 120));
  u.searchParams.set('tier', o.tier ?? 'high');
  u.searchParams.set('spots', (o.spots ?? ['camp', 'village', 'forest']).join(','));
  if (o.dyn) u.searchParams.set('dyn', '1');
  if (o.abl) u.searchParams.set('abl', o.abl);
  return u.toString();
}

/** The runs of a plan. baseline = the three scenes like play (dynamic resolution on); ablation = baseline + one run per switch on the heaviest scene. */
export function planRuns(plan, base, o = {}) {
  const abl = o.ablations ?? ABLATIONS;
  const full = { secs: o.secs ?? 120, spots: ['camp', 'village', 'forest'], dyn: true };
  const short = { secs: o.shortSecs ?? 30, spots: ['forest'], dyn: false };
  const runs = [];
  if (plan === 'baseline' || plan === 'full') runs.push({ id: 'baseline', url: benchUrl(base, full) });
  if (plan === 'ablation' || plan === 'full') {
    runs.push({ id: 'plain-forest', url: benchUrl(base, short) });
    for (const a of abl) runs.push({ id: `abl-${a}`, url: benchUrl(base, { ...short, abl: a }) });
  }
  if (!runs.length) throw new Error(`unknown plan "${plan}" (baseline | ablation | full)`);
  return runs;
}

const fpsOf = (p) => (p.meanMs > 0 ? 1000 / p.meanMs : 0);
/** Flat points of a BenchReport: one row per scene of every tier. */
export function pointsOf(report) {
  return (report?.tiers ?? []).flatMap((t) => t.points.map((p) => ({ tier: t.tier, name: p.name, fps: fpsOf(p), low1: p.low1Fps ?? 0, slow33: p.slow33 ?? 0, frames: p.frames, fpsFirst: p.fpsFirst, fpsLast: p.fpsLast, cpuMs: p.cpuMs, bound: p.bound, pr: p.pixelRatio, calls: p.calls, tris: p.triangles, memMB: p.mem ? p.mem.glTexMB + p.mem.glBufMB + p.mem.rbMB : undefined })));
}

/** Budgets: target numbers per device. A missing number is not checked. */
export function evaluate(report, budget) {
  const pts = pointsOf(report);
  const fails = [];
  if (!pts.length) fails.push('no measured points in the report');
  for (const p of pts) {
    const tag = `${p.tier}/${p.name}`;
    if (budget.meanFps && p.fps < budget.meanFps) fails.push(`${tag}: mean ${p.fps.toFixed(1)} FPS < ${budget.meanFps}`);
    if (budget.low1Fps && p.low1 < budget.low1Fps) fails.push(`${tag}: 1% low ${p.low1.toFixed(1)} < ${budget.low1Fps}`);
    if (budget.slow33Share != null && p.frames && p.slow33 / p.frames > budget.slow33Share) fails.push(`${tag}: ${(100 * p.slow33 / p.frames).toFixed(1)} % frames over 33 ms > ${100 * budget.slow33Share} %`);
    if (budget.thermalKeep && p.fpsFirst && p.fpsLast / p.fpsFirst < budget.thermalKeep) fails.push(`${tag}: FPS fell to ${(100 * p.fpsLast / p.fpsFirst).toFixed(0)} % of the start (< ${100 * budget.thermalKeep} %)`);
    if (budget.maxMemMB && p.memMB && p.memMB > budget.maxMemMB) fails.push(`${tag}: GPU memory ${p.memMB.toFixed(0)} MB > ${budget.maxMemMB}`);
  }
  return { ok: fails.length === 0, fails, points: pts };
}

/** Cost of each switched-off feature: FPS and 1% low gain against the plain run on the same scene, biggest first. */
export function attribute(runs) {
  const mean = (r) => {
    const p = pointsOf(r.report);
    return p.length ? { fps: p.reduce((s, x) => s + x.fps, 0) / p.length, low1: p.reduce((s, x) => s + x.low1, 0) / p.length } : null;
  };
  const base = runs.find((r) => r.id === 'plain-forest');
  const b = base && mean(base);
  if (!b) return [];
  return runs
    .filter((r) => r.id.startsWith('abl-'))
    .map((r) => ({ run: r, m: mean(r) }))
    .filter((x) => x.m)
    .map((x) => ({ feature: x.run.id.slice(4), fps: x.m.fps, gainFps: x.m.fps - b.fps, gainPct: b.fps ? (100 * (x.m.fps - b.fps)) / b.fps : 0, gainLow1: x.m.low1 - b.low1 }))
    .sort((a, c) => c.gainFps - a.gainFps);
}

export function markdown(target, runs, verdicts, attr) {
  const L = [`## Perf ${target.id} — ${new Date().toISOString().slice(0, 16)}Z`, ''];
  L.push('| run | scene | mean FPS | 1% low | >33 ms | start→end | cpu ms | bound | pixel ratio | draws | tris |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of runs) for (const p of pointsOf(r.report)) L.push(`| ${r.id} | ${p.name} | ${p.fps.toFixed(1)} | ${p.low1.toFixed(1)} | ${p.slow33} | ${p.fpsFirst ?? '-'}→${p.fpsLast ?? '-'} | ${p.cpuMs?.toFixed?.(1) ?? '-'} | ${p.bound ?? '-'} | ${p.pr ?? '-'} | ${p.calls} | ${p.tris} |`);
  if (attr.length) {
    L.push('', '**What each feature costs (FPS gained when it is off):**', '', '| feature | FPS off | gain | gain % | 1% low gain |', '|---|---|---|---|---|');
    for (const a of attr) L.push(`| ${a.feature} | ${a.fps.toFixed(1)} | ${a.gainFps >= 0 ? '+' : ''}${a.gainFps.toFixed(1)} | ${a.gainPct.toFixed(0)} % | ${a.gainLow1 >= 0 ? '+' : ''}${a.gainLow1.toFixed(1)} |`);
  }
  for (const v of verdicts) L.push('', `**${v.id}: ${v.ok ? 'PASS' : 'FAIL'}**`, ...v.fails.map((f) => `- ${f}`));
  return L.join('\n');
}
