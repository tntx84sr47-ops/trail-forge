import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LANTERN_MODEL, isLit, litFlag } from '../shared/lantern-art.ts';
import { questSites } from '../shared/quest-sites.ts';

const quests = readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8');
const wm = JSON.parse(readFileSync(new URL('../data/world-map.json', import.meta.url), 'utf8')) as { lanterns: { id: string; signal?: string; mapId: string }[] };

describe('ART-INT-3 regional lanterns', () => {
  it('every lantern the kit draws has a quest flag that exists and a quest site that exists', () => {
    const sites = questSites(1);
    for (const id of Object.keys(LANTERN_MODEL)) {
      expect(quests.includes(`"${litFlag(id)}"`), litFlag(id)).toBe(true);
      expect(sites.some((s) => s.signal === `lantern:${id}`), id).toBe(true);
      expect(wm.lanterns.some((l) => l.id === id && l.signal === `lantern:${id}`), id).toBe(true);
    }
  });
  it('crossroads and heart have no quest signal and are not drawn here', () => {
    expect(LANTERN_MODEL['crossroads']).toBeUndefined();
    expect(LANTERN_MODEL['heart']).toBeUndefined();
  });
  it('lit follows the world flag only', () => {
    expect(isLit({ quests: { flags: {} } } as never, 'lake')).toBe(false);
    expect(isLit({ quests: { flags: { 'unlock:lake_lantern': true } } } as never, 'lake')).toBe(true);
    expect(isLit({ quests: { flags: { 'unlock:lake_lantern': true } } } as never, 'forest')).toBe(false);
    expect(isLit({} as never, 'lake')).toBe(false);
  });
});
