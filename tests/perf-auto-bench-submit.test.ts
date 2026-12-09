/** PERF-AUTO-1 — a bench run becomes a valid QA-inbox submission: rows first, JSON cut to fit, never refused for size. */
import { describe, expect, it } from 'vitest';
import { QA_LIMITS } from '../shared/qa-inbox.ts';
import { benchSubmit, benchText, type BenchSubmitCtx } from '../shared/bench-submit.ts';

const ctx = (json: string): BenchSubmitCtx => ({
  device: 'dev-abcdefghijkl', sha: '2bfe28b', ver: 'bench', lang: 'ru', screen: '956x381@3.0', url: 'https://x/game/?bench=1&send=1',
  rows: ['| iPhone | high | camp | 120 | 49 | 34 |'], matched: ['| iPhone | web | ... |'], matchedHeader: '| Device | Runtime |', json,
});

describe('PERF-AUTO-1 bench submit', () => {
  it('a normal report is accepted and keeps the rows', () => {
    const r = benchSubmit(ctx('{"done":true}'));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.body.cats).toEqual(['gfx']);
      expect(r.body.text).toContain('| iPhone | high | camp | 120 | 49 | 34 |');
      expect(r.body.text).toContain('{"done":true}');
    }
  });
  it('a huge JSON is cut, the rows survive, the text fits the inbox limit', () => {
    const t = benchText(ctx('x'.repeat(100_000)));
    expect(t.length).toBeLessThanOrEqual(QA_LIMITS.textMax);
    expect(t).toContain('[cut]');
    expect(t).toContain('| iPhone | high | camp |');
    expect(benchSubmit(ctx('x'.repeat(100_000))).ok).toBe(true);
  });
  it('a bad device key is refused by the inbox check, not sent', () => {
    expect(benchSubmit({ ...ctx('{}'), device: 'short' }).ok).toBe(false);
  });
});
