/* PERF-AUTO (LEAD, owner 2026-12-09): turn a bench report (client/src/render/bench.ts, window.__tfBench) into a verdict and a
 * trend against the previous run. Pure functions, no I/O: used by scripts/bench-mac.mjs and tests/lead-bench-eval.test.ts.
 * Targets are the ones in docs/perf/WD-1-HOWTO.md: mean >= 55 FPS, 1 % low >= 40, almost no frame > 33 ms, no fall-off in the
 * last third of a scene (thermal / memory). A point without the matched-contract fields (old report) is judged on what it has. */

export const TARGETS = Object.freeze({ meanFps: 55, low1Fps: 40, slowFrac: 0.02, tailKeep: 0.85 });

const fpsOf = (p) => (p.meanMs > 0 ? Math.round((1000 / p.meanMs) * 10) / 10 : 0);

/** One row per tier x scene with the verdict. */
export function evaluate(report, targets = TARGETS) {
  const rows = [];
  for (const t of report?.tiers ?? []) {
    for (const p of t.points ?? []) {
      const fps = fpsOf(p);
      const slowFrac = p.frames > 0 && typeof p.slow33 === 'number' ? p.slow33 / p.frames : null;
      const tail = p.fpsFirst > 0 && typeof p.fpsLast === 'number' ? p.fpsLast / p.fpsFirst : null;
      const fails = [];
      if (fps < targets.meanFps) fails.push(`mean ${fps} < ${targets.meanFps} FPS`);
      if (typeof p.low1Fps === 'number' && p.low1Fps < targets.low1Fps) fails.push(`1% low ${p.low1Fps} < ${targets.low1Fps}`);
      if (slowFrac !== null && slowFrac > targets.slowFrac) fails.push(`${Math.round(slowFrac * 1000) / 10}% frames > 33 ms (max ${targets.slowFrac * 100}%)`);
      if (tail !== null && tail < targets.tailKeep) fails.push(`last third fell to ${Math.round(tail * 100)}% of the first`);
      rows.push({
        tier: t.tier, scene: p.name, fps, low1: p.low1Fps ?? null, worstMs: p.worstMs ?? null,
        slowFrac, tail, draws: p.calls, tris: p.triangles, bound: p.bound ?? null, px: p.pixelRatio ?? null,
        pass: fails.length === 0, fails,
      });
    }
  }
  return { ok: rows.length > 0 && rows.every((r) => r.pass), empty: rows.length === 0, rows };
}

/** Change per tier x scene against an earlier verdict: fps and 1 % low deltas, status 'better' | 'worse' | 'same' (beyond +-5 % FPS). */
export function trend(prevRows, curRows) {
  const key = (r) => `${r.tier}|${r.scene}`;
  const before = new Map((prevRows ?? []).map((r) => [key(r), r]));
  return curRows.map((r) => {
    const p = before.get(key(r));
    if (!p) return { tier: r.tier, scene: r.scene, status: 'new', dFps: null, dLow1: null };
    const dFps = Math.round((r.fps - p.fps) * 10) / 10;
    const dLow1 = r.low1 !== null && p.low1 !== null ? Math.round((r.low1 - p.low1) * 10) / 10 : null;
    const rel = p.fps > 0 ? dFps / p.fps : 0;
    return { tier: r.tier, scene: r.scene, status: rel > 0.05 ? 'better' : rel < -0.05 ? 'worse' : 'same', dFps, dLow1 };
  });
}

/** Plain-text table for a terminal / PR comment. */
export function formatVerdict(v, tr = []) {
  const t = new Map(tr.map((x) => [`${x.tier}|${x.scene}`, x]));
  const out = ['tier    scene     FPS   1%low  >33ms  tail   draws    tris  bound  verdict   vs last'];
  for (const r of v.rows) {
    const d = t.get(`${r.tier}|${r.scene}`);
    out.push([
      r.tier.padEnd(7), r.scene.padEnd(9), String(r.fps).padStart(5), String(r.low1 ?? '-').padStart(6),
      (r.slowFrac === null ? '-' : `${Math.round(r.slowFrac * 1000) / 10}%`).padStart(6),
      (r.tail === null ? '-' : `${Math.round(r.tail * 100)}%`).padStart(5), String(r.draws ?? '-').padStart(7), String(r.tris ?? '-').padStart(8),
      String(r.bound ?? '-').padStart(6), (r.pass ? 'PASS' : 'FAIL').padStart(8),
      d && d.status !== 'new' ? `  ${d.status} (${d.dFps >= 0 ? '+' : ''}${d.dFps} FPS)` : d ? '  new' : '',
    ].join(' '));
    for (const f of r.fails) out.push(`          - ${f}`);
  }
  out.push(v.empty ? 'NO DATA: the run produced no points' : v.ok ? 'ALL SCENES PASS' : 'SOME SCENES FAIL');
  return out.join('\n');
}
