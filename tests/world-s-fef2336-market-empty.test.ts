import { describe, it, expect } from 'vitest';
import { emptyExchangeHtml, emptyMarketHtml, mapShowDetail, nearestVillage } from '../client/src/ui/panels/market-empty';

/* S-fef2336: empty Market / Exchange windows — icon + one line + one action. */
const villages = [
  { id: 'lakeside', name: { ru: 'Приозёрная', en: 'Lakeside' }, center: { x: 100, z: 0 } },
  { id: 'ridge', name: { ru: 'Горная', en: 'Ridge' }, center: { x: -400, z: 300 } },
];
const st = (x: number, z: number, vs = villages) => ({ villages: vs, player: { position: { x, y: 0, z } } }) as never;
const T: Record<string, string> = {
  'market.empty_near': 'Nearest village: {name}, {m} m',
  'market.show_map': 'Show on the map',
  'market.none': 'Walk up to a village to open its market.',
  'exch.empty': 'No players nearby',
  'exch.none': 'Stand within {n} m of another player to trade directly.',
  'exch.tab_family': 'Family store',
};
const X = {
  t: (k: string) => T[k] ?? k,
  esc: (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`),
  loc: (n: { ru: string; en: string }) => n.en,
  fill: (s: string, a: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(a[k] ?? '')),
};

describe('S-fef2336 empty market / exchange', () => {
  it('nearest village by centre, distance rounded to 10 m (min 10)', () => {
    expect(nearestVillage(st(-128, 0))).toMatchObject({ id: 'lakeside', m: 230 });
    expect(nearestVillage(st(-390, 290))).toMatchObject({ id: 'ridge', m: 10 });
    expect(nearestVillage(st(0, 0, []))).toBeNull();
  });
  it('market: icon, one clear line with name and metres, one «Show on the map» action', () => {
    const h = emptyMarketHtml(st(-128, 0), X);
    expect(h).toContain('🏘');
    expect(h).toContain('Nearest village: Lakeside, 230 m');
    expect(h.match(/<button/g)?.length).toBe(1);
    expect(h).toContain('data-mapgo="lakeside"');
    expect(h).not.toContain('mk-tab');
  });
  it('market with no villages: the old line, no action', () => {
    const h = emptyMarketHtml(st(0, 0, []), X);
    expect(h).toContain('Walk up to a village');
    expect(h).not.toContain('<button');
  });
  it('exchange: «No players nearby» + reach rule; «Family store» only when it can be used', () => {
    const on = emptyExchangeHtml(X, 12, true);
    expect(on).toContain('No players nearby');
    expect(on).toContain('within 12 m');
    expect(on).toContain('data-xt="family"');
    expect(emptyExchangeHtml(X, 12, false)).not.toContain('<button');
  });
  it('map pin goes to the village centre with its name', () => {
    const v = nearestVillage(st(-128, 0))!;
    expect(mapShowDetail(v, 'Lakeside')).toEqual({ x: 100, z: 0, label: 'Lakeside', icon: '🏘' });
  });
});
