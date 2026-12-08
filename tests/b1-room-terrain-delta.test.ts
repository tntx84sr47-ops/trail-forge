/* T-36 WE10c, COMBAT part ("the frame field on the online client"): earthworks reach the phones through the room's normal
   frames — no separate field is needed. `state.terrainDelta` tiles are base64 strings, so the wire's number rounding never
   touches them; a phone that applies every frame holds the exact delta the server committed, and a late joiner gets it
   in its snapshot. The client-side `terrain.applyDelta` call stays with WORLD / Grok (docs/requests.md WE10b D). */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
import { DELTA_POSTS, decodeTile, emptyDelta, encodeTile, type TerrainDelta } from '../shared/world/terrain-delta.ts';
import type { Json } from '../shared/index.ts';
import { addItem } from '../shared/inventory.ts';
import { EW, earthCircles, earthworkQuote, edgeSurvey } from '../shared/earthworks-bill.ts';
import { earthCtxForGame } from '../shared/world/earthworks-hook.ts';
import { footprintProtection, type Footprint } from '../shared/world/terrain-delta.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { setEarthworksFeature } from '../shared/world/earthworks-hook.ts';

setEarthworksFeature(true); // W15: earthworks are OFF until Viktor approves EARTHWORKS-RULES.md; these tests drive the engine

const td = (j: Json): TerrainDelta | undefined => (j as unknown as { terrainDelta?: TerrainDelta }).terrainDelta;

function terrace(rev: number, cm: number, keys: string[]): TerrainDelta {
  const d = emptyDelta();
  d.rev = rev;
  for (const k of keys) {
    const g = new Int16Array(DELTA_POSTS * DELTA_POSTS);
    for (let i = 0; i < g.length; i++) g[i] = cm + (i % 7) * 3 - 9; // uneven centimetres, survives no rounding by accident
    d.tiles[k] = encodeTile(g);
  }
  return d;
}

describe('earthworks over the room wire', () => {
  it('a committed delta (and a later one) arrives byte-exact on a phone that applies every frame; a late joiner gets it too', () => {
    const r = new RoomSim({ seed: 11, worldV: 2 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    let rep = r.addViewer('ann').state as Json;
    const step = () => {
      r.advance(0.25);
      r.takeEvents();
      const w = r.frame('ann');
      if (w) rep = applyWire(rep, w);
    };
    for (let k = 0; k < 4; k++) step();
    expect(td(rep) ?? null).toBeNull(); // no earthworks: nothing on the wire

    const d1 = terrace(1, 137, ['3,4', '3,5']);
    r.game.state.terrainDelta = d1; // what the WE10c commit will write (ITEMS bill + WORLD bake)
    for (let k = 0; k < 4; k++) step();
    expect(td(rep)!).toEqual(d1);
    expect(Array.from(decodeTile(td(rep)!.tiles['3,4'])!)).toEqual(Array.from(decodeTile(d1.tiles['3,4'])!));

    const d2 = terrace(2, -55, ['3,4', '3,5', '9,9']);
    r.game.state.terrainDelta = d2;
    for (let k = 0; k < 4; k++) step();
    expect(td(rep)!).toEqual(d2);

    r.join('kid', { profile: 'child', char: 'jacqueline' });
    const late = r.addViewer('kid').state as { terrainDelta?: TerrainDelta };
    expect(late.terrainDelta).toEqual(d2);
  });

  it('the room snapshot keeps the earthworks across a restart (save → new room)', () => {
    const r = new RoomSim({ seed: 11, worldV: 2 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    const d = terrace(3, 210, ['20,20']); // W16: '1,1' lies on a road; the on-load clean-up now (rightly) restores it
    r.game.state.terrainDelta = d;
    r.advance(0.25);
    const back = new RoomSim({ seed: 11, save: r.save() });
    expect(back.loadFailed).toBe(false);
    expect(back.game.state.terrainDelta).toEqual(d);
  });

  it('WORLD ask (inbox 2026-12-05): a real `earthwork` command from a guest member is accepted by the room; the server ground and every phone follow', () => {
    const SEED = 42;
    const r = new RoomSim({ seed: SEED, worldV: 2 });
    r.join('host', { profile: 'adult', char: 'hero' });
    r.join('ann', { profile: 'adult', char: 'hero' });
    const reps: Record<string, Json> = { host: r.addViewer('host').state as Json, ann: r.addViewer('ann').state as Json };
    const step = () => {
      r.advance(0.25);
      r.takeEvents();
      for (const id of Object.keys(reps)) {
        const w = r.frame(id);
        if (w) reps[id] = applyWire(reps[id]!, w);
      }
    };
    step();
    // ann's own bag pays the bill (slice inventory)
    const st = r.game.state;
    const annInv = st.activeId === 'ann' ? st.inventory : st.slices.ann!.inventory;
    const annLabor = st.activeId === 'ann' ? st.labor : st.slices.ann!.labor;
    addItem(annInv, 'stone' as never, 500);
    addItem(annInv, 'plank' as never, 300);
    if (!annInv.some((x) => x.id === 'pick')) annInv.push({ id: 'pick' as never, qty: 1 });
    annLabor.points = 200;
    const base = createHeightContext(SEED, 'moontrail', 2);
    const ctx = earthCtxForGame(r.game)!;
    let p: Footprint | null = null;
    for (let z = -600; z <= 600 && !p; z += 37)
      for (let x = -600; x <= 600 && !p; x += 41) {
        const c: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: Math.round((base.heightAt(x, z) + 0.5) * 100) / 100, grade: 0, crossfall: 0 };
        if (footprintProtection(c, ctx.protect, EW.blend, earthCircles(st))) continue;
        if (edgeSurvey(base.heightAt, { ...c, startY: base.heightAt(x, z) }).maxStep < 0.4) p = c;
      }
    expect(p).toBeTruthy();
    // the quote hash covers the ground and the footprint (the bill itself is checked against ann's bag when her command runs)
    const bagOf = (id: string) => (st.activeId === id ? st.inventory : st.slices[id]!.inventory);
    const stoneOf = (id: string) => bagOf(id).filter((x) => x.id === 'stone').reduce((n, x) => n + x.qty, 0);
    const annStone0 = stoneOf('ann');
    const hostStone0 = stoneOf('host');
    const h0 = r.game.heightAt(p!.x, p!.z);
    const hash = earthworkQuote(st, earthCtxForGame(r.game)!, p!).hash!;
    r.command('ann', { type: 'earthwork', p: p!, hash, txId: 'room-ew-1' } as never);
    for (let k = 0; k < 4; k++) step();
    expect(st.terrainDelta?.rev).toBe(1);
    expect(Math.abs(r.game.heightAt(p!.x, p!.z) - p!.startY)).toBeLessThan(0.05);
    expect(r.game.heightAt(p!.x, p!.z)).not.toBe(h0);
    for (const id of Object.keys(reps)) expect(td(reps[id]!)).toEqual(st.terrainDelta);
    expect(stoneOf('host')).toBe(hostStone0); // the guest's own bag paid
    expect(stoneOf('ann')).toBeLessThanOrEqual(annStone0);
  });
});

describe('S-98642e5: only the world\'s grown-ups may send earthwork in a room', () => {
  it('a child, a toddler or a guest is refused before the bill runs (calm toast, ground unchanged); a grown-up member is not', () => {
    const r = new RoomSim({ seed: 11, worldV: 2 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'jacqueline' });
    r.join('tot', { profile: 'child', char: 'hero', kind: 'toddler' });
    r.join('gus', { profile: 'adult', char: 'hero', kind: 'guest' });
    r.advance(0.25);
    r.takeEvents();
    const p: Footprint = { x: 0, z: 0, yaw: 0, length: 10, width: 6, startY: 10, grade: 0, crossfall: 0 };
    const cmd = { type: 'earthwork', p, hash: 'x', txId: 'deny-1' } as never;
    for (const id of ['kid', 'tot', 'gus', 'stranger']) {
      expect(r.command(id, cmd), id).toEqual({ ok: false, reason: 'denied' });
    }
    const ev = r.takeEvents();
    for (const id of ['kid', 'tot', 'gus']) expect(ev.byPlayer[id]?.some((e) => (e as { key?: string }).key === 'toast.earth_family_only'), id).toBe(true);
    expect(r.game.state.terrainDelta?.rev ?? 0).toBe(0);
    // S-fa99062: restoring the ground is reshaping it too — the same members are refused
    for (const id of ['kid', 'tot', 'gus', 'stranger']) expect(r.command(id, { type: 'earthRestore', x: 0, z: 0 } as never), id).toEqual({ ok: false, reason: 'denied' });
    expect(r.command('ann', { type: 'earthRestore', x: 0, z: 0 } as never)).not.toEqual({ ok: false, reason: 'denied' });
    // ann is the world's grown-up: her command reaches the game (refused there only by the bill / quote, never 'denied')
    expect(r.command('ann', cmd)).not.toEqual({ ok: false, reason: 'denied' });
    // a guest who later rejoins as a family grown-up is allowed again (the flag follows the latest hello)
    r.join('gus', { profile: 'adult', char: 'hero' });
    expect(r.command('gus', cmd)).not.toEqual({ ok: false, reason: 'denied' });
  });
});
