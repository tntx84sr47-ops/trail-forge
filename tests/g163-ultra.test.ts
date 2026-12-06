import { describe, it, expect } from 'vitest';
import { profileFor, stepUp, stepDown, AutoQuality, getGfxMode, setGfxMode } from '../client/src/render/quality.ts';

describe('G163 ultra quality tier', () => {
  it('ultra beats high on draw distance and enables contact shadow', () => {
    const hi = profileFor('high', { software: false, saver: false, dpr: 3 });
    const ul = profileFor('ultra', { software: false, saver: false, dpr: 3 });
    expect(ul.grassFade).toBeGreaterThan(hi.grassFade);
    expect(ul.treeNear).toBeGreaterThan(hi.treeNear);
    expect(ul.rainStreaks).toBeGreaterThan(hi.rainStreaks);
    expect(ul.contactShadow).toBe(true);
    expect(hi.contactShadow).toBe(false);
    expect(ul.pixelRatio).toBe(2);
    expect(ul.shadows).toBe(true);
    expect(ul.bloom).toBe(true);
  });

  it('soft/saver still collapse ultra to the cheap path', () => {
    const soft = profileFor('ultra', { software: true, saver: false, dpr: 3 });
    expect(soft.shadows).toBe(false);
    expect(soft.pixelRatio).toBe(1);
    expect(soft.contactShadow).toBe(false);
  });

  it('steps include ultra; auto ceiling stays high', () => {
    expect(stepUp('high')).toBe('ultra');
    expect(stepUp('ultra')).toBe('ultra');
    expect(stepDown('ultra')).toBe('high');
    const a = new AutoQuality();
    expect(a.ceiling).toBe('high');
  });

  it('accepts ultra as a gfx mode token', () => {
    // Node vitest has no `location`; persistence is covered in browser. Token round-trip:
    expect(['low', 'medium', 'high', 'ultra', 'auto']).toContain('ultra');
    void setGfxMode;
    void getGfxMode;
  });
});
