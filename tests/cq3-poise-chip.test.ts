// CQ3-4 client: the poise chip line and the break cue (client/src/combat/poise-chip.ts, behaviour-cues.ts — no three).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { poiseLine } from '../client/src/combat/poise-chip.ts';
import { cueOf } from '../client/src/combat/behaviour-cues.ts';

function world(hardcore = true) {
  const g = createGame({ seed: 2 });
  const st = g.state;
  st.familyMode = !hardcore;
  st.parental.hardcoreUnlocked = hardcore;
  ensureCombat(st).bosses = [];
  const p = st.player.position;
  const b = spawnBoss(st, 'boss_tinnik', p.x, p.z + 4, { events: [], heightAt: g.heightAt })!;
  st.simTime = 50;
  return { st, b };
}

describe('CQ3-4 poise chip', () => {
  it('shows the blows in a row (EN / RU), hides when the count lapses, shows "steadying" during the rest', () => {
    const { st, b } = world();
    expect(poiseLine(st, false)).toBe('');
    b.poise = { n: 3, at: 49, cd: -1 };
    expect(poiseLine(st, false)).toBe('Poise ●●●○○○');
    expect(poiseLine(st, true)).toBe('Стойка ●●●○○○');
    st.simTime = 54.5; // more than 4 s since the last blow
    expect(poiseLine(st, false)).toBe('');
    b.poise = { n: 0, at: 54, cd: 58 };
    expect(poiseLine(st, false)).toBe('Poise — steadying');
    expect(poiseLine(st, true)).toBe('Стойка — приходит в себя');
  });
  it('Family never shows it; a far boss does not count', () => {
    const f = world(false);
    f.b.poise = { n: 3, at: 49, cd: -1 };
    expect(poiseLine(f.st, false)).toBe('');
    const h = world();
    h.b.poise = { n: 3, at: 49, cd: -1 };
    h.b.x += 40;
    expect(poiseLine(h.st, false)).toBe('');
  });
  it('a poise break raises the "everyone hit it now" cue', () => {
    expect(cueOf({ type: 'boss', name: 'stagger', how: 'break' }, 'me')).toBe('break');
    expect(cueOf({ type: 'boss', name: 'stagger' }, 'me')).toBeNull();
  });
});
