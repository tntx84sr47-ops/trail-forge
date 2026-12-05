// B1 K8 on the v2 world (COMBAT, claude5): the same 30-minute headless soak as tests/b1-ecology.test.ts, but on the
// live v2 map (WORLD regions, v2 spawn zones and terrain). Family room: the mob cap holds, the Murk shows up at night,
// animals stay, no position goes NaN, and nobody's health ever reaches zero.
import { describe, it, expect } from 'vitest';
import { MAX_MOBS } from '../shared/combat/mobs.ts';
import { RoomSim } from '../server/world/room-sim.ts';

type V = { hp: number };
type P = { position: { x: number; y: number; z: number } };

describe('B1 K8 on the v2 world', () => {
  it('30-minute Family soak, v2 room (3 players walking, ~6 day/night cycles)', async () => {
    const r = new RoomSim({ seed: 17, worldV: 2 });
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
});
