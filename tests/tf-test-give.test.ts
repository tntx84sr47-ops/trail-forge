import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { testGive } from '../server/world/test-give.ts';

const q = (s: string) => new URLSearchParams(s);

describe('TF_TEST /tf-test/give (G50): unique graded rows for hub e2e', () => {
  it('plain stacks as before; uid rows keep grade/durability/maker; duplicates refused world-wide; invariants clean', () => {
    const g = createGame({ seed: 3 });
    g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const st = g.state;
    const me = st.activeId;
    const n0 = st.inventory.find((r) => r.id === 'wood' && r.uid === undefined)?.qty ?? 0;
    expect(testGive(st, me, q('item=wood&qty=3'))).toEqual({ ok: true });
    expect(st.inventory.find((r) => r.id === 'wood' && r.uid === undefined)!.qty).toBe(n0 + 3);
    expect(testGive(st, 'p2', q('item=axe&uid=u1&g=3&dur=40&by=mom'))).toEqual({ ok: true });
    expect(st.slices.p2!.inventory.find((r) => r.uid === 'u1')).toEqual({ id: 'axe', qty: 1, uid: 'u1', g: 3, dur: 40, by: 'mom' });
    expect(testGive(st, me, q('item=axe&uid=u1&g=1'))).toEqual({ ok: false, reason: 'dup' }); // another bag
    expect(testGive(st, me, q('item=axe&uid=bad"uid'))).toEqual({ ok: false, reason: 'bad_uid' });
    expect(testGive(st, me, q('item=axe&uid=u2&g=9'))).toEqual({ ok: true });
    expect(st.inventory.find((r) => r.uid === 'u2')!.g).toBe(4);
    expect(testGive(st, 'nobody', q('item=axe'))).toEqual({ ok: false, reason: 'no_player' });
    expect(checkInvariants(st).filter((i) => i.kind === 'dup_uid' || i.kind === 'uniq_qty')).toEqual([]);
  });
});
