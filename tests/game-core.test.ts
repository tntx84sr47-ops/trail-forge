import { describe, it, expect, beforeEach } from 'vitest';
import {
  createGame,
  serializeState,
  deserializeSave,
  createHeightContext,
  createRng,
  addItem,
  takeItem,
  itemQty,
  BUILDABLES,
  RECIPES,
} from '../shared/index.ts';

function fresh(seed = 42, mapId: 'moontrail' | 'florida' = 'moontrail') {
  return createGame({ seed, mapId });
}

describe('createGame bootstrap', () => {
  it('defaults seed 42 moontrail', () => {
    const g = fresh();
    expect(g.state.seed).toBe(42);
    expect(g.state.mapId).toBe('moontrail');
  });
  it('florida map', () => {
    const g = fresh(7, 'florida');
    expect(g.state.mapId).toBe('florida');
  });
  it('spawns animals natives resources', () => {
    const g = fresh();
    expect(g.state.animals.length).toBeGreaterThan(30);
    expect(g.state.npcs.length).toBeGreaterThan(20);
    expect(g.state.resources.length).toBeGreaterThan(40);
  });
  it('vitals include hunger warmth fatigue', () => {
    const g = fresh();
    expect(g.state.vitals.hunger).toBe(100);
    expect(g.state.vitals.warmth).toBe(100);
    expect(g.state.vitals.fatigue).toBe(0);
  });
  it('heightAt is finite at camp', () => {
    const g = fresh();
    const h = g.heightAt(0, 0);
    expect(h).toBeGreaterThan(0);
    expect(h).toBeLessThan(40);
  });
});

describe('determinism from seed', () => {
  it('same seed same first animal id', () => {
    const a = fresh(100);
    const b = fresh(100);
    expect(a.state.animals[0]?.id).toBe(b.state.animals[0]?.id);
    expect(a.state.animals[0]?.x).toBeCloseTo(b.state.animals[0]?.x ?? 0, 5);
  });
  it('different seed changes fauna', () => {
    const a = fresh(1);
    const b = fresh(2);
    expect(a.state.animals[0]?.yaw).not.toBe(b.state.animals[0]?.yaw);
  });
  it('rng sequence stable', () => {
    const r1 = createRng(99);
    const r2 = createRng(99);
    expect(r1.next()).toBe(r2.next());
    expect(r1.next()).toBe(r2.next());
  });
  it('terrain height stable per seed', () => {
    const h1 = createHeightContext(55, 'moontrail').heightAt(12, -4);
    const h2 = createHeightContext(55, 'moontrail').heightAt(12, -4);
    expect(h1).toBe(h2);
  });
});

describe('movement', () => {
  let g: ReturnType<typeof createGame>;
  beforeEach(() => (g = fresh()));
  it('move updates sprint flag', () => {
    g.command({ type: 'move', x: 1, z: 0, sprint: true });
    g.tick(0.05);
    expect(g.state.player.sprinting).toBe(true);
  });
  it('tick advances position', () => {
    const x0 = g.state.player.position.x;
    g.command({ type: 'move', x: 0, z: 1 });
    g.tick(0.2);
    expect(g.state.player.position.z).not.toBeCloseTo(x0, 2);
  });
  it('jump when grounded', () => {
    g.command({ type: 'jump' });
    g.tick(0.02);
    expect(g.state.player.velocity.y).toBeGreaterThan(0);
  });
  it('crouch lowers anim path', () => {
    g.command({ type: 'crouch', on: true });
    g.command({ type: 'move', x: 0, z: 1 });
    g.tick(0.3);
    expect(g.state.player.crouching).toBe(true);
  });
  it('look clamps pitch', () => {
    g.command({ type: 'look', yaw: 1, pitch: 9 });
    expect(g.state.player.pitch).toBeLessThanOrEqual(1.2);
  });
  it('sprint drains stamina', () => {
    g.command({ type: 'move', x: 1, z: 0, sprint: true });
    const s0 = g.state.vitals.stamina;
    g.tick(1);
    expect(g.state.vitals.stamina).toBeLessThan(s0);
  });
  it('stamina regen when idle', () => {
    g.state.vitals.stamina = 40;
    g.tick(2);
    expect(g.state.vitals.stamina).toBeGreaterThan(40);
  });
});

describe('gathering', () => {
  let g: ReturnType<typeof createGame>;
  beforeEach(() => (g = fresh()));
  it('axe gathers wood near tree', () => {
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    g.state.player.position.x = tree.x;
    g.state.player.position.z = tree.z;
    g.command({ type: 'hotbar', slot: 0 });
    const wood0 = itemQty(g.state.inventory, 'wood');
    g.command({ type: 'action' });
    for (let i = 0; i < 30; i++) g.tick(0.05); // timed gathering: one tap = one ≥1 s cycle
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThan(wood0);
  });
  it('emits toast key not russian', () => {
    const tree = g.state.resources.find((r) => r.kind === 'tree')!;
    g.state.player.position.x = tree.x;
    g.state.player.position.z = tree.z;
    g.command({ type: 'hotbar', slot: 0 });
    g.command({ type: 'action' });
    for (let i = 0; i < 30; i++) g.tick(0.05); // timed gathering: one tap = one ≥1 s cycle
    const ev = g.drainEvents();
    const toast = ev.find((e) => e.type === 'toast');
    expect(toast?.type === 'toast' && toast.key).toMatch(/^toast\./);
    expect(JSON.stringify(toast)).not.toMatch(/[а-яА-Я]/);
  });
  it('pick gathers stone', () => {
    const node = g.state.resources.find((r) => r.kind === 'stone' && r.hp > 0)!;
    g.state.player.position.x = node.x;
    g.state.player.position.z = node.z;
    g.command({ type: 'hotbar', slot: 1 });
    const s0 = itemQty(g.state.inventory, 'stone');
    g.command({ type: 'action' });
    for (let i = 0; i < 30; i++) g.tick(0.05); // timed gathering: one tap = one ≥1 s cycle
    expect(itemQty(g.state.inventory, 'stone')).toBeGreaterThan(s0);
  });
  it('sickle gathers fiber', () => {
    const node = g.state.resources.find((r) => r.kind === 'fiber' && r.hp > 0)!;
    g.state.player.position.x = node.x;
    g.state.player.position.z = node.z;
    g.command({ type: 'hotbar', slot: 2 });
    g.command({ type: 'action' });
    for (let i = 0; i < 30; i++) g.tick(0.05); // timed gathering: one tap = one ≥1 s cycle
    expect(g.drainEvents().some((e) => e.type === 'toast')).toBe(true);
  });
});

describe('craft', () => {
  it('craft bandage spends cloth', () => {
    const g = fresh();
    const p = g.state.player.position;
    g.state.builds.push({ uid: 'wb1', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 });
    g.state.inventory = [{ id: 'cloth', qty: 3 }];
    g.command({ type: 'craft', recipeId: 'craft_bandage' });
    expect(itemQty(g.state.inventory, 'bandage')).toBe(2);
    expect(itemQty(g.state.inventory, 'cloth')).toBe(2);
  });
  it('craft fails without mats', () => {
    const g = fresh();
    g.state.inventory = [];
    g.command({ type: 'craft', recipeId: 'craft_hammer' });
    const ev = g.drainEvents();
    expect(ev.some((e) => e.type === 'toast' && e.key === 'toast.need')).toBe(true);
  });
  it('craft hammer', () => {
    const g = fresh();
    g.state.inventory = [
      { id: 'plank', qty: 10 },
      { id: 'stone', qty: 10 },
    ];
    g.command({ type: 'craft', recipeId: 'craft_hammer' });
    expect(g.state.inventory.filter((r) => r.id === 'hammer').length).toBe(1); // T-18: a crafted hammer is a unique instance
  });
  it('all recipes valid', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(4);
    for (const r of RECIPES) expect(r.id).toBeTruthy();
  });
});

describe('build', () => {
  it('select foundation opens ghost', () => {
    const g = fresh();
    g.command({ type: 'buildSelect', id: 'foundation' });
    g.tick(0.1);
    expect(g.state.build.selected).toBe('foundation');
    expect(typeof g.state.build.ghostX).toBe('number');
  });
  it('canPlace checks cost', () => {
    const g = fresh();
    g.state.inventory = [];
    const res = g.canPlace('foundation', g.state.camp.x + 5, 0, g.state.camp.z + 5, 0);
    expect(res.ok).toBe(false);
  });
  it('place crate when can', () => {
    const g = fresh();
    g.state.inventory = [
      { id: 'wood', qty: 50 },
      { id: 'stone', qty: 50 },
    ];
    g.command({ type: 'buildSelect', id: 'crate' });
    g.tick(0.05);
    if (g.state.build.canPlace) {
      const n = g.state.builds.length;
      g.command({ type: 'buildPlace' });
      expect(g.state.builds.length).toBe(n + 1);
    }
  });
  it('buildables catalog', () => {
    expect(BUILDABLES.some((b) => b.id === 'farm_plot')).toBe(true);
  });
});

describe('territory ward', () => {
  it('toggle ward spends scrap', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'scrap', qty: 5 }];
    g.command({ type: 'toggleWard' });
    expect(g.state.ward.on).toBe(true);
    expect(itemQty(g.state.inventory, 'scrap')).toBe(3);
  });
  it('ward off without cost', () => {
    const g = fresh();
    g.state.ward.on = true;
    g.command({ type: 'toggleWard' });
    expect(g.state.ward.on).toBe(false);
  });
});

describe('hunger warmth fatigue', () => {
  it('hunger decays over time', () => {
    const g = fresh();
    g.tick(120);
    expect(g.state.vitals.hunger).toBeLessThan(100);
  });
  it('warmth decays in storm', () => {
    const g = fresh();
    g.state.weather = 'storm';
    g.tick(60);
    expect(g.state.vitals.warmth).toBeLessThan(100);
  });
  it('family fatigue on hostile melee', () => {
    const g = fresh();
    g.command({ type: 'setFamily', on: true });
    const n = g.state.npcs.find((x) => x.role === 'hunter')!;
    n.hostile = true;
    n.x = g.state.player.position.x + 1;
    n.z = g.state.player.position.z;
    g.command({ type: 'hotbar', slot: 0 });
    g.command({ type: 'action' });
    expect(g.state.vitals.fatigue).toBeGreaterThan(0);
  });
});

describe('capture', () => {
  it('dart capture adds score', () => {
    const g = fresh();
    g.state.resources = g.state.resources.filter((r) => r.kind !== 'tree'); // C-B2a: trunks stop darts (this dart flies ~27 m past a tree)
    const a = g.state.animals[0]!;
    g.state.player.position.x = a.x - 3;
    g.state.player.position.z = a.z;
    g.state.player.position.y = g.heightAt(a.x, a.z) + 1;
    g.state.player.yaw = Math.atan2(a.x - g.state.player.position.x, a.z - g.state.player.position.z);
    g.state.player.pitch = -0.05;
    g.command({ type: 'hotbar', slot: 3 });
    g.command({ type: 'aim', on: true });
    g.tick(0.02);
    g.command({ type: 'fire' });
    for (let i = 0; i < 80; i++) g.tick(0.05);
    expect(g.state.captureScore).toBeGreaterThan(0);
  });
  it('lasso tames horse', () => {
    const g = fresh();
    const h = g.state.horses[0]!;
    g.state.player.position.x = h.x;
    g.state.player.position.z = h.z;
    g.command({ type: 'hotbar', slot: 5 });
    g.command({ type: 'fire' });
    expect(h.tamed).toBe(true);
  });
  it('family blocks axe fire', () => {
    const g = fresh();
    g.command({ type: 'setFamily', on: true });
    g.command({ type: 'hotbar', slot: 0 });
    g.command({ type: 'fire' });
    const ev = g.drainEvents();
    expect(ev.some((e) => e.type === 'toast' && e.key === 'toast.family_safe')).toBe(true);
  });
});

describe('trade native', () => {
  it('trade when near trader', () => {
    const g = fresh();
    const trader = g.state.npcs.find((n) => n.role === 'trader')!;
    g.state.player.position.x = trader.x;
    g.state.player.position.z = trader.z;
    g.tick(0.1);
    expect(g.state.nearNativeId).toBe(trader.id);
    const fiber0 = itemQty(g.state.inventory, 'fiber');
    g.command({ type: 'nativeAct', act: 'trade' });
    expect(itemQty(g.state.inventory, 'fiber')).toBeGreaterThan(fiber0);
  });
  it('hire spends scrap', () => {
    const g = fresh();
    const n = g.state.npcs.find((x) => x.role === 'rancher')!;
    g.state.player.position.x = n.x;
    g.state.player.position.z = n.z;
    g.tick(0.05);
    g.state.inventory = [{ id: 'scrap', qty: 2 }];
    g.state.nearNativeId = n.id;
    g.command({ type: 'nativeAct', act: 'hire' });
    expect(n.hiredT).toBeGreaterThan(0);
  });
});

describe('farms', () => {
  it('plant farm spends seed', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'seed_fiber', qty: 2 }];
    g.command({ type: 'plantFarm' });
    expect(g.state.farms.length).toBe(1);
  });
  it('farm grows ready', () => {
    const g = fresh();
    g.state.inventory = [{ id: 'seed_fiber', qty: 1 }];
    g.command({ type: 'plantFarm' });
    g.tick(60);
    expect(g.state.farms[0]?.ready).toBe(true);
  });
});

describe('save round-trip', () => {
  it('serialize deserialize', () => {
    const g = fresh();
    g.state.captureScore = 77;
    g.command({ type: 'exportSave' });
    const code = g.state.saveCode;
    expect(code.length).toBeGreaterThan(10);
    const blob = deserializeSave(code);
    expect(blob?.score).toBe(77);
  });
  it('import save command', () => {
    const g = fresh();
    g.command({ type: 'exportSave' });
    const code = g.state.saveCode;
    const g2 = fresh();
    g2.command({ type: 'importSave', code });
    expect(g2.state.captureScore).toBe(g.state.captureScore);
  });
});

describe('inventory helpers', () => {
  it('add take item', () => {
    const inv: { id: 'wood'; qty: number }[] = [];
    addItem(inv, 'wood', 3);
    expect(itemQty(inv, 'wood')).toBe(3);
    expect(takeItem(inv, 'wood', 2)).toBe(true);
    expect(itemQty(inv, 'wood')).toBe(1);
  });
});

describe('events drain', () => {
  it('drain clears pending', () => {
    const g = fresh();
    g.command({ type: 'setFamily', on: true });
    const e1 = g.drainEvents();
    expect(e1.length).toBeGreaterThanOrEqual(0);
    expect(g.drainEvents()).toHaveLength(0);
  });
});

describe('newGame reset', () => {
  it('switches map fauna', () => {
    const g = fresh();
    const n0 = g.state.animals.length;
    g.command({ type: 'newGame', mapId: 'florida', character: 'hero' });
    expect(g.state.mapId).toBe('florida');
    expect(g.state.animals.length).toBe(n0);
  });
});

describe('companion adam', () => {
  it('carry toggle near', () => {
    const g = fresh();
    g.state.companion.x = g.state.player.position.x;
    g.state.companion.z = g.state.player.position.z;
    g.command({ type: 'toggleCarryAdam' });
    expect(g.state.companion.carried).toBe(true);
  });
});

describe('mount horse', () => {
  it('mount when tamed', () => {
    const g = fresh();
    const h = g.state.horses[0]!;
    h.tamed = true;
    g.state.player.position.x = h.x;
    g.state.player.position.z = h.z;
    g.command({ type: 'mount' });
    expect(g.state.player.mounted).toBe(true);
  });
});

describe('time weather', () => {
  it('time advances', () => {
    const g = fresh();
    const t0 = g.state.timeOfDay;
    g.tick(10);
    expect(g.state.timeOfDay).not.toBe(t0);
  });
});