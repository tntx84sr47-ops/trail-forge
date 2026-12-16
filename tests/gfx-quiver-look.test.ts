import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { arrowsOf } from '../shared/combat/bow-draw.ts';
import { FREE_SHOWN, MAX_SHOWN, MOUTH_R, fletchColor, quiverKey, quiverOf, shaftLayout, shownFor } from '../client/src/actors/quiver-look-model.ts';

describe('GFX-24 a quiver that shows your arrows (model)', () => {
  it('shafts shown grow with the arrows carried, on a log curve, capped; none when out; a full look when free', () => {
    expect(shownFor(0)).toBe(0);
    expect(shownFor(1)).toBe(1);
    expect(shownFor(5)).toBe(4);
    expect(shownFor(10)).toBe(6);
    expect(shownFor(40)).toBe(MAX_SHOWN);
    expect(shownFor(999)).toBe(MAX_SHOWN);
    expect(shownFor(Infinity)).toBe(FREE_SHOWN);
    for (let n = 0; n < 60; n++) expect(shownFor(n + 1)).toBeGreaterThanOrEqual(shownFor(n));
  });

  it('reads COMBAT\'s own counter: no bow, no quiver; a bow and N arrows shows the badge\'s N (Classic)', () => {
    const g = createGame({ seed: 7 } as never);
    const st = g.state;
    st.familyMode = false;
    st.hotbar = ['axe', null, null, null, null, null] as never;
    expect(quiverOf(st, st)).toBeNull();
    st.hotbar = ['axe', 'bow', null, null, null, null] as never;
    st.inventory = st.inventory.filter((r) => r.id !== 'arrow' && r.id !== 'blunt_arrow');
    const none = quiverOf(st, st)!;
    expect(none.kind).toBe('arrows');
    expect(none.shown).toBe(0);
    const item = none.item;
    st.inventory.push({ id: item, qty: 12 } as never);
    const q = quiverOf(st, st)!;
    expect(q.count).toBe(arrowsOf(st));
    expect(q.count).toBe(12);
    expect(q.shown).toBe(shownFor(12));
  });

  it('Family: arrows are free, the quiver shows a modest full look; a remote member reads its own bag', () => {
    const g = createGame({ seed: 7 } as never);
    const st = g.state;
    st.familyMode = true;
    const q = quiverOf(st, { hotbar: ['bow'], inventory: [] } as never)!;
    expect(q.free).toBe(true);
    expect(q.shown).toBe(FREE_SHOWN);
    st.familyMode = false;
    const other = quiverOf(st, { hotbar: ['bow'], inventory: [{ id: quiverOf(st, { hotbar: ['bow'], inventory: [] } as never)!.item, qty: 3 }] } as never)!;
    expect(other.count).toBe(3);
  });

  it('the shafts sit inside the quiver mouth, at most MAX_SHOWN; keys and colours differ per ammo', () => {
    const lay = shaftLayout(MAX_SHOWN + 5);
    expect(lay).toHaveLength(MAX_SHOWN);
    for (const s of lay) expect(Math.hypot(s.x, s.z)).toBeLessThan(MOUTH_R);
    expect(fletchColor('blunt_arrow')).not.toBe(fletchColor('arrow'));
    expect(quiverKey(null)).toBe('');
    expect(quiverKey({ kind: 'arrows', item: 'arrow', count: 3, free: false, shown: 3 })).not.toBe(quiverKey({ kind: 'arrows', item: 'arrow', count: 30, free: false, shown: 8 }));
  });
});
