// B1 stage 2b / C0 — Thorn Queen glow-mushrooms (ChatGPT candidate 5116b2f, rewritten as boss-thorn-queen.ts + registry line).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { MECHANICS, spawnBoss, tickBosses, hurtBoss, type BossState } from '../shared/combat/bosses.ts';
import { THORN_CHARGE_SECONDS, thornStations, thornLitCount, thornSporeMultiplier, thornVulnerability } from '../shared/combat/boss-thorn-queen.ts';
import { signalsOf } from '../shared/quests.ts';

const env = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });

function setup(seed: number, family: boolean) {
  const g = createGame({ seed });
  g.state.familyMode = family;
  g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
  const e = env(g);
  const p = g.state.player.position;
  const b = spawnBoss(g.state, 'boss_thorn_queen', p.x + 12, p.z, e)!;
  return { g, e, b };
}
/** Park the host on a spot inside the arena but away from the mushrooms and the queen's reach. */
const park = (g: Game, b: BossState) => Object.assign(g.state.player.position, { x: b.home.x + 25, z: b.home.z + 2 });

describe('B1 C0: Thorn Queen glow-mushrooms', () => {
  it('is registered in one line and has a summary', () => {
    expect(MECHANICS.boss_thorn_queen).toBeDefined();
    expect(MECHANICS.boss_thorn_queen!.summary).toMatch(/mushroom/i);
  });

  it('a mushroom lights after exactly 1.5 s; two players do not light it faster; walking off resets an unfinished one', () => {
    const { g, e, b } = setup(42, true);
    expect(g.addPlayer('p2', { profile: 'adult', char: 'jacqueline' })).toBe(true);
    const s0 = thornStations(b.home)[0]!;
    Object.assign(g.state.player.position, { x: s0.x, z: s0.z });
    Object.assign(g.state.slices.p2!.player.position, { x: s0.x, z: s0.z });
    b.mode = 'phase'; // keep the attack machine quiet; the mechanic still runs
    b.t = -1e9;
    for (let i = 0; i < 29; i++) tickBosses(g.state, 0.05, e);
    expect(thornLitCount(b)).toBe(0);
    park(g, b);
    g.state.slices.p2!.player.position.x += 40;
    tickBosses(g.state, 0.05, e);
    expect((b.m!.mush as number[])[0]).toBe(0);
    Object.assign(g.state.player.position, { x: s0.x, z: s0.z });
    for (let i = 0; i < 30; i++) tickBosses(g.state, 0.05, e);
    expect(thornLitCount(b)).toBe(1);
    park(g, b);
    tickBosses(g.state, 0.05, e);
    expect(thornLitCount(b)).toBe(1); // latched
    expect(thornSporeMultiplier(b)).toBeCloseTo(0.82);
    expect(e.events.filter((x) => x.type === 'boss' && x.name === 'station')).toHaveLength(1);
  });

  it('offline and resting members cannot light a mushroom; an online awake one can', () => {
    const { g, e, b } = setup(43, true);
    park(g, b);
    g.addPlayer('p2', { profile: 'adult', char: 'jacqueline' });
    const s1 = thornStations(b.home)[1]!;
    Object.assign(g.state.slices.p2!.player.position, { x: s1.x, z: s1.z });
    b.mode = 'phase';
    b.t = -1e9;
    g.setOnline('p2', false);
    for (let i = 0; i < 40; i++) tickBosses(g.state, 0.05, e);
    expect(thornLitCount(b)).toBe(0);
    g.setOnline('p2', true);
    g.state.combat!.rest.p2 = 10;
    for (let i = 0; i < 40; i++) tickBosses(g.state, 0.05, e);
    expect(thornLitCount(b)).toBe(0);
    delete g.state.combat!.rest.p2;
    for (let i = 0; i < 40; i++) tickBosses(g.state, 0.05, e);
    expect(thornLitCount(b)).toBe(1);
  });

  it('spore cloud tires less per lit mushroom and never touches health in Family', () => {
    const { g, e, b } = setup(44, true);
    b.m = { mush: [THORN_CHARGE_SECONDS, 0, 0, 0] };
    const p = g.state.player.position;
    Object.assign(p, { x: b.home.x + 3, z: b.home.z });
    b.phase = 3;
    b.mode = 'telegraph';
    b.cur = 'spore_cloud';
    b.t = 5;
    b.aim = { x: p.x, z: p.z, yaw: 0 };
    const hp = g.state.vitals.hp;
    const st = g.state.vitals.stamina;
    tickBosses(g.state, 0.05, e);
    expect(g.state.vitals.hp).toBe(hp);
    expect(g.state.vitals.stamina).toBeCloseTo(Math.max(0, st - 28 * 0.82));
  });

  it('all four lit = weak spots ×1.5; the finishing event comes exactly once and becomes boss:<id>', () => {
    for (const family of [true, false]) {
      const { g, e, b } = setup(45, family);
      b.m = { mush: [1.5, 1.5, 1.5, 1.5] };
      expect(thornVulnerability(b)).toBe(1.5);
      const start = b.bar;
      hurtBoss(g.state, b, 10, e, 'sling');
      expect(b.bar).toBe(start - 15);
      let guard = 0;
      while (b.mode !== 'calmed' && b.mode !== 'defeated' && guard++ < 50) {
        if (b.mode === 'phase') tickBosses(g.state, 2.1, e);
        hurtBoss(g.state, b, b.bar, e, 'sling');
      }
      hurtBoss(g.state, b, 99, e, 'sling');
      expect(b.mode).toBe(family ? 'calmed' : 'defeated');
      const fin = e.events.filter((x) => x.type === 'boss' && (x.name === 'calmed' || x.name === 'defeated'));
      expect(fin).toHaveLength(1);
      expect(signalsOf(fin[0]!)).toEqual(['boss:boss_thorn_queen']);
      if (family) expect(g.state.vitals.hp).toBe(g.state.vitals.maxHp);
    }
  });

  it('mushroom progress survives a save round trip and the client gets stations from state alone', () => {
    const { g, b } = setup(46, true);
    b.m = { mush: [1.5, 0.7, 0, 1.5] };
    const g2 = createGame({ seed: 46 });
    g2.deserialize(g.serialize());
    const b2 = g2.state.combat!.bosses![0]!;
    expect(thornLitCount(b2)).toBe(2);
    const st = MECHANICS.boss_thorn_queen!.stations!(b2);
    expect(st.map((s) => s.on)).toEqual([true, false, false, true]);
    expect(st[1]!.q).toBeCloseTo(0.7 / 1.5);
  });
});
