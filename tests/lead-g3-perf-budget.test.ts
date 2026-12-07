import { describe, expect, it } from 'vitest';
import { budgetFor, judgePerf, WARN_AT } from '../shared/perf-budget.ts';
import perf from '../docs/perf.json';

describe('LEAD G3 phone-tier perf budget', () => {
  it('lite is never looser than full', () => {
    const l = budgetFor('lite'), f = budgetFor('full');
    expect(l.drawCalls).toBeLessThanOrEqual(f.drawCalls);
    expect(l.triangles).toBeLessThanOrEqual(f.triangles);
    expect(l.minFps).toBeLessThanOrEqual(f.minFps);
  });
  it('the recorded camp frame (docs/perf.json) fits the lite budget', () => {
    const v = judgePerf('lite', { fps: 60, drawCalls: perf.drawCalls, triangles: perf.triangles });
    expect(v.over).toEqual([]);
  });
  it('judges good / warn / over per metric and names the offender', () => {
    const b = budgetFor('lite');
    expect(judgePerf('lite', { fps: 60, drawCalls: 80, triangles: 90000 }).level).toBe('good');
    const warn = judgePerf('lite', { fps: 60, drawCalls: Math.floor(b.drawCalls * WARN_AT) + 2, triangles: 90000 });
    expect(warn.level).toBe('warn');
    expect(warn.near[0]).toMatch(/^draws \d+\/150$/);
    const over = judgePerf('lite', { fps: 60, drawCalls: b.drawCalls + 1, triangles: b.triangles + 1 });
    expect(over.level).toBe('over');
    expect(over.over.map((x) => x.split(' ')[0])).toEqual(['draws', 'tris']);
  });
  it('fps is a floor and 0 means no data yet', () => {
    const b = budgetFor('lite');
    expect(judgePerf('lite', { fps: 0, drawCalls: 10, triangles: 10 }).level).toBe('good');
    expect(judgePerf('lite', { fps: b.minFps - 1, drawCalls: 10, triangles: 10 }).over).toEqual([`fps ${b.minFps - 1}/${b.minFps}`]);
    expect(judgePerf('lite', { fps: b.minFps + 1, drawCalls: 10, triangles: 10 }).level).toBe('warn');
    expect(judgePerf('lite', { fps: 60, drawCalls: 10, triangles: 10 }).level).toBe('good');
  });
  it('the meter line carries the tier and both limits', () => {
    expect(judgePerf('full', { fps: 60, drawCalls: 98, triangles: 120000 }).line).toBe('draws 98/300 · tris 120k/600k · FULL');
    expect(judgePerf('lite', { fps: 60, drawCalls: 98, triangles: 120000 }).line).toBe('draws 98/150 · tris 120k/200k · LITE');
  });
});
