// C-B1j: stepping out of a wind-up in time is a dodge (rules event mob:dodged) and Family praises it (dodge-praise.ts).
import { describe, it, expect } from 'vitest';
import { createGame, type GameEvent } from '../shared/index.ts';
import { DODGE_NEAR, ensureCombat, spawnMob } from '../shared/combat/mobs.ts';
import { DodgePraise, GAP_SEC } from '../client/src/combat/dodge-praise.ts';

/** One wolf winds up at the player; `step` = metres the player steps straight back when the wind-up starts. */
function windUp(step: number) {
  const g = createGame({ seed: 4 });
  g.command({ type: 'setFamily', on: true });
  g.state.timeOfDay = 0.5;
  g.state.resources = [];
  const c = ensureCombat(g.state);
  c.mobs = [];
  c.bt = []; // plain switch: one wolf, no pack rules
  const p = g.state.player.position;
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const w = spawnMob(g.state, 'touched_wolf', p.x, p.z + 2.5, env)!;
  w.home = { x: w.x, z: w.z };
  const evs: GameEvent[] = [];
  let stepped = false;
  for (let k = 0; k < 300; k++) {
    g.tick(0.05);
    const e = g.drainEvents();
    evs.push(...e);
    if (!stepped && w.mode === 'telegraph') {
      stepped = true;
      const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1;
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
      g.state.walkTarget = null as never;
    }
    if (evs.some((x) => x.type === 'mob' && x.name === 'attack')) break;
  }
  const mob = evs.filter((x): x is Extract<GameEvent, { type: 'mob' }> => x.type === 'mob');
  return { attacked: mob.some((x) => x.name === 'attack'), hit: mob.some((x) => x.name === 'tire') /* Family: a strike tires the player */, dodged: mob.filter((x) => x.name === 'dodged'), me: g.state.activeId };
}

describe('C-B1j dodge', () => {
  it('stepping back out of the wind-up in time: no hit, one mob:dodged naming the player', () => {
    const r = windUp(2.2);
    expect(r.attacked).toBe(true);
    expect(r.hit).toBe(false);
    expect(r.dodged).toHaveLength(1);
    expect(r.dodged[0]!.how).toBe(r.me);
    expect(r.dodged[0]!.mob).toBe('touched_wolf');
  });

  it('standing still is a hit, not a dodge; running far away is neither (no praise for leaving the fight)', () => {
    const still = windUp(0);
    expect(still.attacked).toBe(true);
    expect(still.hit).toBe(true); // tired, not dodged
    expect(still.dodged).toHaveLength(0);
    const far = windUp(DODGE_NEAR + 6);
    expect(far.dodged).toHaveLength(0);
  });

  it('praise: Family only, only for me, RU / EN, rotating words, at most once per GAP_SEC', () => {
    const d = new DodgePraise();
    const said: string[] = [];
    const say = (t: string) => said.push(t);
    expect(d.onDodge('p2', 'p1', true, true, say, false)).toBeNull();
    expect(d.onDodge('p1', 'p1', false, true, say, false)).toBeNull(); // Hardcore: no praise
    expect(d.onDodge('p1', 'p1', true, true, say, false)).toBe('Увернулся! ✨');
    d.tick(GAP_SEC - 1);
    expect(d.onDodge('p1', 'p1', true, true, say, false)).toBeNull();
    d.tick(1);
    expect(d.onDodge('p1', 'p1', true, false, say, true)).toBeNull(); // banner busy
    expect(d.onDodge('p1', 'p1', true, false, say, false)).toBe('Nice move! 👟');
    expect(said).toEqual(['Увернулся! ✨', 'Nice move! 👟']);
  });
});
