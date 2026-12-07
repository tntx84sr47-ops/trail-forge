/* COMBAT K5 — Hardcore melee feel: hit-stop 60–90 ms, camera kick, reel by weapon class; Family/Classic unchanged. */
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../shared/types.ts';
import { createGame } from '../shared/index.ts';
import { ensureCombat, spawnMob } from '../shared/combat/mobs.ts';
import { meleeStrike } from '../shared/combat/strike.ts';
import { BOSS_WEIGHT, CombatFeel, KICK_SEC, MELEE_FEEL } from '../client/src/combat/feel.ts';

const me = { id: 'ann', x: 0, z: 0 };
const melee = (role: string, pid = 'ann', type: 'mob' | 'boss' = 'mob') =>
  ({ type, name: 'hit', uid: 'u1', [type]: type === 'mob' ? 'touched_wolf' : 'boss_tinnik', x: 1.5, z: 0, yaw: 0, how: 'melee', role, pid }) as unknown as GameEvent;
/** How long the creature holds still (s), sampled every 5 ms. */
const stopOf = (f: CombatFeel) => {
  let t = 0;
  while (f.frozen('u1') && t < 1) {
    f.tick(0.005);
    t += 0.005;
  }
  return t;
};

describe('K5 melee weight by weapon class (Hardcore)', () => {
  it('hit-stop is 60–90 ms for every class, and heavier tools weigh more in every part (sickle < axe < hammer)', () => {
    for (const [role, w] of Object.entries(MELEE_FEEL)) {
      expect(w.stop, role).toBeGreaterThanOrEqual(0.06);
      expect(w.stop, role).toBeLessThanOrEqual(0.09);
      const f = new CombatFeel();
      f.onEvent(melee(role), false, me);
      expect(stopOf(f), role).toBeCloseTo(w.stop, 2);
    }
    const order = ['quick', 'cleave', 'stun'].map((r) => MELEE_FEEL[r]!);
    for (const k of ['stop', 'push', 'tilt', 'dur', 'kick'] as const) {
      expect(order[0]![k], k).toBeLessThan(order[1]![k]);
      expect(order[1]![k], k).toBeLessThan(order[2]![k]);
    }
  });

  it('the creature reels further from a hammer than from a sickle; a boss reels at 40 % (it is big)', () => {
    const peak = (role: string, type: 'mob' | 'boss' = 'mob') => {
      const f = new CombatFeel();
      f.onEvent(melee(role, 'ann', type), false, me);
      let best = 0;
      for (let i = 0; i < 80; i++) {
        best = Math.max(best, f.body('u1').ox);
        f.tick(0.005);
      }
      return best;
    };
    expect(peak('stun')).toBeGreaterThan(peak('quick') * 2);
    expect(peak('cleave', 'boss') / peak('cleave')).toBeCloseTo(BOSS_WEIGHT, 1);
  });

  it('camera kick: only on this phone’s own blow, toward the target, gone after KICK_SEC; never in Family or with reduce motion', () => {
    const f = new CombatFeel();
    f.onEvent(melee('stun', 'bob'), false, me); // someone else's blow: no kick
    expect(f.kick).toBe(null);
    f.onEvent(melee('stun'), false, me);
    const o = { x: 0, y: 0, z: 0 };
    let maxX = 0;
    let n = 0;
    for (let t = 0; t < KICK_SEC + 0.05; t += 0.01) {
      f.kickOffset(0.01, o);
      maxX = Math.max(maxX, o.x);
      if (o.x || o.y || o.z) n++;
      expect(o.y).toBeLessThanOrEqual(0); // a little dip, never a hop
    }
    expect(maxX).toBeGreaterThan(MELEE_FEEL.stun!.kick * 0.9); // toward the target (+x)
    expect(maxX).toBeLessThanOrEqual(MELEE_FEEL.stun!.kick + 1e-9);
    expect(n).toBeLessThanOrEqual(Math.ceil(KICK_SEC / 0.01));
    expect(f.kick).toBe(null);
    const fam = new CombatFeel();
    fam.onEvent(melee('stun'), true, me);
    expect(fam.kick).toBe(null);
    expect(stopOf(fam)).toBeLessThanOrEqual(0.04 + 1e-9); // Family keeps its soft reaction
    const calm = new CombatFeel();
    calm.reduced = true;
    calm.onEvent(melee('stun'), false, me);
    expect(calm.kick).toBe(null);
    expect(calm.frozen('u1')).toBe(false);
  });
});

describe('K5 in the game: the blow carries its weapon class', () => {
  function swing(tool: string) {
    const g = createGame({ seed: 11 });
    const st = g.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    const c = ensureCombat(st);
    c.mobs = [];
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const p = st.player.position;
    spawnMob(st, 'touched_wolf', p.x + Math.sin(st.player.yaw) * 1.5, p.z + Math.cos(st.player.yaw) * 1.5, env);
    st.hotbar[st.hotbarIndex] = tool as never;
    env.events.length = 0;
    meleeStrike(st, st.activeId, p, st.player.yaw, 18, 5, env);
    return env.events.filter((e) => e.type === 'mob' && e.name === 'hit') as unknown as { role?: string; pid?: string }[];
  }

  it('axe → cleave, hammer → stun, sickle → quick, pick → pierce; the striker is named', () => {
    for (const [tool, role] of [['axe', 'cleave'], ['hammer', 'stun'], ['sickle', 'quick'], ['pick', 'pierce']] as const) {
      const hits = swing(tool);
      expect(hits.length, tool).toBeGreaterThan(0);
      expect(hits[0]!.role, tool).toBe(role);
      expect(hits[0]!.pid, tool).toBeTruthy();
    }
  });

  it('Family / Classic never strike: no hit, no weight', () => {
    const g = createGame({ seed: 11 });
    const st = g.state;
    st.familyMode = true;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    expect(meleeStrike(st, st.activeId, st.player.position, 0, 18, 5, env)).toBe('family');
    expect(env.events.some((e) => (e as { name?: string }).name === 'hit')).toBe(false);
  });
});
