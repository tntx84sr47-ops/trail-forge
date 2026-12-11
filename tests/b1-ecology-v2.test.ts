// B1 K8 on the v2 world (COMBAT, claude5): the same 30-minute headless soak as tests/b1-ecology.test.ts, but on the
// live v2 map (WORLD regions, v2 spawn zones and terrain). Family room: the mob cap holds, the Murk shows up at night,
// animals stay, no position goes NaN, and nobody's health ever reaches zero.
import { LEGACY_SKY_CLOCK } from '../shared/world-climate.ts'; // whole days in a few hundred sim seconds: the legacy 4.8-minute sky clock
import { describe, it, expect } from 'vitest';
import { MAX_MOBS } from '../shared/combat/mobs.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { downs } from '../shared/combat/hardcore.ts';

type V = { hp: number };
type P = { position: { x: number; y: number; z: number } };

describe('B1 K8 on the v2 world', () => {
  it('30-minute Family soak, v2 room (3 players walking, ~6 day/night cycles)', async () => {
    const r = new RoomSim({ seed: 17, worldV: 2, skyClock: LEGACY_SKY_CLOCK });
    const ids = ['ann', 'kid', 'max'];
    ids.forEach((id, i) => r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' }));
    const st = r.game.state;
    expect(st.worldV).toBe(2);
    st.familyMode = true;
    const animals0 = st.animals.filter((a) => !a.dead).length;
    expect(animals0).toBeGreaterThan(200);
    const members = (): Array<{ p: P; v: V }> => {
      const out: Array<{ p: P; v: V }> = [{ p: st.player as P, v: st.vitals as V }];
      for (const s of Object.values(st.slices ?? {}) as Array<{ player?: P; vitals?: V }>) if (s?.player && s.vitals) out.push({ p: s.player, v: s.vitals });
      return out;
    };
    let maxMobs = 0, sum = 0, nightMinutes = 0, nightMinutesWithMobs = 0, minAnimals = Infinity, minHp = Infinity;
    for (let s = 0; s < 30 * 60; s++) {
      ids.forEach((id, i) => {
        const a = s * 0.05 + i * 2.1;
        r.command(id, { type: 'move', x: Math.sin(a), z: Math.cos(a) });
      });
      r.advance(1);
      r.takeEvents();
      const mobs = st.combat?.mobs ?? [];
      maxMobs = Math.max(maxMobs, mobs.length);
      sum += mobs.length;
      for (const m of mobs) expect(Number.isFinite(m.x) && Number.isFinite(m.z)).toBe(true);
      for (const { p, v } of members()) {
        minHp = Math.min(minHp, v.hp);
        expect(Number.isFinite(p.position.x) && Number.isFinite(p.position.y) && Number.isFinite(p.position.z)).toBe(true);
      }
      if (s % 60 === 59) {
        const night = st.timeOfDay < 0.22 || st.timeOfDay > 0.78;
        if (night) {
          nightMinutes++;
          if (mobs.length > 0) nightMinutesWithMobs++;
        }
        const live = st.animals.filter((a) => !a.dead);
        minAnimals = Math.min(minAnimals, live.length);
        for (const a of live) expect(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z)).toBe(true);
        await new Promise((res) => setImmediate(res));
      }
    }
    console.log(`B1 K8 v2 soak 30 min: max mobs ${maxMobs}, mean ${(sum / 1800).toFixed(1)}, night minutes with mobs ${nightMinutesWithMobs}/${nightMinutes}, animals ${animals0} → min ${minAnimals}, min hp ${minHp.toFixed(1)}`);
    expect(maxMobs).toBeLessThanOrEqual(MAX_MOBS);
    expect(nightMinutes).toBeGreaterThan(0);
    expect(nightMinutesWithMobs / nightMinutes).toBeGreaterThanOrEqual(0.5);
    expect(minAnimals).toBeGreaterThanOrEqual(Math.floor(animals0 * 0.5));
    expect(minHp).toBeGreaterThan(0);
  }, 600_000);

  it('30-minute Hardcore soak, v2 room: the night Murk finds members in the dark (K8b prowl); knock-outs keep every item; an offline member is never touched', async () => {
    const r = new RoomSim({ seed: 17, worldV: 2, hardcore: true, skyClock: LEGACY_SKY_CLOCK });
    const ids = ['ann', 'bob', 'max'];
    ids.forEach((id) => r.join(id, { profile: 'adult', char: 'hero' }));
    const st = r.game.state;
    expect(st.familyMode).toBe(false);
    type Slice = { player: P; vitals: V; inventory: unknown; equipment: unknown };
    const member = (id: string) => (id === st.activeId ? { player: st.player as P, vitals: st.vitals as V, inventory: st.inventory, equipment: st.equipment } : (st.slices![id] as unknown as Slice));
    // Every item id and count, plus worn gear (ITEMS tags a starting tool with grade / dur / uid lazily: not a change).
    const bag = (id: string) => JSON.stringify({ inv: (member(id).inventory as Array<{ id: string; qty: number }>).map((it) => `${it.id}×${it.qty}`), eq: member(id).equipment });
    const bags0 = Object.fromEntries(ids.map((id) => [id, bag(id)]));
    const kos: Record<string, number> = {};
    let maxMobs = 0, maxSnap = '';
    for (let s = 0; s < 30 * 60; s++) {
      if (s === 600) {
        r.leave('max'); // sleeps where it stands, in the dark
        maxSnap = JSON.stringify({ pos: member('max').player.position, hp: member('max').vitals.hp });
      }
      ids.forEach((id, i) => {
        if (id === 'max' && s >= 600) return;
        // walk out for a minute, then stand still in the dark
        const a = i * 2.1;
        r.command(id, s < 60 ? { type: 'move', x: Math.sin(a), z: Math.cos(a) } : { type: 'move', x: 0, z: 0 });
      });
      r.advance(1);
      const out = r.takeEvents();
      for (const [pid, list] of Object.entries(out.byPlayer)) for (const e of list) if (e.type === 'toast' && (e as { key: string }).key === 'toast.knocked_out') kos[pid] = (kos[pid] ?? 0) + 1;
      maxMobs = Math.max(maxMobs, st.combat?.mobs?.length ?? 0);
      for (const id of ids) {
        const m = member(id);
        expect(Number.isFinite(m.player.position.x) && Number.isFinite(m.player.position.z)).toBe(true);
        expect(m.vitals.hp).toBeGreaterThan(0);
      }
      if (s > 600) expect(JSON.stringify({ pos: member('max').player.position, hp: member('max').vitals.hp })).toBe(maxSnap);
      if (s % 60 === 59) await new Promise((res) => setImmediate(res));
    }
    console.log(`B1 K8b v2 Hardcore soak 30 min: max mobs ${maxMobs}, knock-outs ${JSON.stringify(kos)}, downs ${JSON.stringify(downs(st))}`);
    expect(maxMobs).toBeLessThanOrEqual(MAX_MOBS);
    expect((kos.ann ?? 0) + (kos.bob ?? 0)).toBeGreaterThan(0); // before K8b: 0 (nobody was ever found)
    expect(kos.max ?? 0).toBe(0);
    // Respawned at the camp, members are not hunted again (fire light): at most one knock-out per member here.
    for (const id of ids) expect(kos[id] ?? 0).toBeLessThanOrEqual(1);
    for (const id of ids) expect(bag(id)).toBe(bags0[id]);
  }, 600_000);
});
