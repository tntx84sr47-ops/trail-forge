/**
 * ITEMS B4: item art / labels (T-34 sprite rows × grades, broken), exchange offer snapshot for unique items, odds view numbers.
 * Client modules here import no `three` (root CI installs only root deps); i18n and gicon are mocked like tests/t34-equipment-art.
 */
import { describe, it, expect, vi } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RECIPES } from '../shared/data.ts';
import { craftOdds } from '../shared/repair.ts';
import { cumulative } from '../shared/quality.ts';
import { exchangeOffer } from '../shared/market.ts';

vi.mock('../client/src/i18n', () => ({ t: (k: string) => k, getLocale: () => 'en' }));
vi.mock('../client/src/ui/gicon', () => ({ itemIco: (id: string) => `<i data-ico="${id}"></i>`, esc: (s: string) => s }));

// Non-literal specifier: root tsc must not type-check client files (vite `import.meta.env`); vitest resolves it at run time.
const ART = '../client/src/ui/panels/items-art.ts';
type Art = {
  itemIcon: (r: { id: string; g?: number; dur?: number }, size?: number) => string;
  spritePos: (id: string, g: number) => string | null;
  gradeChip: (r: { id: string; g?: number; dur?: number }) => string;
  durBar: (dur: number, max: number) => string;
};
const art = (await import(/* @vite-ignore */ ART)) as Art;

describe('B4 item art (ChatGPT T-34 sprite b68c9779)', () => {
  it('axe/pick/trail_boots/ranger_bag × grades 0–4 pick their own sprite cell; others get a CSS frame; plain items stay plain', () => {
    const ids = ['axe', 'pick', 'trail_boots', 'ranger_bag'];
    const seen = new Set<string>();
    ids.forEach((id, row) => {
      for (let g = 0; g < 5; g++) {
        const html = art.itemIcon({ id, g, dur: 1e6 }, 48); // fresh (GFX-45: a worn one is drawn framed with its wear)
        expect(html).toContain(`background-position:${g * 25}% ${(row * 100) / 3}%`);
        expect(html).toContain(`grade.${g}`); // text label in aria-label, not only colour
        seen.add(art.spritePos(id, g)!);
      }
    });
    expect(seen.size).toBe(20);
    expect(art.itemIcon({ id: 'hammer', g: 2, dur: 10 }, 24)).toContain('framed');
    expect(art.itemIcon({ id: 'wood' })).toBe('<i data-ico="wood"></i>');
  });
  it('broken: class + "Broken" in the label and the grade chip; durability bar warns at 25/10/0', () => {
    const b = art.itemIcon({ id: 'pick', g: 4, dur: 0 });
    expect(b).toContain('broken');
    expect(b).toContain('items.broken');
    expect(art.gradeChip({ id: 'pick', g: 4, dur: 0 })).toContain('items.broken');
    expect(art.gradeChip({ id: 'pick', g: 4, dur: 1 })).toContain('grade.4');
    expect(art.durBar(20, 100)).toContain('w25');
    expect(art.durBar(9, 100)).toContain('w10');
    expect(art.durBar(0, 100)).toContain('w0');
    expect(art.durBar(80, 100)).toContain('80/100');
  });
});

describe('B4 exchange shows exactly which instance changes hands', () => {
  it('offer keeps a display snapshot (grade, condition, maker) of each offered uid; swap moves the same uid', () => {
    const g = createGame({ seed: 4 });
    const s = g.state;
    const a = s.activeId;
    const b = 'p_b';
    s.slices = { [b]: JSON.parse(JSON.stringify({ ...s, slices: {} })) } as never;
    (s.slices as Record<string, { player: { id: string } }>)[b]!.player.id = b;
    s.inventory.push({ id: 'axe', qty: 1, g: 3, dur: 77, uid: 'u_ax', by: 'Dad' } as never);
    const env = { events: [] as never[] };
    // Direct helpers: the room path is covered by tests/items-b1 (exchangeConfirm with uids).
    const x = { id: 'x1', a, b, offer: {}, ok: {}, rev: 0, t: 0 };
    (s.market as { trades: Record<string, unknown> }).trades = { x1: x };
    expect(exchangeOffer(s, env as never, { id: 'x1', items: {}, coins: 0, uids: ['u_ax'] })).toBe(true);
    expect((x.offer as Record<string, { view?: unknown[] }>)[a]!.view).toEqual([{ uid: 'u_ax', id: 'axe', g: 3, dur: 77, by: 'Dad' }]);
  });
});

describe('B4 odds view numbers', () => {
  it('"at least Superior" = P(grade ≥ 2) = the sum of the Superior…Legendary bars', () => {
    const g = createGame({ seed: 1 });
    const r = RECIPES.find((x) => x.id === 'craft_axe')!;
    const o = craftOdds(g.state, r);
    const cum = cumulative(o.dist);
    expect(cum[2]).toBeCloseTo(o.dist[2] + o.dist[3] + o.dist[4], 9);
    expect(cum[0]).toBeCloseTo(100, 6);
  });
});
