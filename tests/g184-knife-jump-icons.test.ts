import { describe, it, expect } from 'vitest';
import { hasIcon, gi } from '../client/src/ui/gicon.ts';
import { orbIconHtml, atlasMissing } from '../client/src/ui/icon-atlas.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('G184 dedicated knife + jump icons', () => {
  it('resolves knife and jump to own atlas entries', () => {
    expect(hasIcon('knife')).toBe(true);
    expect(hasIcon('jump')).toBe(true);
    expect(gi('knife')).toContain('knife.svg');
    expect(gi('jump')).toContain('jump.svg');
    expect(orbIconHtml('jump')).toContain('jump.svg');
    expect(atlasMissing(['knife', 'jump'])).toEqual([]);
  });

  it('ships SVG files on disk', () => {
    for (const id of ['knife', 'jump']) {
      const p = resolve('client/public/icons', `${id}.svg`);
      const svg = readFileSync(p, 'utf8');
      expect(svg).toContain('<svg');
      expect(svg.length).toBeGreaterThan(80);
    }
  });
});
