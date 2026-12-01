import { describe, it, expect } from 'vitest';
import { ALBUM_CARDS, ANIMALS } from '../shared/data.ts';
import { createGame } from '../shared/index.ts';

describe('Florida album / fauna catalog', () => {
  it('has RU and EN labels on every card', () => {
    for (const c of ALBUM_CARDS) {
      expect(c.ru.length).toBeGreaterThan(1);
      expect(c.en.length).toBeGreaterThan(1);
      expect(['native', 'invasive', 'protected']).toContain(c.tag);
    }
  });
  it('lists invasive and protected sets', () => {
    expect(ANIMALS.invasive.length).toBeGreaterThan(0);
    expect(ANIMALS.protected.length).toBeGreaterThan(0);
  });
  it('florida spawn includes album species', () => {
    const g = createGame({ seed: 3, mapId: 'florida' });
    const kinds = new Set(g.state.animals.map((a) => a.kind));
    expect(kinds.size).toBeGreaterThan(3);
  });
  it('photo-only species flagged', () => {
    expect(ANIMALS.photoOnly).toContain('manatee');
  });
});
