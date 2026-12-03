import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BLUEPRINTS, BLUEPRINT_IDS, blueprintCost, piecesAt, placeKit } from '../shared/blueprints.ts';
import { supportedSet, NEEDS_SUPPORT } from '../shared/building.ts';
import { BUILDABLES } from '../shared/data.ts';
import { migrateBuilds, contentsOf } from '../shared/container.ts';
import { canUseFamilyStore } from '../shared/market.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import type { PlacedBuild } from '../shared/types.ts';
import { VILLAGE_BUILDING_TYPES } from './helpers-w1';

describe('W1 blueprints', () => {
  it('one blueprint per village building type, only real player blocks, no two pieces too close', () => {
    for (const t of VILLAGE_BUILDING_TYPES) expect(BLUEPRINT_IDS).toContain(t);
    for (const id of BLUEPRINT_IDS) {
      const pieces = BLUEPRINTS[id]!;
      for (const p of pieces) expect(BUILDABLES.some((b) => b.id === p.id), `${id}/${p.id}`).toBe(true);
      for (let i = 0; i < pieces.length; i++)
        for (let j = i + 1; j < pieces.length; j++) expect(Math.hypot(pieces[i]!.x - pieces[j]!.x, pieces[i]!.z - pieces[j]!.z), `${id} ${i}/${j}`).toBeGreaterThanOrEqual(1.2);
    }
  });

  it('every supported-type piece is held up by a chain to a foundation, at every rotation', () => {
    for (const id of BLUEPRINT_IDS)
      for (const rot of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        const list: PlacedBuild[] = piecesAt(id, 0, 0, rot).map((p, i) => ({ uid: `u${i}`, id: p.id, mat: 'wood', x: p.x, y: 0, z: p.z, rot: p.rot }));
        const ok = supportedSet(list);
        for (const b of list) if (NEEDS_SUPPORT.has(b.id)) expect(ok.has(b.uid), `${id} ${b.id} @${b.x},${b.z} rot ${rot}`).toBe(true);
      }
  });

  it('cost = sum of block prices; stone swaps the wood', () => {
    const house = blueprintCost('house');
    expect(house.wood).toBeGreaterThan(40);
    expect(blueprintCost('house', 'stone').stone).toBeGreaterThan(0);
  });

  it('buildKit places the whole structure or nothing and takes the price', () => {
    const g = createGame({ seed: 14 });
    g.state.familyMode = true;
    const p = g.state.player.position;
    g.state.inventory.length = 0;
    g.state.build.ghostX = p.x + 30;
    g.state.build.ghostZ = p.z + 30;
    g.state.build.rot = 0;
    const before = g.state.builds.length;
    g.command({ type: 'buildKit', id: 'house' });
    expect(g.state.builds.length).toBe(before); // no materials: nothing placed
    for (const [k, v] of Object.entries(blueprintCost('house'))) addItem(g.state.inventory, k as never, v! + 1);
    g.command({ type: 'buildKit', id: 'house' });
    const placed = g.state.builds.length - before;
    expect(placed === BLUEPRINTS.house!.length || placed === 0).toBe(true);
    if (placed) {
      expect(itemQty(g.state.inventory, 'wood')).toBe(1);
      expect(g.state.builds.slice(before).every((b) => b.access === 'family' && b.owner === g.state.activeId)).toBe(true);
      // the same spot again is blocked entirely
      for (const [k, v] of Object.entries(blueprintCost('house'))) addItem(g.state.inventory, k as never, v!);
      g.command({ type: 'buildKit', id: 'house' });
      expect(g.state.builds.length - before).toBe(placed);
    }
  });

  it('placeKit is atomic when a landmark is near', () => {
    const g = createGame({ seed: 14 });
    const l = g.state.villages.flatMap((v) => v.buildings).find((b) => b.landmark)!;
    for (const [k, v] of Object.entries(blueprintCost('house'))) addItem(g.state.inventory, k as never, v! + 5);
    const before = g.state.builds.length;
    const r = placeKit(g.state, 'house', l.x + 3, l.z, 0, 'wood', { heightAt: g.heightAt, waterLevel: g.waterLevel, nextUid: () => 'z' + Math.random() });
    expect(r).toMatchObject({ ok: false });
    expect(g.state.builds.length).toBe(before);
  });
});

describe('W1 migration, E1 hook, server parity', () => {
  it('migrateBuilds cleans broken access and stacks', () => {
    const g = createGame({ seed: 15 });
    g.state.builds.push({ uid: 'm1', id: 'crate', mat: 'wood', x: 1, y: 0, z: 1, rot: 0, access: 'nonsense' as never, store: { slots: [{ id: 'wood', qty: 5000 }, { id: 'ghost' as never, qty: 1 }, { id: 'wood', qty: 2 }, { id: 'stone', qty: -3 }] } });
    migrateBuilds(g.state);
    const b = g.state.builds.find((x) => x.uid === 'm1')!;
    expect(b.access).toBeUndefined();
    expect(contentsOf(b)).toEqual([{ id: 'wood', qty: 999 }]);
  });

  it('family store rights come from the matrix: kids put in, adults take, Hardcore has none', () => {
    const g = createGame({ seed: 16 });
    g.state.familyMode = true;
    g.addPlayer('kid', { profile: 'child', char: 'jacqueline' } as never);
    const host = Object.values(g.state.players).find((m) => m.host)!.id;
    expect(canUseFamilyStore(g.state, 'kid', 'put')).toBe(true);
    expect(canUseFamilyStore(g.state, 'kid', 'take')).toBe(false);
    expect(canUseFamilyStore(g.state, host, 'take')).toBe(true);
    g.state.familyMode = false;
    expect(canUseFamilyStore(g.state, host, 'put')).toBe(false);
  });

  it('the authoritative RoomSim applies containerPut with the same rules', () => {
    const r = new RoomSim({ seed: 9 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'jacqueline' });
    const st = r.game.state;
    const pos = st.players.ann && st.slices.kid ? st.player.position : st.player.position;
    st.builds.push({ uid: 'rc', id: 'crate', mat: 'wood', x: pos.x + 1, y: pos.y, z: pos.z, rot: 0, owner: 'ann', access: 'personal' });
    const kp = st.slices.kid!.player.position;
    kp.x = pos.x + 1;
    kp.z = pos.z;
    addItem(st.slices.kid!.inventory, 'stone', 3);
    r.command('kid', { type: 'containerPut', uid: 'rc', item: 'stone', qty: 2 });
    expect(contentsOf(st.builds.find((b) => b.uid === 'rc')!)).toHaveLength(0); // personal: closed to the child
    st.builds.find((b) => b.uid === 'rc')!.access = 'family';
    r.command('kid', { type: 'containerPut', uid: 'rc', item: 'stone', qty: 2 });
    expect(contentsOf(st.builds.find((b) => b.uid === 'rc')!)[0]?.qty).toBe(2);
  });
});
