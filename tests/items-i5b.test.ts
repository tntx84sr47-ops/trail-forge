/**
 * ITEMS I5b: authored sidegrades (swift / sturdy / steady) for the first-slice items, set by a refit at a workbench.
 * No random affixes, no new ids, no new value: a trade-off on the same row (shared/sidegrade.ts, data/items.json).
 */
import { describe, expect, it } from 'vitest';
import itemsJson from '../data/items.json';
import { createGame } from '../shared/create-game.ts';
import { SIDEGRADES, sgSpec, sidegradesOf, type Grade, type Sidegrade } from '../shared/quality.ts';
import { itemMax, toolCycle } from '../shared/repair.ts';
import { REFIT_MAT, REFIT_SCRAP, refitQuote, sgStamina } from '../shared/sidegrade.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { playerLoad } from '../shared/weight.ts';
import { resalePayAt } from '../shared/resale.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

type G = ReturnType<typeof createGame>;
function atBench(seed = 3, bench = true): G {
  const g = createGame({ seed });
  const s = g.state;
  s.builds = s.builds.filter((b) => !b.id.startsWith('workbench'));
  if (bench) {
    const p = s.player.position;
    s.builds.push({ uid: 'b_wb', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as never);
  }
  addItem(s.inventory, 'scrap' as never, 40);
  addItem(s.inventory, 'wood' as never, 40);
  addItem(s.inventory, 'hide' as never, 40);
  return g;
}
const give = (s: GameState, id: string, g: Grade = 2, dur?: number, sg?: Sidegrade) => {
  const uid = `t${s.inventory.length}_${id}`;
  s.inventory.push({ id: id as never, qty: 1, g, dur: dur ?? itemMax(id, g, sg), uid, by: 'Mira', ...(sg ? { sg } : {}) });
  return uid;
};
let n = 0;
const refit = (g: G, uid: string, sg: Sidegrade | null, txId = `rf${n++}`) => g.command({ type: 'itemRefit', uid, sg, txId } as never);
const row = (s: GameState, uid: string) => s.inventory.find((r) => r.uid === uid)!;
const toasts = (g: G) => (g.drainEvents() as GameEvent[]).filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);

describe('I5b sidegrade data', () => {
  it('authored for exactly the first four items; every variant is a trade-off (one gain, one cost), never an upgrade', () => {
    const withSg = Object.entries(itemsJson.items as Record<string, { sidegrades?: object }>).filter(([, d]) => d.sidegrades).map(([id]) => id);
    expect(withSg.sort()).toEqual(['axe', 'pick', 'ranger_bag', 'trail_boots']);
    for (const id of withSg)
      for (const k of sidegradesOf(id)) {
        const f = sgSpec(id, k);
        const gains = [f.effect > 1, f.durability > 1, f.stamina < 1].filter(Boolean).length;
        const costs = [f.effect < 1, f.durability < 1, f.stamina > 1].filter(Boolean).length;
        expect(gains, `${id} ${k}`).toBe(1);
        expect(costs, `${id} ${k}`).toBeGreaterThanOrEqual(1);
      }
    expect(sidegradesOf('axe')).toEqual(SIDEGRADES);
    expect(sidegradesOf('ranger_bag')).toEqual(['swift', 'sturdy']); // a bag uses no stamina
    expect(sidegradesOf('hunter_vest')).toEqual([]);
    expect(sgSpec('axe', 'bogus')).toEqual({ effect: 1, durability: 1, stamina: 1 });
  });
  it('max condition follows the variant; the resale value does not (no new value)', () => {
    expect(itemMax('axe', 2, 'sturdy')).toBe(Math.round(itemMax('axe', 2) * 1.4));
    expect(itemMax('axe', 2, 'swift')).toBe(Math.round(itemMax('axe', 2) * 0.75));
    expect(itemMax('axe', 2, 'steady')).toBe(itemMax('axe', 2));
    for (const k of SIDEGRADES) expect(resalePayAt({ id: 'axe', g: 2, sg: k }, 0)).toBe(resalePayAt({ id: 'axe', g: 2 }, 0));
  });
});

describe('I5b refit', () => {
  it('at a workbench: costs scrap + the repair material, keeps uid / grade / maker and the condition share; nothing else moves', () => {
    const g = atBench();
    const s = g.state;
    const uid = give(s, 'axe', 3, Math.floor(itemMax('axe', 3) / 2));
    const before = ledger(s);
    const q = refitQuote(s, uid, 'sturdy')!;
    expect(q.ok).toBe(true);
    expect(q.cost).toEqual({ scrap: REFIT_SCRAP, wood: REFIT_MAT });
    expect(refit(g, uid, 'sturdy')).toBe(true);
    const r = row(s, uid);
    expect([r.sg, r.g, r.by, r.uid]).toEqual(['sturdy', 3, 'Mira', uid]);
    expect(r.dur).toBe(q.dur);
    expect(r.dur! / itemMax('axe', 3, 'sturdy')).toBeLessThanOrEqual(0.5);
    expect(r.dur! / itemMax('axe', 3, 'sturdy')).toBeGreaterThan(0.49);
    const d = ledgerDiff(before, ledger(s));
    expect(d.sort()).toEqual([`scrap -${REFIT_SCRAP}`, `wood -${REFIT_MAT}`]);
    expect(toasts(g)).toContain('toast.refit_sturdy');
    expect(checkInvariants(s)).toEqual([]);
    // leather gear pays in hide
    const b = give(s, 'trail_boots', 1);
    expect(refitQuote(s, b, 'steady')!.cost).toEqual({ scrap: REFIT_SCRAP, hide: REFIT_MAT });
  });
  it('refused without a workbench, without materials, for the same variant, an unknown one or an item without variants', () => {
    const g = atBench(4, false);
    const s = g.state;
    const uid = give(s, 'pick');
    expect(refit(g, uid, 'swift')).toBe(false);
    expect(toasts(g)).toContain('toast.refit_bench');
    const g2 = atBench(4);
    const s2 = g2.state;
    const u2 = give(s2, 'pick', 1, undefined, 'swift');
    expect(refit(g2, u2, 'swift')).toBe(false);
    expect(toasts(g2)).toContain('toast.refit_same');
    expect(refit(g2, u2, 'bogus' as never)).toBe(false);
    expect(refitQuote(s2, give(s2, 'hunter_vest'), 'swift')).toBeNull();
    s2.inventory = s2.inventory.filter((r) => r.id !== 'scrap');
    expect(refit(g2, u2, 'sturdy')).toBe(false);
    expect(row(s2, u2).sg).toBe('swift');
    expect(toasts(g2)).toContain('toast.need');
  });
  it('same txId twice = one refit; back to plain removes the variant and costs the same', () => {
    const g = atBench(5);
    const s = g.state;
    const uid = give(s, 'axe');
    const scrap = plainTotal(s.inventory, 'scrap');
    expect(refit(g, uid, 'swift', 'tx-a')).toBe(true);
    expect(refit(g, uid, 'sturdy', 'tx-a')).toBe(false);
    expect(row(s, uid).sg).toBe('swift');
    expect(refit(g, uid, null)).toBe(true);
    expect(row(s, uid).sg).toBeUndefined();
    expect(plainTotal(s.inventory, 'scrap')).toBe(scrap - 2 * REFIT_SCRAP);
  });
  it('refit ping-pong never raises the condition share (no free repair), a broken item stays broken', () => {
    const g = atBench(6);
    const s = g.state;
    addItem(s.inventory, 'scrap' as never, 200);
    addItem(s.inventory, 'wood' as never, 200);
    const uid = give(s, 'axe', 4, 97);
    let share = 97 / itemMax('axe', 4);
    for (let i = 0; i < 30; i++) {
      expect(refit(g, uid, (['swift', 'sturdy', 'steady', null] as const)[i % 4]!)).toBe(true);
      const r = row(s, uid);
      const now = r.dur! / itemMax('axe', 4, r.sg);
      expect(now).toBeLessThanOrEqual(share + 1e-9);
      share = now;
    }
    const broken = give(s, 'pick', 2, 0);
    expect(refit(g, broken, 'sturdy')).toBe(true);
    expect(row(s, broken).dur).toBe(0);
    expect(checkInvariants(s)).toEqual([]);
  });
});

describe('I5b effects', () => {
  it('a held swift tool gathers faster, a sturdy one a little slower; a steady one uses less stamina', () => {
    const speed = (sg?: Sidegrade) => {
      const g = atBench(7);
      const uid = give(g.state, 'axe', 0, undefined, sg);
      row(g.state, uid).eq = 1;
      return toolCycle(g.state, 'axe', []).speed;
    };
    expect(speed('swift')).toBeCloseTo(1.12, 6);
    expect(speed('sturdy')).toBeCloseTo(0.92, 6);
    expect(speed()).toBe(1);
    const g = atBench(7);
    const uid = give(g.state, 'axe', 0, undefined, 'steady');
    expect(sgStamina(g.state, 'axe')).toBe(1); // not held
    row(g.state, uid).eq = 1;
    expect(sgStamina(g.state, 'axe')).toBe(0.7);
    row(g.state, uid).dur = 0;
    expect(sgStamina(g.state, 'axe')).toBe(1); // broken: no bonus
  });
  it('steady boots drain less stamina when sprinting; swift boots are faster (mobility); worn variants survive equip / unequip', () => {
    const drain = (sg?: Sidegrade) => {
      const g = atBench(8);
      const s = g.state;
      const uid = give(s, 'trail_boots', 0, undefined, sg);
      g.command({ type: 'equipUid', uid } as never);
      expect(s.equipQ?.feet?.sg).toBe(sg);
      s.vitals.stamina = 100;
      s.vitals.maxStamina = 400;
      g.command({ type: 'move', x: 0, z: 1, sprint: true });
      g.tick(0.05);
      return 100 - s.vitals.stamina;
    };
    expect(drain('steady')).toBeCloseTo(drain() * 0.7, 6);
    const g = atBench(9);
    const s = g.state;
    const uid = give(s, 'trail_boots', 2, 50, 'swift');
    g.command({ type: 'equipUid', uid } as never);
    expect(s.equipQ!.feet).toMatchObject({ sg: 'swift', dur: 50, g: 2, uid });
    expect(checkInvariants(s)).toEqual([]);
    g.command({ type: 'unequip', slot: 'feet' } as never);
    expect(row(s, uid)).toMatchObject({ sg: 'swift', dur: 50, g: 2 });
  });
  it('a swift (roomy) bag carries more, a sturdy one a little less', () => {
    const cap = (sg?: Sidegrade) => {
      const g = atBench(10);
      const uid = give(g.state, 'ranger_bag', 1, undefined, sg);
      g.command({ type: 'equipUid', uid } as never);
      return playerLoad(g.state).cap;
    };
    const plain = cap();
    expect(cap('swift')).toBeGreaterThan(plain);
    expect(cap('sturdy')).toBeLessThan(plain);
  });
});

describe('I5b saves', () => {
  it('variants survive save → load (bag and worn); an unknown variant from a foreign save loads as the plain item', () => {
    const g = atBench(11);
    const s = g.state;
    const a = give(s, 'axe', 2, 120, 'sturdy');
    const b = give(s, 'trail_boots', 1, undefined, 'steady');
    g.command({ type: 'equipUid', uid: b } as never);
    s.inventory.push({ id: 'pick' as never, qty: 1, g: 1, dur: 50, uid: 'tz', sg: 'laser' as never });
    const blob = deserializeSave(serializeState(s))!;
    const g2 = createGame({ seed: 11 });
    applySaveBlob(g2.state, blob);
    g2.step();
    const s2 = g2.state;
    expect(row(s2, a)).toMatchObject({ sg: 'sturdy', dur: 120 });
    expect(s2.equipQ?.feet?.sg).toBe('steady');
    expect(row(s2, 'tz').sg).toBeUndefined();
    expect(checkInvariants(s2)).toEqual([]);
  });
});
