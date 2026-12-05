import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';

/** G47: a refused dialog trade tells why (the same reasons the barter window shows), not always "need". */
function setup() {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  const n = g.state.npcs.find((x) => x.role === 'elder') ?? g.state.npcs.find((x) => x.role !== 'child' && x.profession !== 'child')!;
  const v = g.state.villages.find((x) => x.id === n.villageId)!;
  v.stock.wood = 40;
  v.relations.player = 20;
  g.state.inventory = [{ id: 'meat', qty: 10 }];
  g.command({ type: 'dialogOpen', npcId: n.id });
  g.command({ type: 'dialogTab', tab: 'trade' });
  g.drainEvents();
  return { g, v };
}
const toastOf = (g: ReturnType<typeof setup>['g']) => {
  g.command({ type: 'dialogTradeConfirm' });
  return g.drainEvents().filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);
};

describe('G47 barter refusal toast', () => {
  it('empty offer → toast.barter_empty', () => {
    const { g } = setup();
    expect(toastOf(g)).toContain('toast.barter_empty');
  });
  it('asking far more than given → toast.barter_unfair', () => {
    const { g } = setup();
    g.command({ type: 'dialogTradeSet', side: 'give', itemId: 'meat', qty: 1 });
    g.command({ type: 'dialogTradeSet', side: 'take', itemId: 'wood', qty: 30 });
    expect(toastOf(g)).toContain('toast.barter_unfair');
  });
  it('giving what the bag does not hold → toast.need', () => {
    const { g } = setup();
    g.command({ type: 'dialogTradeSet', side: 'give', itemId: 'meat', qty: 50 });
    g.command({ type: 'dialogTradeSet', side: 'take', itemId: 'wood', qty: 1 });
    expect(toastOf(g)).toContain('toast.need');
  });
  it('every barter toast key exists in RU and EN', () => {
    for (const r of ['unfair', 'empty', 'reserve', 'stock']) {
      expect((en as Record<string, string>)[`toast.barter_${r}`]).toBeTruthy();
      expect((ru as Record<string, string>)[`toast.barter_${r}`]).toBeTruthy();
    }
  });
});
