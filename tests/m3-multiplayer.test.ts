import { describe, it, expect } from 'vitest';
import { createGame, applyStateDiff, hashJson, serializeState, type Json } from '../shared/index.ts';

const wood = (g: ReturnType<typeof createGame>, id: string) =>
  g.playerView(id)!.inventory.find((i) => i.id === 'wood')?.qty ?? 0;

function room() {
  const g = createGame({ seed: 7, mapId: 'moontrail' });
  g.addPlayer('p2', { profile: 'adult', char: 'hero' });
  for (let i = 0; i < 5; i++) g.step();
  return g;
}

describe('M3 multi-player shared API', () => {
  it('a single-player save has exactly one host member', () => {
    const g = createGame({ seed: 7, mapId: 'moontrail' });
    expect(Object.keys(g.state.players)).toEqual(['p1']);
    expect(g.state.players.p1!.host).toBe(true);
    const loaded = createGame({ seed: 7, mapId: 'moontrail', save: serializeState(g.state) });
    expect(Object.keys(loaded.state.players)).toEqual(['p1']);
    expect(loaded.state.activeId).toBe('p1');
  });

  it('two players do not interfere: inventory, position and tools are separate', () => {
    const g = room();
    const tree = g.state.resources.find((r) => r.kind === 'tree')!;
    const p1 = g.state.player.position;
    p1.x = tree.x + 1;
    p1.z = tree.z;
    const far = g.state.slices.p2!.player.position;
    far.x = 300;
    far.z = 300;
    const w1 = wood(g, 'p1');
    const w2 = wood(g, 'p2');
    g.command({ type: 'action' }, 'p1'); // timed gathering: one tap = one ≥1 s cycle
    for (let i = 0; i < 60; i++) g.step();
    expect(wood(g, 'p1')).toBeGreaterThan(w1);
    expect(wood(g, 'p2')).toBe(w2);
    g.command({ type: 'setHotbarItem', slot: 0, itemId: 'pick' }, 'p2');
    expect(g.playerView('p2')!.hotbar[0]).toBe('pick');
    expect(g.playerView('p1')!.hotbar[0]).toBe('axe');
    g.command({ type: 'move', x: 0, z: 1 }, 'p2');
    const before = { ...g.state.slices.p2!.player.position };
    const p1Before = { ...g.state.player.position };
    for (let i = 0; i < 20; i++) g.step();
    const after = g.state.slices.p2!.player.position;
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(2);
    expect(g.state.player.position.x).toBeCloseTo(p1Before.x, 5);
    expect(g.state.player.position.z).toBeCloseTo(p1Before.z, 5);
    expect(g.state.activeId).toBe('p1');
  });

  it('rejects commands from unknown, offline and non-host players', () => {
    const g = room();
    expect(g.command({ type: 'jump' }, 'ghost')).toBe(false);
    expect(g.command({ type: 'newGame', mapId: 'moontrail', character: 'hero' }, 'p2')).toBe(false);
    expect(g.command({ type: 'importSave', code: 'x' }, 'p2')).toBe(false);
    g.setOnline('p2', false);
    expect(g.command({ type: 'move', x: 1, z: 0 }, 'p2')).toBe(false);
    expect(g.command({ type: 'move', x: 1, z: 0 }, 'p1')).toBe(true);
    g.setOnline('p2', true);
    expect(g.command({ type: 'jump' }, 'p2')).toBe(true);
  });

  it('cannot spend or craft with another player inventory', () => {
    const g = room();
    g.state.slices.p2!.inventory.length = 0;
    const crafted = g.command({ type: 'craft', recipeId: 'plank' }, 'p2');
    expect(crafted).toBe(true);
    g.step();
    expect(wood(g, 'p1')).toBe(24);
    expect(g.playerView('p2')!.inventory.length).toBe(0);
  });

  it('offline player is invulnerable, stays put and wakes on return', () => {
    const g = room();
    g.command({ type: 'move', x: 0, z: 1 }, 'p2');
    g.step();
    g.setOnline('p2', false);
    const pos = { ...g.state.slices.p2!.player.position };
    const hp = g.playerView('p2')!.vitals.hp;
    expect(g.damagePlayer('p2', 999)).toBe(false);
    for (let i = 0; i < 40; i++) g.step();
    const now = g.state.slices.p2!.player.position;
    expect(now.x).toBeCloseTo(pos.x, 5);
    expect(now.z).toBeCloseTo(pos.z, 5);
    expect(g.playerView('p2')!.vitals.hp).toBe(hp);
    g.setOnline('p2', true);
    expect(g.damagePlayer('p2', 10)).toBe(true);
    expect(g.playerView('p2')!.vitals.hp).toBeLessThan(hp);
  });

  it('Family and child members never die; hardcore keeps children out', () => {
    const g = room();
    g.state.familyMode = true;
    g.damagePlayer('p2', 9999);
    expect(g.playerView('p2')!.vitals.hp).toBeGreaterThanOrEqual(1);
    const h = createGame({ seed: 7, mapId: 'moontrail' });
    h.state.parental.hardcoreUnlocked = true;
    h.state.familyMode = false;
    expect(h.addPlayer('kid', { profile: 'child', char: 'jacqueline' })).toBe(false);
    expect(h.addPlayer('mom', { profile: 'adult', char: 'hero' })).toBe(true);
  });

  it('serialize -> deserialize gives the same hash and the same future', () => {
    const a = room();
    a.command({ type: 'move', x: 1, z: 1 }, 'p2');
    for (let i = 0; i < 30; i++) a.step();
    const snap = a.serialize();
    const b = createGame({ seed: 7, mapId: 'moontrail' });
    expect(b.deserialize(snap)).toBe(true);
    expect(b.stateHash()).toBe(a.stateHash());
    expect(b.serialize()).toBe(snap);
    for (let i = 0; i < 60; i++) {
      a.step();
      b.step();
    }
    expect(b.stateHash()).toBe(a.stateHash());
  });

  it('diffSince + applyStateDiff reproduces the full state', () => {
    const g = room();
    const base = g.markSnapshot();
    const baseJson = JSON.parse(g.serialize()) as Json;
    g.command({ type: 'move', x: 0, z: 1 }, 'p2');
    for (let i = 0; i < 12; i++) g.step();
    const diff = g.diffSince(base);
    expect(diff.full).toBe(false);
    expect(JSON.stringify(diff).length).toBeLessThan(g.serialize().length * 0.6);
    const rebuilt = applyStateDiff(baseJson, diff);
    expect(hashJson(rebuilt)).toBe(g.stateHash());
    const unknown = g.diffSince(-5);
    expect(unknown.full).toBe(true);
    expect(hashJson(applyStateDiff(baseJson, unknown))).toBe(g.stateHash());
  });

  it('fixed tick counter advances 1 per step', () => {
    const g = room();
    const t = g.state.tickNo;
    g.step();
    g.step();
    expect(g.state.tickNo).toBe(t + 2);
  });
});
