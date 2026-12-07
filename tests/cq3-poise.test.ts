// CQ3-4: the hammer's job against bosses — a poise break (Hardcore). Damage per second stays ≤ the axe.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import { BOSS_DEFS, spawnBoss, tickBosses, type BossState } from '../shared/combat/bosses.ts';
import { meleeStrike } from '../shared/combat/strike.ts';
import { MELEE_TOOL } from '../shared/combat/weapon-info.ts';
import { POISE_CD, POISE_GAP, POISE_HITS, meleeRoleOf } from '../shared/combat/weapon-roles.ts';

function arena(tool: string, boss = 'boss_tinnik') {
  const g = createGame({ seed: 9 });
  const st = g.state;
  st.familyMode = false;
  st.parental.hardcoreUnlocked = true;
  st.timeOfDay = 0.5;
  (st.hotbar as unknown as string[])[st.hotbarIndex] = tool;
  const c = ensureCombat(st);
  c.mobs = [];
  c.bosses = [];
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const p = st.player.position;
  const b = spawnBoss(st, boss, p.x, p.z + 2.5, env)!;
  b.bar = b.barMax = 1e7; // no phase change during the test
  st.simTime = 100;
  /** Advance `sec` (bosses tick, player stays in front of the boss facing it), then swing. */
  const swingAfter = (sec: number) => {
    for (let t = 0; t < sec - 1e-9; t += 0.05) {
      st.simTime! += 0.05;
      tickBosses(st, 0.05, env);
      Object.assign(p, { x: b.x, z: b.z - 2.2 });
    }
    return meleeStrike(st, st.activeId, p, 0, MELEE_TOOL[tool] ?? 6, 1, env);
  };
  return { st, env, b, swingAfter };
}
const breaks = (env: { events: GameEvent[] }) => env.events.filter((e) => e.type === 'boss' && e.name === 'stagger' && (e as { how?: string }).how === 'break').length;

describe('CQ3-4 hammer poise break', () => {
  it(`${POISE_HITS} hammer blows in a row knock a fighting boss into its stagger; ${POISE_HITS - 1} do not`, () => {
    const a = arena('hammer');
    for (let i = 0; i < POISE_HITS - 1; i++) a.swingAfter(0.75);
    expect(breaks(a.env)).toBe(0);
    a.swingAfter(0.75);
    expect(breaks(a.env)).toBe(1);
    expect(a.b.mode).toBe('stagger');
  });

  it(`a gap longer than ${POISE_GAP} s starts the count again`, () => {
    const a = arena('hammer');
    for (let i = 0; i < POISE_HITS - 1; i++) a.swingAfter(0.75);
    a.swingAfter(POISE_GAP + 0.5);
    expect(breaks(a.env)).toBe(0);
    expect(a.b.poise!.n).toBe(1);
  });

  it(`after a break the boss steadies itself: no new poise for ${POISE_CD} s`, () => {
    const a = arena('hammer');
    for (let i = 0; i < POISE_HITS; i++) a.swingAfter(0.75);
    expect(breaks(a.env)).toBe(1);
    const t0 = a.st.simTime!;
    let n = 0;
    while (a.st.simTime! - t0 < POISE_CD - 0.8) {
      a.swingAfter(0.75);
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(POISE_HITS);
    expect(breaks(a.env)).toBe(1);
  });

  it('an axe, a pick or a sickle never breaks poise; a puzzle boss cannot be broken', () => {
    for (const tool of ['axe', 'pick', 'sickle']) {
      const a = arena(tool);
      for (let i = 0; i < 12; i++) a.swingAfter(meleeRoleOf(tool).pace + 0.05);
      expect(breaks(a.env), tool).toBe(0);
    }
    expect(BOSS_DEFS.boss_mirror_keeper!.attacks.length).toBe(0);
  });

  it('a role is a choice, not an upgrade: 30 s on a boss, the hammer with its breaks does no more than the axe', () => {
    const dealt = (tool: string) => {
      const a = arena(tool);
      const pace = meleeRoleOf(tool).pace;
      const t0 = a.st.simTime!;
      while (a.st.simTime! - t0 < 30) a.swingAfter(pace + 0.001);
      return { dmg: 1e7 - a.b.bar, breaks: breaks(a.env) };
    };
    const axe = dealt('axe');
    const hammer = dealt('hammer');
    console.log('CQ3-4 30 s on boss_tinnik:', { axe, hammer });
    expect(hammer.breaks).toBeGreaterThanOrEqual(2);
    expect(hammer.dmg).toBeLessThanOrEqual(axe.dmg * 1.02);
  });
});
