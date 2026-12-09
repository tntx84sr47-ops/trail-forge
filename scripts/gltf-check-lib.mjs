/* GLTF-CI (LEAD, T-41): validate every glTF/GLB with the Khronos glTF-Validator and judge it against budgets + a baseline.
 * Pure judging functions live here (tested without the validator); scripts/check-gltf.mjs does the file walking.
 *
 * Rules (owner: APPLE-FIRST, no native/portable asset promoted unvalidated):
 *  1. A file with validator ERRORS fails, unless the baseline lists it with at least that many errors (today's known debt;
 *     the number may only go DOWN: the baseline is regenerated with --update and a lower count is celebrated, a higher one fails).
 *  2. A NEW file (not in the baseline) must have 0 errors and fit the budgets.
 *  3. Budgets (hard, per file): bytes, triangles, texture count; an existing file may keep its baseline size/triangles but
 *     may not grow beyond baseline * GROWTH (+ a small slack) without --update (a conscious, reviewed step).
 *  4. Warnings do not fail; they are counted and printed so the trend is visible. */

export const BUDGET = Object.freeze({
  /** A NEW asset: absolute ceilings. */
  newFile: { bytes: 8 * 1024 * 1024, triangles: 150_000, textures: 8 },
  /** An existing asset may not grow past baseline * growth (+ slack). */
  growth: 1.1,
  slackBytes: 64 * 1024,
  slackTriangles: 500,
});

/** Reduce a validator report to the numbers we track. */
export function summarize(report, bytes) {
  const i = report?.issues ?? {};
  const info = report?.info ?? {};
  return {
    bytes,
    errors: i.numErrors ?? 0,
    warnings: i.numWarnings ?? 0,
    triangles: info.totalTriangleCount ?? 0,
    vertices: info.totalVertexCount ?? 0,
    textures: info.resources ? info.resources.filter((r) => r.pointer?.startsWith('/images')).length : (info.imageCount ?? 0),
    animations: info.animationCount ?? 0,
    materials: info.materialCount ?? 0,
    drawCalls: info.drawCallCount ?? 0,
    extensions: [...(info.extensionsUsed ?? [])].sort(),
    firstErrors: (i.messages ?? []).filter((m) => m.severity === 0).slice(0, 3).map((m) => `${m.code} @ ${m.pointer ?? ''}`),
  };
}

/** Judge one file. `base` is its baseline entry or undefined (new file). Returns the list of failure strings. */
export function judge(cur, base, budget = BUDGET) {
  const fails = [];
  if (!base) {
    if (cur.errors > 0) fails.push(`new asset has ${cur.errors} glTF-Validator error(s): ${cur.firstErrors.join('; ')}`);
    const b = budget.newFile;
    if (cur.bytes > b.bytes) fails.push(`new asset is ${(cur.bytes / 1048576).toFixed(1)} MB (budget ${b.bytes / 1048576} MB)`);
    if (cur.triangles > b.triangles) fails.push(`new asset has ${cur.triangles} triangles (budget ${b.triangles})`);
    if (cur.textures > b.textures) fails.push(`new asset has ${cur.textures} textures (budget ${b.textures})`);
    return fails;
  }
  if (cur.errors > base.errors) fails.push(`errors went up ${base.errors} -> ${cur.errors}: ${cur.firstErrors.join('; ')}`);
  if (cur.bytes > base.bytes * budget.growth + budget.slackBytes) fails.push(`size grew ${base.bytes} -> ${cur.bytes} bytes (> +${Math.round((budget.growth - 1) * 100)}%)`);
  if (cur.triangles > base.triangles * budget.growth + budget.slackTriangles) fails.push(`triangles grew ${base.triangles} -> ${cur.triangles} (> +${Math.round((budget.growth - 1) * 100)}%)`);
  if (cur.textures > base.textures) fails.push(`textures grew ${base.textures} -> ${cur.textures}`);
  return fails;
}

/** Judge a whole run. `files` = { path: summary }, `baseline` = { path: summary }. Missing files (deleted assets) are reported, not failed. */
export function judgeAll(files, baseline, budget = BUDGET) {
  const rows = [];
  for (const [p, cur] of Object.entries(files)) rows.push({ path: p, cur, isNew: !baseline[p], fails: judge(cur, baseline[p], budget) });
  const removed = Object.keys(baseline).filter((p) => !(p in files));
  const improved = rows.filter((r) => !r.isNew && r.cur.errors < baseline[r.path].errors).map((r) => r.path);
  return { rows, removed, improved, ok: rows.every((r) => r.fails.length === 0) };
}
