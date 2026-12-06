/**
 * ITEMS I-C2 — audit "NPC = player" for storage (owner rule: NPC villages, storages and chests follow the same building
 * rules and materials as players; quest locations take damage with very high durability).
 *
 * Found: a village warehouse / market is a native `crate` in state.builds, so the crate sheet opened on it and moveIn took
 * the items — and villages/sim.ts syncNativeBuilds rebuilt the piece next tick without its store: the items were gone
 * (broken gear "deleted" too). Fixed in shared/npc-storage.ts + container.ts: contents live on the village building.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { CONTAINER_SLOTS, contentsOf, isContainer, moveIn, moveInUid, moveOut, moveOutUid } from '../shared/container.ts';
import { ITEMS } from '../shared/data.ts';
import { itemQty } from '../shared/inventory.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { can, LANDMARK_HP_MUL } from '../shared/rights.ts';
import { MAT_HP } from '../shared/building.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import type { GameState, PlacedBuild } from '../shared/types.ts';

function world(seed = 3) {
  const g = createGame({ seed });
  for (let i = 0; i < 3; i++) g.tick(0.1);
  return g;
}
const villageCrate = (s: GameState) => s.builds.find((b) => b.native && isContainer(b))!;
const crateNow = (s: GameState, uid: string) => s.builds.find((b) => b.uid === uid)!;
function standAt(s: GameState, b: PlacedBuild) {
  s.player.position.x = b.x + 1;
  s.player.position.z = b.z;
}
function playerCrate(s: GameState): PlacedBuild {
  const p = s.player.position;
  const b = { uid: 'ic2_crate', id: 'crate', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild;
  s.builds.push(b);
  return b;
}

describe('I-C2 NPC storage = player storage', () => {
  it('a village warehouse is a container (warehouse/market → crate) in a player material', () => {
    const s = world().state;
    const natives = s.builds.filter((b) => b.native && isContainer(b));
    expect(natives.length).toBeGreaterThan(0);
    for (const b of natives) {
      expect(['warehouse', 'market']).toContain(b.villageBuildingType);
      expect(b.mat in MAT_HP, b.uid).toBe(true);
    }
  });

  it('items put in a village crate survive the village sim and come back out (was: gone next tick)', () => {
    const g = world();
    const s = g.state;
    const b = villageCrate(s);
    standAt(s, b);
    const w0 = itemQty(s.inventory, 'wood');
    expect(moveIn(s, b.uid, 'wood', 5)).toEqual({ ok: true });
    for (let i = 0; i < 60; i++) {
      standAt(s, crateNow(s, b.uid));
      g.tick(0.1);
    }
    expect(contentsOf(crateNow(s, b.uid))).toEqual([{ id: 'wood', qty: 5 }]);
    standAt(s, crateNow(s, b.uid));
    expect(moveOut(s, b.uid, 'wood', 5)).toEqual({ ok: true });
    expect(itemQty(s.inventory, 'wood')).toBe(w0);
  });

  it('broken gear left in a village crate keeps its uid, grade and durability across ticks and a save round trip', () => {
    const g = world();
    const s = g.state;
    const b = villageCrate(s);
    standAt(s, b);
    s.inventory.push({ id: 'axe', qty: 1, uid: 'ic2_axe', g: 3, dur: 0 } as never);
    expect(moveInUid(s, b.uid, 'ic2_axe')).toEqual({ ok: true });
    g.tick(0.1);
    const g2 = createGame({ seed: 3 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    for (let i = 0; i < 5; i++) g2.tick(0.1);
    const s2 = g2.state;
    const row = contentsOf(crateNow(s2, b.uid)).find((r) => r.uid === 'ic2_axe');
    expect(row).toMatchObject({ id: 'axe', g: 3, dur: 0 });
    standAt(s2, crateNow(s2, b.uid));
    expect(moveOutUid(s2, b.uid, 'ic2_axe')).toEqual({ ok: true });
    expect(s2.inventory.find((r) => r.uid === 'ic2_axe')).toMatchObject({ g: 3, dur: 0 });
  });

  it('same rules as a player crate: slot cap, reach, rights, txId, and nothing minted or lost', () => {
    const g = world();
    const s = g.state;
    const ids = Object.keys(ITEMS).filter((id) => !(ITEMS as Record<string, { stack?: number }>)[id]!.stack || (ITEMS as Record<string, { stack?: number }>)[id]!.stack! > 1).slice(0, CONTAINER_SLOTS + 1);
    for (const id of ids) s.inventory.push({ id, qty: 5 } as never); // 1 per crate + the txId pair, whatever the starter bag holds
    const nat = villageCrate(s);
    const own = playerCrate(s);
    const before = ledger(s);
    const runs: Record<string, string[]> = {};
    for (const b of [nat, own]) {
      standAt(s, crateNow(s, b.uid));
      const out: string[] = [];
      for (const id of ids) {
        const r = moveIn(s, b.uid, id, 1);
        out.push(r.ok ? 'ok' : r.reason);
      }
      out.push(JSON.stringify(moveIn(s, b.uid, ids[0]!, 1, `tx_${b.uid}`)), JSON.stringify(moveIn(s, b.uid, ids[0]!, 1, `tx_${b.uid}`)));
      out.push(String(can(s, s.activeId, 'store_take', crateNow(s, b.uid))));
      s.player.position.x += 50;
      const far = moveOut(s, b.uid, ids[0]!, 1);
      out.push(far.ok ? 'ok' : far.reason);
      runs[b.native ? 'npc' : 'player'] = out;
    }
    expect(runs.npc).toEqual(runs.player);
    expect(runs.npc!.filter((x) => x === 'ok').length).toBe(CONTAINER_SLOTS);
    expect(runs.npc).toContain('full');
    expect(runs.npc).toContain('far');
    expect(runs.npc).toContain(JSON.stringify({ ok: false, reason: 'dup' }));
    expect(ledgerDiff(before, ledger(s))).toEqual([]); // moves only: the village sim itself spends stock while ticking
  });

  it('village landmarks (hall / hearth / shrine) carry very high durability (×100)', () => {
    const s = world().state;
    const lm = s.villages.flatMap((v) => v.buildings).filter((b) => b.landmark);
    expect(lm.length).toBeGreaterThan(0);
    for (const b of lm) expect(b.maxHp).toBeGreaterThanOrEqual(100 * LANDMARK_HP_MUL);
  });
});
