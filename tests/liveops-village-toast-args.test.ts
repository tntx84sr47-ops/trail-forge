/* ==== LIVEOPS ==== S-4fa11e9: village toasts name the villages in the phone's language (the sim sends the RU names). */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { localizeVillageArgs } from '../client/src/ui/village-toast-args';

const V = [{ name: { ru: 'Озёрная', en: 'Lakeside' } }, { name: { ru: 'Лесная', en: 'Woodhollow' } }];

describe('S-4fa11e9: village names in toasts', () => {
  it('EN gets the English names; RU keeps the Russian ones', () => {
    expect(localizeVillageArgs('toast.village_caravan', { from: 'Озёрная', to: 'Лесная' }, V, 'en')).toEqual({ from: 'Lakeside', to: 'Woodhollow' });
    expect(localizeVillageArgs('toast.village_tier', { name: 'Озёрная', tier: 2 }, V, 'en')).toEqual({ name: 'Lakeside', tier: 2 });
    const ru = { from: 'Озёрная', to: 'Лесная' };
    expect(localizeVillageArgs('toast.village_war', ru, V, 'ru')).toBe(ru); // unchanged object
  });
  it('other toasts, unknown names and no villages are left alone', () => {
    const a = { name: 'Озёрная' };
    expect(localizeVillageArgs('toast.item_broke', a, V, 'en')).toBe(a);
    expect(localizeVillageArgs('toast.village_built', { name: 'Нечто', type: 'well' }, V, 'en')).toEqual({ name: 'Нечто', type: 'well' });
    expect(localizeVillageArgs('toast.village_built', a, [], 'en')).toBe(a);
    expect(localizeVillageArgs('toast.village_built', undefined, V, 'en')).toBeUndefined();
  });
  it('covers every village toast the sim sends with a name (all pass .name.ru today)', () => {
    const sim = readFileSync('shared/villages/sim.ts', 'utf8');
    const keys = [...sim.matchAll(/ctx\.toast\('(toast\.village_\w+)', \{([^}]*)\}/g)];
    expect(keys.length).toBeGreaterThanOrEqual(6);
    for (const [, key, body] of keys) {
      expect(key!.startsWith('toast.village_')).toBe(true);
      for (const m of body!.matchAll(/(\w+): [\w.]+\.name\.ru/g)) expect(['name', 'from', 'to']).toContain(m[1]);
    }
  });
});
