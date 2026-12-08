// SQ3 (S-3fd4737): what the child's Hand over chip offers (client/src/combat/squire-need.ts, pure).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { squireGive } from '../shared/combat/squire.ts';
import { needOf, helpLine, AMMO_GIVE } from '../client/src/combat/squire-need.ts';

function scene() {
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = true;
  st.combat = st.combat ?? ({ mobs: [], rest: {}, rng: 1, seq: 0, spawnT: 0 } as never);
  (st.combat as unknown as { kid?: number }).kid = 1; // this phone is the child
  g.addPlayer('dad', { profile: 'adult', char: 'hero' });
  const p = st.player.position;
  const dad = st.slices.dad!;
  Object.assign(dad.player.position, { x: p.x + 2, z: p.z });
  const b = spawnBoss(st, 'boss_tinnik', p.x + 12, p.z, { events: [], heightAt: g.heightAt } as never)!;
  dad.hotbar = ['bow', ...dad.hotbar.slice(1)] as never;
  dad.hotbarIndex = 0;
  dad.inventory = dad.inventory.filter((r) => r.id !== 'blunt_arrow');
  dad.inventory.push({ id: 'blunt_arrow', qty: 1 } as never);
  st.inventory = st.inventory.filter((r) => !['blunt_arrow', 'meat', 'bread', 'jerky'].includes(r.id));
  st.inventory.push({ id: 'blunt_arrow', qty: 7 } as never);
  return { g, st, dad, b };
}

describe('SQ3 the Hand over chip', () => {
  it('his bow is almost empty: offer 5 blunt arrows; a tap moves them and the help shows on the finish line', () => {
    const { st, b } = scene();
    const n = needOf(st)!;
    expect(n).toMatchObject({ to: 'dad', itemId: 'blunt_arrow', qty: AMMO_GIVE });
    expect(n.blocked).toBeUndefined();
    const ev: never[] = [];
    expect(squireGive(st, n, ev).ok).toBe(true);
    expect(helpLine(st, b.uid, false)).toBe(' · squire help: 1');
    expect(helpLine(st, b.uid, true)).toBe(' · помощь оруженосца: 1');
    expect(helpLine(st, 'other-boss', false)).toBe('');
    expect(needOf(st)).toBeNull(); // he has 6 now: nothing needed, no chip
  });

  it('tired grown-up: food; her last food is offered grey with the reason', () => {
    const { st, dad } = scene();
    dad.hotbar[0] = 'axe' as never;
    dad.vitals.stamina = 10;
    st.inventory.push({ id: 'meat', qty: 1 } as never);
    expect(needOf(st)).toMatchObject({ itemId: 'meat', qty: 1, blocked: 'last_food' });
    st.inventory.push({ id: 'bread', qty: 1 } as never);
    expect(needOf(st)!.blocked).toBeUndefined();
  });

  it('too far: grey with "come closer"; no fight or nothing needed: no chip', () => {
    const { st, dad, b } = scene();
    dad.player.position.x += 6;
    expect(needOf(st)!.blocked).toBe('far');
    b.mode = 'calmed';
    expect(needOf(st)).toBeNull();
  });
});
