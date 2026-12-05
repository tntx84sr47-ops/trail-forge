// B1 K8b (COMBAT, claude5): Hardcore night prowl (shared/combat/prowl.ts). The night Murk closes in on members who stand
// in the dark; Family / Classic, daytime, zone mobs, members in fire light and offline members are left alone.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, tickMobs, type CombatEnv, type MobState } from '../shared/combat/mobs.ts';
import { PROWL_NEAR } from '../shared/combat/prowl.ts';

const env = (g: Game): CombatEnv => ({ events: [] as GameEvent[], heightAt: g.heightAt });

function game(hardcore: boolean): Game {
  const g = createGame({ seed: 7 });
  g.command({ type: 'setFamily', on: true });
  if (hardcore) {
    g.command({ type: 'unlockPin', pin: '2468' } as never);
    g.command({ type: 'setProfile', profile: 'adult' });
    g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' } as never);
    g.command({ type: 'setFamily', on: false });
  }
  const st = g.state;
  st.timeOfDay = 0.9; // night
  // stand in the dark, far from the camp light
  st.player.position.x = st.camp.x + 150;
  st.player.position.z = st.camp.z + 150;
  st.player.position.y = g.heightAt(st.player.position.x, st.player.position.z);
  ensureCombat(st).spawnT = -1e9; // no extra night spawns: the test watches one wisp
  return g;
}
function wisp(g: Game, dist = 30): MobState {
  const p = g.state.player.position;
  const m = spawnMob(g.state, 'mist_wisp', p.x + dist, p.z, env(g))!;
  expect(m).toBeTruthy();
  return m;
}
const gap = (g: Game, m: MobState) => Math.hypot(m.x - g.state.player.position.x, m.z - g.state.player.position.z);
function run(g: Game, sec: number, e = env(g)): CombatEnv {
  for (let t = 0; t < sec; t += 0.05) tickMobs(g.state, 0.05, e);
  return e;
}

describe('B1 K8b: Hardcore night prowl', () => {
  it('Hardcore night: a wisp 30 m away in the dark closes in and notices a member who stands still', () => {
    const g = game(true);
    const m = wisp(g);
    const before = gap(g, m);
    let noticed = false;
    const e = env(g);
    for (let t = 0; t < 40 && !noticed; t += 0.05) {
      tickMobs(g.state, 0.05, e);
      if (m.target === g.state.activeId) noticed = true;
    }
    expect(noticed).toBe(true);
    expect(gap(g, m)).toBeLessThan(before - 10);
  });

  it('Family and Classic keep the calm wander: the same wisp stays near its home and never notices', () => {
    for (const g of [game(false), (() => { const c = game(false); c.state.familyMode = false; return c; })()]) {
      const m = wisp(g);
      run(g, 40);
      expect(m.target).toBeNull();
      expect(gap(g, m)).toBeGreaterThan(20);
    }
  });

  it('daytime: no prowl', () => {
    const g = game(true);
    g.state.timeOfDay = 0.5;
    const m = wisp(g);
    m.bar = 1e9; // keep it from melting in the sun for the length of the check
    const before = gap(g, m);
    run(g, 2);
    expect(gap(g, m)).toBeGreaterThan(before - 1.5);
  });

  it('a member inside fire light is not hunted (campfire beside them)', () => {
    const g = game(true);
    const p = g.state.player.position;
    (g.state.builds ??= []).push({ id: 'campfire', x: p.x + 2, z: p.z } as never);
    const m = wisp(g, 32);
    run(g, 40);
    expect(m.target).toBeNull();
    expect(gap(g, m)).toBeGreaterThan(20);
  });

  it('zone mobs (spawner) do not prowl; only the night spawn kinds do', () => {
    const g = game(true);
    const m = wisp(g);
    m.zone = 'forest';
    run(g, 40);
    expect(m.target).toBeNull();
    expect(gap(g, m)).toBeGreaterThan(20);
  });

  it('an offline member is not hunted', () => {
    const g = game(true);
    g.state.players[g.state.activeId]!.online = false;
    const m = wisp(g);
    run(g, 40);
    expect(m.target).toBeNull();
    expect(gap(g, m)).toBeGreaterThan(20);
  });

  it('deterministic: the same world gives the same path', () => {
    const path = () => {
      const g = game(true);
      const m = wisp(g);
      const out: string[] = [];
      for (let k = 0; k < 200; k++) {
        tickMobs(g.state, 0.05, env(g));
        if (k % 20 === 0) out.push(`${m.x.toFixed(4)},${m.z.toFixed(4)},${m.mode}`);
      }
      return out.join('|');
    };
    expect(path()).toBe(path());
    expect(PROWL_NEAR).toBeGreaterThan(0);
  });
});
