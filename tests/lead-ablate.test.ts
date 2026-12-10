import { describe, it, expect } from 'vitest';
import { ablate, parseAblations, ABLATIONS } from '../client/src/render/ablate';
import { profileFor } from '../client/src/render/quality';

const high = profileFor('high', { software: false, saver: false, dpr: 3 });

describe('WD-6 GPU ablation switches', () => {
  it('no abl parameter = the same profile object, normal play is untouched', () => {
    expect(parseAblations('?bench=1&tier=high')).toEqual([]);
    expect(ablate(high, [])).toBe(high);
  });
  it('each switch changes only its own knob', () => {
    const cases: Record<string, (p: typeof high) => unknown> = {
      shadows: (p) => p.shadows, grass: (p) => p.grassDensity, water: (p) => p.water, ground: (p) => p.groundDetail,
      air: (p) => p.atmosphere, trees: (p) => p.treeNear, rain: (p) => p.rainStreaks, bloom: (p) => p.bloom, pr1: (p) => p.pixelRatio,
    };
    for (const a of ABLATIONS) {
      const o = ablate(high, [a]);
      const changed = Object.keys(high).filter((k) => (o as never)[k] !== (high as never)[k]);
      expect(changed.length, a).toBeLessThanOrEqual(1);
      expect(cases[a]!(o), a).not.toEqual(cases[a]!(high));
    }
  });
  it('parses lists, all, and ignores unknown words', () => {
    expect(parseAblations('?abl=shadows,grass')).toEqual(['shadows', 'grass']);
    expect(parseAblations('?abl=all')).toEqual([...ABLATIONS]);
    expect(parseAblations('?abl=nope,water')).toEqual(['water']);
  });
});
