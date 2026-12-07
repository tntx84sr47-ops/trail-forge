// CQ2-e: Captain Soot (a grounded person on the walls) no longer plays like Soot in the Murk (CQ2B-GROUNDED §4).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { BOSS_DEFS, hurtBoss, spawnBoss, tickBosses } from '../shared/combat/bosses.ts';
import { tickMobs } from '../shared/combat/mobs.ts';
import { NET_TANGLE_SEC, SOOT_NETS } from '../shared/combat/boss-captain-soot.ts';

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

  for (const family of [true, false]) {
    it(`${family ? 'Family' : 'Hardcore'}: the net tangles — a net patch where it lands for ${NET_TANGLE_SEC} s halves walking speed`, () => {
      const { g, e, b } = setup('boss_captain_soot', family);
      let landed = false;
      for (let i = 0; i < 20 * 20 && !landed; i++) {
        run(g, e, 0.05);
        landed = e.events.some((x) => x.type === 'boss' && x.name === 'attack' && (x as { attack?: string }).attack === 'net_cast');
      }
      expect(landed).toBe(true);
      const webs = (g.state.combat as unknown as { webs?: { x: number; z: number; kind: string; t: number }[] }).webs ?? [];
      const net = webs.find((w) => w.kind === 'net')!;
      expect(net).toBeTruthy();
      expect(Math.hypot(net.x - b.aim!.x, net.z - b.aim!.z)).toBeLessThan(0.2);
      // walk 1 m/s through it for 1 s: about half the distance is kept
      const p = g.state.player.position;
      Object.assign(p, { x: net.x - 0.5, z: net.z });
      run(g, e, 0.05); // the patch rule compares with last tick's spot: settle after the teleport
      Object.assign(p, { x: net.x - 0.5, z: net.z });
      run(g, e, 0.05);
      const x0 = p.x;
      for (let i = 0; i < 20; i++) {
        p.x += 0.05;
        run(g, e, 0.05);
      }
      expect(p.x - x0).toBeGreaterThan(0.3);
      expect(p.x - x0).toBeLessThan(0.7);
      // and it is gone after NET_TANGLE_SEC
      run(g, e, NET_TANGLE_SEC);
      const left = ((g.state.combat as unknown as { webs?: { kind: string }[] }).webs ?? []).filter((w) => w.kind === 'net' && Math.hypot((w as unknown as { x: number }).x - net.x, (w as unknown as { z: number }).z - net.z) < 0.1);
      expect(left).toHaveLength(0);
    });
  }
});
