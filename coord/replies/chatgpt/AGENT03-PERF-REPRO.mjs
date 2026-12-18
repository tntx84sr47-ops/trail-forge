// Agent 03 / REAL-1: independent regression fixture for the EXISTING evaluator.
// Run from repo root: node coord/replies/chatgpt/AGENT03-PERF-REPRO.mjs
// Intentionally fails against the known broken evaluator; not a new benchmark.
import { evaluate, formatVerdict } from '../../../scripts/bench-eval.mjs';

const pt = (overrides = {}) => ({
  name: 'camp', frames: 1000, calls: 120, triangles: 300000,
  meanMs: 16.5, p95Ms: 20, p99Ms: 22, low1Fps: 45,
  worstMs: 30, slow33: 5, fpsFirst: 58, fpsLast: 56,
  pixelRatio: 2, ...overrides,
});
const report = (points = [pt()]) => ({
  done: true, tiers: [{ tier: 'high', points }],
});
const cases = [
  ['healthy control', report(), true],
  ['valid slow control', report([pt({meanMs: 25, low1Fps: 30})]), false],
  ['Battery Saver', {...report(), invalid: 'Battery Saver is on'}, false],
  ['hidden page', {...report(), invalid: 'page was hidden'}, false],
  ['done false', {...report(), done: false}, false],
  ['done missing', {tiers: report().tiers}, false],
  ['invalid and incomplete', {...report(), done: false, invalid: 'page hidden'}, false],
  ['invalid and empty', {done: true, invalid: 'page hidden', tiers: []}, false],
  ['empty', {done: true, tiers: []}, false],
  ['zero frames', report([pt({frames: 0})]), false],
  ['empty second tier', {...report(), tiers: [...report().tiers, {tier:'ultra',points:[]}]}, false],
];
export function replay(evaluator = evaluate, formatter = formatVerdict) {
  const results = cases.map(([name, input, expectedOk]) => {
    const before = JSON.stringify(input);
    const verdict = evaluator(input);
    return {name, expectedOk, actualOk: verdict.ok,
      unchanged: before === JSON.stringify(input),
      summary: formatter(verdict).split('\n').at(-1),
      pass: verdict.ok === expectedOk && before === JSON.stringify(input)};
  });
  // Threshold is deliberately not asserted: owner has not approved a worstMs gate.
  const hitch = evaluator(report([pt({worstMs: 3933.3, slow33: 5})]));
  return {results, passed: results.filter(r => r.pass).length,
    total: results.length, diagnostic: {worstMs: 3933.3, actualOk: hitch.ok,
      summary: formatter(hitch).split('\n').at(-1)}};
}
const receipt = replay();
console.log(JSON.stringify(receipt, null, 2));
if (receipt.passed !== receipt.total) process.exitCode = 1;
