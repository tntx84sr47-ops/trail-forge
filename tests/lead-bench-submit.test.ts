/* LEAD PERF-AUTO: the bench report goes to the QA inbox with one tap; the payload must pass the inbox's own check. */
import { describe, it, expect } from 'vitest';
import { checkQaSubmit, QA_LIMITS } from '../shared/qa-inbox.ts';
import { BENCH_MARK, benchQaPayload, benchText } from '../shared/bench-submit.ts';
import { MATCHED_HEADER } from '../shared/world/bench-contract.ts';

const report = (n: number) => ({
  done: true, build: '2bfe28b', renderer: 'Apple GPU', viewport: '956x440', dpr: 3,
  rows: Array.from({ length: 3 }, (_, i) => `| 956x440 @3x | 2bfe28b | high | scene${i} | 120 | 49 | 34 | 52 | 26 | 60->41 | 180 | 690000 | 55 | cpu 8 ms (gpu) px 1.4 |`),
  matched: ['| m1 |', '| m2 |', '| m3 |'],
  setup: { screen: '956x440' },
  tiers: Array.from({ length: n }, (_, i) => ({ tier: 'high', points: [{ name: `p${i}`, pad: 'x'.repeat(60) }] })),
});

describe('bench -> QA inbox', () => {
  it('a normal report passes the inbox check, keeps the marker, the rows and the raw JSON', () => {
    const p = benchQaPayload(report(3), { device: 'abcdefghijklmnop', lang: 'ru' });
    const c = checkQaSubmit(p);
    expect(c.ok).toBe(true);
    expect(p.text.startsWith(BENCH_MARK)).toBe(true);
    expect(p.text).toContain(MATCHED_HEADER);
    expect(p.text).toContain('"tiers"');
    expect(p.screen).toBe('956x440');
    if (c.ok) expect(c.rec.note).toBe(BENCH_MARK);
  });
  it('a huge report keeps the table rows and drops the raw JSON; never above the text limit', () => {
    const t = benchText(report(2000));
    expect(t.length).toBeLessThanOrEqual(QA_LIMITS.textMax);
    expect(t).toContain('| m1 |');
    expect(t).not.toContain('"tiers"');
    expect(checkQaSubmit(benchQaPayload(report(2000), { device: 'abcdefghijklmnop', lang: 'en' })).ok).toBe(true);
  });
  it('an unfinished run is marked PARTIAL', () => {
    expect(benchText({ ...report(1), done: false })).toContain(`${BENCH_MARK} PARTIAL`);
  });
  it('a bad device key is refused by the inbox, as for every report', () => {
    expect(checkQaSubmit(benchQaPayload(report(1), { device: 'x', lang: 'en' })).ok).toBe(false);
  });
});
