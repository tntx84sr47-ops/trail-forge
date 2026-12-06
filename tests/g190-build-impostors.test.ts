import { describe, it, expect } from 'vitest';
import { impostorAtlasLayout, impostorKeyFor } from '../client/src/world/build-impostor-layout.ts';
import { triangleBudget } from '../client/src/world/build-lod-budget.ts';

describe('G190 building atlas impostors', () => {
  it('atlas layout covers village types', () => {
    const layout = impostorAtlasLayout();
    expect(layout.keys).toContain('house');
    expect(layout.keys).toContain('tower');
    expect(layout.cols * layout.rows).toBeGreaterThanOrEqual(layout.keys.length);
    expect(impostorKeyFor('hall')).toBe('hall');
    expect(impostorKeyFor('nope')).toBe('default');
  });

  it('far LOD stays cheaper than mid (G212: three-free budget)', () => {
    expect(triangleBudget(2)).toBeLessThan(triangleBudget(1));
    expect(triangleBudget(2)).toBe(4);
  });
});
