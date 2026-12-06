// CQ2-e: Captain Soot (a grounded person on the walls) no longer plays like Soot in the Murk (CQ2B-GROUNDED §4).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { BOSS_DEFS, hurtBoss, spawnBoss, tickBosses } from '../shared/combat/bosses.ts';
import { tickMobs } from '../shared/combat/mobs.ts';
import { SOOT_NETS } from '../shared/combat/boss-captain-soot.ts';

type E = { events: GameEvent[]; heightAt: (x: number, z: number) => number };
function setup(id: string, family: boolean) {
  const g = createGame({ seed: 7 });
  g.state.familyMode = family;
  g.state.parental.hardcoreUnlocked = !family;
  g.state.timeOfDay = 0.5;
  const e: E = { events: [], heightAt: g.heightAt };
  const p = g.state.player.position;
  const b = spawnBoss(g.state, id, p.x + 8, p.z, e, 0)!;
  return { g, e, b };
}
const run = (g: Game, e: E, sec: number) => {
  for (let i = 0; i < sec * 20; i++) {
    tickMobs(g.state, 0.05, e);
    tickBosses(g.state, 0.05, e);
  }
};
const teles = (e: E, id: string) => e.events.filter((x) => x.type === 'boss' && x.name === 'telegraph' && (x as { boss?: string }).boss === id).map((x) => (x as { attack?: string }).attack);

describe('CQ2-e Captain Soot: a person with a sabre and a net', () => {
  it('his attacks are sabre_sweep, step_lunge and net_cast (thrown up to 7 m from phase 1); Soot in the Murk keeps command', () => {
    const cap = BOSS_DEFS.boss_captain_soot!.attacks;
    expect(cap.map((a) => a.id)).toEqual(['sabre_sweep', 'step_lunge', 'net_cast']);
    const net = cap.find((a) => a.id === 'net_cast')!;
    expect(net.shape).toBe('circle');
    expect(net.fromPhase).toBe(1);
    expect(net.range).toBeGreaterThanOrEqual(7);
    expect(net.dmg).toBeLessThan(cap[0]!.dmg); // it tangles more than it hurts
    expect(BOSS_DEFS.boss_soot_murk!.attacks.map((a) => a.id)).toContain('command');
    expect(BOSS_DEFS.boss_soot_murk!.attacks.map((a) => a.id)).not.toContain('net_cast');
  });

  for (const family of [true, false]) {
    it(`${family ? 'Family' : 'Hardcore'}: a standing player sees both the sabre and the net within 20 s; Soot in the Murk never throws a net`, () => {
      const { g, e } = setup('boss_captain_soot', family);
      const hp0 = g.state.vitals.hp;
      run(g, e, 20);
      const seen = new Set(teles(e, 'boss_captain_soot'));
      expect(seen.has('net_cast')).toBe(true);
      expect(seen.has('sabre_sweep')).toBe(true);
      if (family) expect(g.state.vitals.hp).toBe(hp0);
      const m = setup('boss_soot_murk', family);
      run(m.g, m.e, 20);
      expect(teles(m.e, 'boss_soot_murk')).not.toContain('net_cast');
    });
  }

  it('the chase still ends on the third net catch (Family: he gives up, calmed)', () => {
    const { g, e, b } = setup('boss_captain_soot', true);
    for (let i = 0; i < SOOT_NETS && b.mode !== 'calmed'; i++) {
      if (b.mode === 'phase') run(g, e, 2.1);
      hurtBoss(g.state, b, 5, e, 'net');
      run(g, e, 0.1);
    }
    expect(b.mode).toBe('calmed');
  });
});
