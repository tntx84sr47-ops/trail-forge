import { describe, expect, it } from 'vitest';
import { TRACE_BUDGET, TRACE_KIND, TRACE_MAX, TRACE_NEAR, traceCount, traceKey, traceLayout, tracePieces, workShare } from '../client/src/world/work-trace-model.ts';

const node = (id: string, kind: string, hp: number, x = 0, z = 0) => ({ id, kind, x, z, hp, maxHp: 10 });

describe('GFX-21 work leaves a trace (model)', () => {
  it('debris grows with the work done: none untouched, some after the first blow, the most when cleared', () => {
    expect(workShare(node('a', 'tree', 10))).toBe(0);
    expect(workShare(node('a', 'tree', 0))).toBe(1);
    expect(workShare({ hp: 5, maxHp: 0 })).toBe(0);
    expect(traceCount(0)).toBe(0);
    expect(traceCount(0.1)).toBeGreaterThanOrEqual(2);
    expect(traceCount(1)).toBe(TRACE_MAX);
    let prev = 0;
    for (let hp = 10; hp >= 0; hp--) {
      const c = traceCount(workShare(node('a', 'tree', hp)));
      expect(c).toBeGreaterThanOrEqual(prev);
      prev = c;
    }
  });

  it('each kind leaves its own debris; a carcass leaves none', () => {
    expect(tracePieces(node('t', 'tree', 0), 5).every((p) => p.shape === 'chip')).toBe(true);
    expect(tracePieces(node('s', 'stone', 0), 5).every((p) => p.shape === 'flake')).toBe(true);
    expect(tracePieces(node('f', 'fiber', 0), 5).every((p) => p.shape === 'stem')).toBe(true);
    expect(tracePieces(node('c', 'carcass', 0), 5)).toEqual([]);
    expect(TRACE_KIND.carcass).toBeUndefined();
  });

  it('the layout is fixed per node: more work only adds pieces, they lie around the foot, not inside the trunk', () => {
    const few = tracePieces(node('tree-17', 'tree', 5), 4);
    const many = tracePieces(node('tree-17', 'tree', 0), TRACE_MAX);
    expect(many.slice(0, 4)).toEqual(few);
    expect(tracePieces(node('tree-18', 'tree', 0), TRACE_MAX)).not.toEqual(many);
    for (const p of many) {
      const d = Math.hypot(p.x, p.z);
      expect(d).toBeGreaterThanOrEqual(TRACE_KIND.tree!.r0 - 1e-9);
      expect(d).toBeLessThanOrEqual(TRACE_KIND.tree!.r1 + 1e-9);
    }
  });

  it('only worked nodes near the player, nearest first, within the instance budget', () => {
    const nodes = [node('far', 'tree', 0, TRACE_NEAR + 5, 0), node('fresh', 'tree', 10, 1, 0), node('b', 'stone', 3, 6, 0), node('a', 'tree', 2, 3, 0)];
    const l = traceLayout(nodes, 0, 0);
    expect(l.map((o) => o.node.id)).toEqual(['a', 'b']);
    const lots = Array.from({ length: 200 }, (_, i) => node(`t${i}`, 'tree', 0, (i % 20) - 10, Math.floor(i / 20) - 5));
    const chips = traceLayout(lots, 0, 0).reduce((s, o) => s + o.pieces.length, 0);
    expect(chips).toBeLessThanOrEqual(TRACE_BUDGET);
    expect(traceKey(l)).toBe(traceKey(traceLayout(nodes, 0, 0)));
    expect(traceKey(l)).not.toBe(traceKey(traceLayout([...nodes.slice(0, 3), node('a', 'tree', 0, 3, 0)], 0, 0)));
  });
});
