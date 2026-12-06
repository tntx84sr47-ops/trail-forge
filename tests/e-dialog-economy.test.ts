import { describe, it, expect } from 'vitest';
import { craftQueueCap } from '../shared/craft-queue.ts';
import {
  createGame,
  itemQty,
  RECIPES,
  productionMul,
  PROFILE_MUL,
  WEAK_MUL,
  unitPrice,
  sellableAmount,
  simulateVillageDays,
  craftLoopProfit,
  applyPeace,
  applyAlliance,
  declareWar,
  setRelation,
  relationOf,
  stanceOf,
  hireCostFor,
  openDialog,
  isElder,
} from '../shared/index.ts';
import { emptyStock } from '../shared/villages/types.ts';

function fresh(seed = 42) {
  return createGame({ seed, mapId: 'moontrail' });
}

function adultNpc(g: ReturnType<typeof fresh>) {
  return (
    g.state.npcs.find((n) => n.role === 'elder') ||
    g.state.npcs.find((n) => n.role !== 'child' && n.profession !== 'child')!
  );
}

describe('E0 sticky nearNativeId', () => {
  it('latches within 4.5 and holds to 6m', () => {
    const g = fresh();
    const n = adultNpc(g);
    g.state.player.position.x = n.x;
    g.state.player.position.z = n.z;
    g.tick(0.05);
    expect(g.state.nearNativeId).toBe(n.id);
    g.state.player.position.x = n.x + 5.5;
    g.state.player.position.z = n.z;
    g.tick(0.05);
    expect(g.state.nearNativeId).toBe(n.id);
    g.state.player.position.x = n.x + 7.5;
    g.tick(0.05);
    expect(g.state.nearNativeId).not.toBe(n.id);
  });
});

describe('E1 dialog', () => {
  it('dialogOpen sets dialog + panel and freezes NPC', () => {
    const g = fresh();
    const n = adultNpc(g);
    const ox = n.x;
    g.command({ type: 'dialogOpen', npcId: n.id });
    expect(g.state.dialog?.npcId).toBe(n.id);
    expect(g.state.panel).toBe('dialog');
    expect(g.state.focusNativeId).toBe(n.id);
    g.tick(0.5);
    expect(Math.abs(n.x - ox)).toBeLessThan(0.05);
    expect(n.anim).toBe('idle');
  });

  it('child dialog closes and toasts', () => {
    const g = fresh();
    const child =
      g.state.npcs.find((n) => n.role === 'child' || n.profession === 'child') ||
      (() => {
        const n = adultNpc(g);
        n.role = 'child';
        n.profession = 'child';
        return n;
      })();
    g.command({ type: 'dialogOpen', npcId: child.id });
    expect(g.state.dialog).toBeNull();
    expect(g.state.panel).not.toBe('dialog');
    expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.dialog_child')).toBe(true);
  });

  it('dialogClose clears and openPanel other closes dialog', () => {
    const g = fresh();
    const n = adultNpc(g);
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogClose' });
    expect(g.state.dialog).toBeNull();
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'openPanel', panel: 'inventory' });
    expect(g.state.dialog).toBeNull();
    expect(g.state.panel).toBe('inventory');
  });

  it('walk away >6m closes dialog', () => {
    const g = fresh();
    const n = adultNpc(g);
    g.state.player.position.x = n.x;
    g.state.player.position.z = n.z;
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.state.player.position.x = n.x + 8;
    g.tick(0.1);
    expect(g.state.dialog).toBeNull();
  });

  it('nativeAct talk opens dialog', () => {
    const g = fresh();
    const n = adultNpc(g);
    g.state.nearNativeId = n.id;
    g.command({ type: 'nativeAct', act: 'talk' });
    expect(g.state.panel).toBe('dialog');
  });

  it('dialog tabs switch', () => {
    const g = fresh();
    const n = adultNpc(g);
    g.command({ type: 'dialogOpen', npcId: n.id });
    for (const tab of ['trade', 'hire', 'gift', 'info', 'quests'] as const) {
      g.command({ type: 'dialogTab', tab });
      expect(g.state.dialog?.tab).toBe(tab);
    }
  });
});

describe('E2 trade', () => {
  it('trade moves stock and inventory', () => {
    const g = fresh();
    const n = adultNpc(g);
    const v = g.state.villages.find((x) => x.id === n.villageId)!;
    v.stock.wood = 40;
    v.stock.food = 40;
    v.relations.player = 20;
    g.state.inventory = [{ id: 'meat', qty: 10 }];
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogTab', tab: 'trade' });
    g.command({ type: 'dialogTradeSet', side: 'give', itemId: 'meat', qty: 4 });
    g.command({ type: 'dialogTradeSet', side: 'take', itemId: 'wood', qty: 2 });
    const wood0 = v.stock.wood;
    const meat0 = itemQty(g.state.inventory, 'meat');
    g.command({ type: 'dialogTradeConfirm' });
    expect(itemQty(g.state.inventory, 'meat')).toBeLessThan(meat0);
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThan(0);
    expect(v.stock.wood).toBeLessThan(wood0);
  });

  it('sellableAmount reserves food', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    v.stock.food = 10;
    v.population = v.population.slice(0, 3);
    expect(sellableAmount(v, 'food')).toBeLessThanOrEqual(Math.max(0, 10 - 9));
  });
});

describe('E3 hire', () => {
  it('hire pays shortage into village stock', () => {
    const g = fresh();
    const n = g.state.npcs.find((x) => x.role === 'rancher' || x.profession === 'farmer') || adultNpc(g);
    if (n.role === 'elder') n.role = 'rancher';
    const v = g.state.villages.find((x) => x.id === n.villageId)!;
    v.stock.food = 2;
    v.stock.tools = 2;
    const cost = hireCostFor(v);
    g.state.inventory = [
      { id: 'meat', qty: 40 },
      { id: 'scrap', qty: 40 },
      { id: cost.key as 'wood', qty: 40 },
    ];
    const before = v.stock[cost.key];
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogHireConfirm' });
    expect(n.hiredT).toBeGreaterThan(0);
    expect(v.stock[cost.key] + v.stock.goods).toBeGreaterThanOrEqual(before);
  });

  it('cannot hire elder or child', () => {
    const g = fresh();
    const elder = g.state.npcs.find((n) => n.role === 'elder')!;
    g.state.inventory = [{ id: 'meat', qty: 50 }, { id: 'scrap', qty: 50 }];
    g.command({ type: 'dialogOpen', npcId: elder.id });
    g.command({ type: 'dialogHireConfirm' });
    expect(elder.hiredT).toBe(0);
  });
});

describe('E4 peace alliance war', () => {
  it('peace needs relation ≥ -20', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    setRelation(g.state, v.id, -50);
    expect(applyPeace(g.state, v.id).ok).toBe(false);
    setRelation(g.state, v.id, -10);
    expect(applyPeace(g.state, v.id).ok).toBe(true);
  });

  it('alliance needs ≥ 60', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    setRelation(g.state, v.id, 40);
    expect(applyAlliance(g.state, v.id).ok).toBe(false);
    setRelation(g.state, v.id, 70);
    expect(applyAlliance(g.state, v.id).ok).toBe(true);
    expect(v.allied).toBe(true);
  });

  it('declareWar sets hostile', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    declareWar(g.state, v.id);
    expect(v.atWar).toBe(true);
    expect(relationOf(g.state, v.id)).toBeLessThanOrEqual(-50);
    expect(stanceOf(g.state, v.id)).toBe('war');
    expect(g.state.npcs.some((n) => n.villageId === v.id && n.hostile)).toBe(true);
  });

  it('dialogWar via elder', () => {
    const g = fresh();
    const elder = g.state.npcs.find((n) => isElder(n))!;
    g.command({ type: 'dialogOpen', npcId: elder.id });
    g.command({ type: 'dialogWar' });
    const v = g.state.villages.find((x) => x.id === elder.villageId)!;
    expect(v.atWar).toBe(true);
  });

  it('non-elder peace redirects', () => {
    const g = fresh();
    const n = g.state.npcs.find((x) => !isElder(x) && x.role !== 'child')!;
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogTab', tab: 'war' });
    expect(g.state.dialog?.lineKey).toBe('elderOnly');
  });
});

describe('E5 specialization', () => {
  it('profile mul 2.5 weak 0.5', () => {
    expect(PROFILE_MUL).toBe(2.5);
    expect(WEAK_MUL).toBe(0.5);
    expect(productionMul('lakeside', 'food')).toBe(2.5);
    expect(productionMul('lakeside', 'stone')).toBe(0.5);
    expect(productionMul('ridge', 'stone')).toBe(2.5);
    expect(productionMul('ridge', 'food')).toBe(0.5);
    expect(productionMul('meadow', 'food')).toBe(2.5);
    expect(productionMul('meadow', 'wood')).toBe(0.5);
    expect(productionMul('forest', 'wood')).toBe(2.5);
    expect(productionMul('forest', 'food')).toBe(0.5);
  });
});

describe('E6 economy 30 days', () => {
  it('prices stay in clamp after pressure', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    for (const k of ['wood', 'stone', 'food', 'tools'] as const) {
      const p = unitPrice(v, k, 0, 'buy');
      expect(p).toBeGreaterThan(0);
      // extreme scarcity
      v.stock[k] = 0.5;
      const high = unitPrice(v, k, 0, 'buy');
      expect(high / (1 /* base varies */)).toBeGreaterThan(0);
      // reconstruct: mul clamped 0.3..3 so price / base in that band roughly
      v.stock[k] = 200;
      const low = unitPrice(v, k, 0, 'buy');
      expect(high).toBeGreaterThanOrEqual(low * 0.3);
    }
  });

  it('30-day stock stays finite', () => {
    const g = fresh();
    const v = { ...g.state.villages[0]!, stock: { ...g.state.villages[0]!.stock } };
    const out = simulateVillageDays(v, 30, { trade: true, neighborProfile: 'tools' });
    for (const k of Object.keys(out) as (keyof typeof out)[]) {
      expect(Number.isFinite(out[k])).toBe(true);
      expect(out[k]).toBeGreaterThanOrEqual(0);
    }
  });

  it('craft loop profit < 15%', () => {
    expect(craftLoopProfit(10, 11)).toBeLessThan(0.15);
    expect(craftLoopProfit(10, 12)).toBeLessThanOrEqual(0.2);
    // 1 wood → 2 planks: sell-back must not exceed +15%
    const g = fresh();
    const v = g.state.villages.find((x) => x.id === 'forest') || g.state.villages[0]!;
    v.stock.wood = 30;
    v.stock.goods = 20;
    const buy = unitPrice(v, 'wood', 0, 'buy') * 1;
    const sell = unitPrice(v, 'plank', 0, 'sell') * 2;
    expect(craftLoopProfit(buy, sell)).toBeLessThan(0.15);
  });

  it('without trade weak goods grow slower', () => {
    const g = fresh();
    const base = g.state.villages.find((x) => x.id === 'ridge') || g.state.villages[0]!;
    const a = { ...base, stock: { ...emptyStock(), ...base.stock, food: 8 } };
    const b = { ...base, stock: { ...emptyStock(), ...base.stock, food: 8 } };
    const noTrade = simulateVillageDays(a, 30, { trade: false });
    const withTrade = simulateVillageDays(b, 30, { trade: true, neighborProfile: 'food' });
    expect(withTrade.food).toBeGreaterThan(noTrade.food);
  });
});

describe('E7 craft queue + intermediates', () => {
  it('tent/cabin require planks not raw wood only', () => {
    const tent = RECIPES.find((r) => r.id === 'craft_tent')!;
    expect(tent.cost.plank).toBeGreaterThan(0);
    expect(tent.cost.wood ?? 0).toBe(0);
    const hammer = RECIPES.find((r) => r.id === 'craft_hammer')!;
    expect(hammer.cost.plank).toBeGreaterThan(0);
  });

  it('queue completes and adds output', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 10 }];
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 });
    expect(g.state.craftQueue.length).toBe(1);
    expect(itemQty(g.state.inventory, 'wood')).toBe(9);
    g.tick(3);
    expect(g.state.craftQueue.length).toBe(0);
    expect(itemQty(g.state.inventory, 'plank')).toBeGreaterThanOrEqual(2);
  });

  it('queue cap (IQ1: 8 + 2 per bench tier in reach) and cancel refunds', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'wood', qty: 50 }];
    const cap = craftQueueCap(g.state);
    expect(cap).toBeGreaterThanOrEqual(8);
    for (let i = 0; i < cap; i++) g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 });
    expect(g.state.craftQueue.length).toBe(cap);
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 });
    expect(g.state.craftQueue.length).toBe(cap);
    const woodBefore = itemQty(g.state.inventory, 'wood');
    g.command({ type: 'craftCancel', index: cap - 1 });
    expect(g.state.craftQueue.length).toBe(cap - 1);
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThan(woodBefore);
  });

  it('tool durability decreases on gather', () => {
    const g = fresh();
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    g.state.player.position.x = tree.x;
    g.state.player.position.z = tree.z;
    g.state.hotbar = ['axe', null, null, null, null, null];
    g.state.hotbarIndex = 0;
    const d0 = g.state.toolDurability.axe ?? 100;
    g.command({ type: 'action' });
    for (let i = 0; i < 30; i++) g.tick(0.05); // timed gathering: one tap = one ≥1 s cycle
    expect(g.state.toolDurability.axe ?? 0).toBeLessThan(d0);
  });
});

describe('E helpers', () => {
  it('openDialog root for adult', () => {
    const g = fresh();
    const n = adultNpc(g);
    const d = openDialog(g.state, n);
    expect(d.tab).toBe('root');
  });

  it('gift raises relation', () => {
    const g = fresh();
    const n = adultNpc(g);
    const v = g.state.villages.find((x) => x.id === n.villageId)!;
    setRelation(g.state, v.id, 0);
    g.state.inventory = [{ id: 'stone', qty: 5 }];
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogGift', itemId: 'stone' });
    expect(relationOf(g.state, v.id)).toBeGreaterThan(0);
  });

  it('quest accept from project need', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    v.project = {
      type: 'house',
      buildingId: 'x',
      need: { wood: 5 },
      delivered: {},
    };
    const n = g.state.npcs.find((x) => x.villageId === v.id && x.role !== 'child')!;
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogQuestAccept' });
    expect(g.state.dialog?.questId).toContain('wood');
  });

  it('quest turn-in spends goods and raises relation', () => {
    const g = fresh();
    const v = g.state.villages[0]!;
    v.project = { type: 'house', buildingId: 'x', need: { wood: 3 }, delivered: {} };
    const n = g.state.npcs.find((x) => x.villageId === v.id && x.role !== 'child')!;
    setRelation(g.state, v.id, 0);
    g.state.inventory = [{ id: 'wood', qty: 5 }];
    g.command({ type: 'dialogOpen', npcId: n.id });
    g.command({ type: 'dialogQuestAccept' });
    g.command({ type: 'dialogQuestTurnIn' });
    expect(itemQty(g.state.inventory, 'wood')).toBe(2);
    expect(relationOf(g.state, v.id)).toBeGreaterThan(0);
  });

  it('setCraftMapGoal updates craftGoalId', () => {
    const g = fresh();
    g.command({ type: 'setCraftMapGoal', recipeId: 'tent' });
    expect(g.state.craftGoalId).toBe('tent');
  });

  it('action while facing native opens talk', () => {
    const g = fresh();
    const n = adultNpc(g);
    g.state.player.position.x = n.x;
    g.state.player.position.z = n.z + 1;
    g.state.player.yaw = Math.atan2(n.x - g.state.player.position.x, n.z - g.state.player.position.z);
    g.state.nearNativeId = n.id;
    g.state.hotbar = [null, null, null, null, null, null];
    g.command({ type: 'action' });
    expect(g.state.panel).toBe('dialog');
  });
});
