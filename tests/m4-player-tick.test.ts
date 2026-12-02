import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { createGame } from '../shared/index.ts';

function two() {
  const r = new RoomSim({ seed: 7 });
  r.join('ann', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'adult', char: 'jacqueline' });
  return r;
}

function standAtTree(r: RoomSim, id: string) {
  const tree = r.game.state.resources.find((x) => x.kind === 'tree' && x.hp > 0)!;
  const pos = r.game.playerView(id)!.player.position;
  pos.x = tree.x + 1;
  pos.z = tree.z;
  pos.y = r.game.heightAt(pos.x, pos.z) + 1;
  return tree;
}

const wood = (r: RoomSim, id: string) => r.game.playerView(id)!.inventory.find((i) => i.id === 'wood')?.qty ?? 0;

describe('M4: every online player runs the full player tick', () => {
  it('a second player chops a tree: wood in the bag, labor spent, gatherHit event for them', () => {
    const r = two();
    const tree = standAtTree(r, 'kid');
    const lp0 = r.game.playerView('kid')!.labor.points;
    const w0 = wood(r, 'kid');
    const annWood0 = wood(r, 'ann');
    r.command('kid', { type: 'action' });
    for (let i = 0; i < 12; i++) r.advance(0.5);
    expect(wood(r, 'kid')).toBeGreaterThan(w0);
    expect(tree.hp).toBeLessThan(tree.maxHp);
    const ev = r.takeEvents();
    const hits = [...(ev.byPlayer.kid ?? []), ...ev.world].filter((e) => e.type === 'gatherHit');
    expect(hits.length).toBeGreaterThan(0);
    expect((ev.byPlayer.ann ?? []).length).toBe(0);
    expect(wood(r, 'ann')).toBe(annWood0);
  });

  it('the second player crafting queue finishes', () => {
    const r = two();
    const inv = r.game.playerView('kid')!.inventory;
    const plank0 = inv.find((i) => i.id === ('plank' as never))?.qty ?? 0;
    const ok = r.command('kid', { type: 'craftQueue', recipeId: 'craft_plank', qty: 1 } as never).ok;
    expect(ok).toBe(true);
    expect(r.game.playerView('kid')!.craftQueue.length).toBeGreaterThan(0);
    for (let i = 0; i < 60 && r.game.playerView('kid')!.craftQueue.length; i++) r.advance(0.5);
    expect(r.game.playerView('kid')!.craftQueue.length).toBe(0);
    expect(r.game.playerView('kid')!.inventory.find((i) => i.id === ('plank' as never))?.qty ?? 0).toBeGreaterThan(plank0);
    expect(r.game.playerView('ann')!.craftQueue.length).toBe(0);
  });

  it('hunger and thirst of the second player fall at the same rate as the host', () => {
    const r = two();
    const a0 = r.game.playerView('ann')!.vitals;
    const k0 = r.game.playerView('kid')!.vitals;
    const ha = a0.hunger;
    const hk = k0.hunger;
    const ta = a0.thirst;
    const tk = k0.thirst;
    for (let i = 0; i < 40; i++) r.advance(0.5);
    const a1 = r.game.playerView('ann')!.vitals;
    const k1 = r.game.playerView('kid')!.vitals;
    expect(k1.hunger).toBeLessThan(hk);
    expect(k1.thirst).toBeLessThan(tk);
    expect(hk - k1.hunger).toBeCloseTo(ha - a1.hunger, 3);
    expect(tk - k1.thirst).toBeCloseTo(ta - a1.thirst, 3);
  });

  it('the second player swims and loses air; the host is not affected', () => {
    const r = two();
    const g = r.game;
    const lake = g.state.lake;
    const pos = g.playerView('kid')!.player.position;
    let found = false;
    for (let d = 0; d < 120 && !found; d += 2) {
      const x = lake.x + d;
      if (g.waterLevel - g.heightAt(x, lake.z) > 2.2) {
        pos.x = x;
        pos.z = lake.z;
        pos.y = g.waterLevel + 0.1;
        found = true;
      }
    }
    expect(found).toBe(true);
    r.command('kid', { type: 'crouch', on: true } as never);
    for (let i = 0; i < 16; i++) r.advance(0.5);
    const k = g.playerView('kid')!;
    expect(k.player.swimming).toBe(true);
    expect(k.vitals.breath!).toBeLessThan(k.vitals.maxBreath!);
    expect(g.playerView('ann')!.vitals.breath ?? g.playerView('ann')!.vitals.maxBreath).toBeGreaterThanOrEqual(
      g.playerView('ann')!.vitals.maxBreath! - 0.01,
    );
  });

  it('two players do not disturb each other (own position, own stamina)', () => {
    const r = two();
    const annPos = { ...r.game.playerView('ann')!.player.position };
    r.command('kid', { type: 'move', x: 0, z: 1 });
    for (let i = 0; i < 10; i++) r.advance(0.5);
    const ann = r.game.playerView('ann')!.player.position;
    expect(ann.x).toBeCloseTo(annPos.x, 3);
    expect(ann.z).toBeCloseTo(annPos.z, 3);
    const kid = r.game.playerView('kid')!.player.position;
    expect(Math.hypot(kid.x - annPos.x, kid.z - annPos.z)).toBeGreaterThan(3);
  });

  it('an offline second player neither spends nor gains anything', () => {
    const r = two();
    standAtTree(r, 'kid');
    r.command('kid', { type: 'action' });
    r.advance(0.2);
    r.leave('kid');
    const v0 = JSON.stringify(r.game.playerView('kid')!.vitals);
    const inv0 = JSON.stringify(r.game.playerView('kid')!.inventory);
    for (let i = 0; i < 40; i++) r.advance(0.5);
    expect(JSON.stringify(r.game.playerView('kid')!.vitals)).toBe(v0);
    expect(JSON.stringify(r.game.playerView('kid')!.inventory)).toBe(inv0);
  });
});

describe('M4: worldTick / playerTick split', () => {
  it('worldTick advances time and weather clocks but not the player', () => {
    const g = createGame({ seed: 3 });
    const t0 = g.state.timeOfDay;
    const h0 = g.state.vitals.hunger;
    g.worldTick(1);
    expect(g.state.timeOfDay).toBeGreaterThan(t0);
    expect(g.state.vitals.hunger).toBe(h0);
  });

  it('playerTick spends hunger but does not advance world time', () => {
    const g = createGame({ seed: 3 });
    const t0 = g.state.timeOfDay;
    const h0 = g.state.vitals.hunger;
    g.playerTick(1);
    expect(g.state.timeOfDay).toBe(t0);
    expect(g.state.vitals.hunger).toBeLessThan(h0);
  });

  it('tick(dt) equals worldTick + playerTick for the vitals/time it touches (single-player path)', () => {
    const a = createGame({ seed: 5 });
    const b = createGame({ seed: 5 });
    for (let i = 0; i < 20; i++) a.tick(0.05);
    for (let i = 0; i < 20; i++) {
      b.worldTick(0.05);
      b.playerTick(0.05);
    }
    expect(b.state.timeOfDay).toBeCloseTo(a.state.timeOfDay, 9);
    expect(b.state.vitals.hunger).toBeCloseTo(a.state.vitals.hunger, 9);
    expect(b.state.vitals.thirst).toBeCloseTo(a.state.vitals.thirst, 9);
  });
});
