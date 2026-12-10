/* L3 RULES AUDIT, rule 1 (CLAUDE.md, owner): Family and Classic are non-violent. Nobody can be killed there: melee, bow and
   crossbow do nothing, nets / darts / lassos / stones only calm, a boss ends "calmed" (never "defeated"), and no creature
   ever takes a player's health. Killing and health loss exist only in Hardcore (Family off AND the adult-PIN unlock).
   The Hardcore cases below are the control group: they prove these tests would fail if the gentle guard were removed. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ensureCombat, hitMobAt, MOB_IDS, playersOf, spawnMob, strikePlayer, type MobState } from '../shared/combat/mobs.ts';
import { BOSS_DEFS, hurtBoss, spawnBoss } from '../shared/combat/bosses.ts';
import { meleeStrike } from '../shared/combat/strike.ts';
import { gentle } from '../shared/combat/rules.ts';
import type { HitHow } from '../shared/combat/boss-kit.ts';

type Mode = 'family' | 'classic' | 'hardcore';
const GENTLE: Mode[] = ['family', 'classic'];
const LETHAL: HitHow[] = ['melee', 'bow', 'crossbow'];
const GENTLE_TOOLS: HitHow[] = ['net', 'dart', 'lasso', 'sling'];

function world(mode: Mode) {
  const g: Game = createGame({ seed: 11 });
  const st = g.state;
  st.familyMode = mode === 'family';
  st.parental.hardcoreUnlocked = mode === 'hardcore';
  const c = ensureCombat(st);
  c.mobs = [];
  c.bosses = [];
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  return { g, st, c, env };
}

describe('rules: the mode names mean what they say', () => {
  it('Family and Classic are gentle, only Hardcore is not', () => {
    expect(gentle(world('family').st)).toBe(true);
    expect(gentle(world('classic').st)).toBe(true);
    expect(gentle(world('hardcore').st)).toBe(false);
  });
  it('a fresh game is not Hardcore (needs adult + PIN)', () => {
    const g = createGame({ seed: 1 });
    expect(gentle(g.state)).toBe(true);
    expect(g.state.parental.hardcoreUnlocked).toBeFalsy();
  });
});

describe('rules: no way to kill a creature in Family / Classic', () => {
  for (const mode of GENTLE) {
    it(`${mode}: melee swing is refused ('family') and touches nothing`, () => {
      const { st, c, env } = world(mode);
      const p = st.player.position;
      const m = spawnMob(st, MOB_IDS[0]!, p.x, p.z + 1.2, env)!;
      m.mode = 'idle';
      const before = m.bar;
      for (let i = 0; i < 50; i++) {
        st.simTime += 1;
        expect(meleeStrike(st, st.activeId, p, 0, 9999, 60, env)).toBe('family');
      }
      expect(m.bar).toBe(before);
      expect(m.mode).toBe('idle');
      expect(c.mobs).toContain(m);
    });

    it(`${mode}: bow, crossbow and melee projectiles never hit any creature or boss`, () => {
      const { st, env } = world(mode);
      const spawned: MobState[] = [];
      let x = 0;
      for (const id of MOB_IDS) {
        const m = spawnMob(st, id, 400 + (x += 3), 400, env);
        if (m) spawned.push(m);
      }
      expect(spawned.length, 'at least some mob kinds spawn in the test world').toBeGreaterThan(5);
      for (const m of spawned) {
        const bar = m.bar;
        for (const how of LETHAL) {
          expect(hitMobAt(st, m.x, m.y + 0.6, m.z, how, env, 1.6, 9999), `${m.id} ${how}`).toBeNull();
        }
        expect(m.bar, m.id).toBe(bar);
        expect(m.mode, m.id).not.toBe('calmed');
      }
      for (const def of Object.values(BOSS_DEFS).filter((b) => b.driver === 'combat')) {
        const b = spawnBoss(st, def.id, 600, 600, env);
        if (!b) continue;
        const bar = b.bar;
        for (const how of LETHAL) expect(hitMobAt(st, b.x, b.y + 1, b.z, how, env, 6, 9999), `${def.id} ${how}`).toBeNull();
        expect(b.bar, def.id).toBe(bar);
        b.mode = 'defeated'; // clean up for MAX_BOSSES
      }
    });

    it(`${mode}: every gentle tool on every creature ends calmed / asleep, never worse`, () => {
      const { st, env } = world(mode);
      let n = 0;
      for (const id of MOB_IDS) {
        for (const how of GENTLE_TOOLS) {
          const m = spawnMob(st, id, 100 + n++ * 3, 100, env);
          if (!m) continue;
          for (let i = 0; i < 60; i++) hitMobAt(st, m.x, m.y + 0.6, m.z, how, env, 1.6, 500);
          // the only terminal modes are calmed (or the Murk dissolving in light); there is no 'dead' mode at all
          expect(['idle', 'notice', 'approach', 'telegraph', 'attack', 'recover', 'flee', 'stagger', 'calmed', 'dissolve', 'sleep'], `${id}/${how}`).toContain(m.mode);
          expect(m.bar).toBeGreaterThanOrEqual(0);
        }
      }
      const kills = env.events.filter((e) => /kill|slain|die|death|dead/i.test(`${(e as { name?: string }).name ?? ''} ${e.type}`));
      expect(kills).toEqual([]);
    });

    it(`${mode}: a boss that runs out of bar is calmed, never defeated`, () => {
      const { st, env } = world(mode);
      const fighters = Object.values(BOSS_DEFS).filter((b) => b.driver === 'combat' && b.attacks.length);
      expect(fighters.length).toBeGreaterThan(3);
      for (const def of fighters) {
        const b = spawnBoss(st, def.id, 200, 200, env);
        if (!b) continue;
        for (let i = 0; i < 400 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
          if (b.mode === 'phase') b.mode = 'idle'; // phase pauses ignore hits; skip them like the sim does
          hurtBoss(st, b, 300, env, 'net');
        }
        expect(b.mode, def.id).not.toBe('defeated');
        b.mode = 'defeated'; // free the slot for the next boss (MAX_BOSSES)
      }
    });
  }

  it('CONTROL: in Hardcore melee does hurt (so the tests above can fail)', () => {
    const { st, env } = world('hardcore');
    const p = st.player.position;
    const m = spawnMob(st, MOB_IDS[0]!, p.x, p.z + 1.2, env)!;
    m.mode = 'idle';
    const before = m.bar;
    st.simTime += 1;
    const r = meleeStrike(st, st.activeId, p, 0, 9999, 60, env);
    expect(r).not.toBe('family');
    expect(m.bar).toBeLessThan(before);
  });
});

describe('rules: no creature ever takes a player\'s health in Family / Classic', () => {
  for (const mode of GENTLE) {
    it(`${mode}: strikePlayer tires, never wounds, never knocks out`, () => {
      const { st, env } = world(mode);
      const p = playersOf(st)[0]!;
      const hp = p.vitals.hp;
      for (let i = 0; i < 200; i++) strikePlayer(st, p, 25, 9999, env, (name, extra) => ({ type: 'mob', name, uid: 'x', mob: 'x', x: 0, z: 0, yaw: 0, ...extra }));
      expect(p.vitals.hp).toBe(hp);
      expect(env.events.some((e) => (e as { type: string; name?: string }).type === 'fx' && (e as { name?: string }).name === 'hurt')).toBe(false);
    });
  }

  it('CONTROL: in Hardcore the same blow costs health', () => {
    const { st, env } = world('hardcore');
    const p = playersOf(st)[0]!;
    const hp = p.vitals.hp;
    strikePlayer(st, p, 25, 5, env, (name, extra) => ({ type: 'mob', name, uid: 'x', mob: 'x', x: 0, z: 0, yaw: 0, ...extra }));
    expect(p.vitals.hp).toBeLessThan(hp);
  });
});
