/* SQ2 (S-3fd4737) — the child hands ammo / food / a tool to the grown-up on the room server (shared/combat/squire.ts). */
import { describe, expect, it } from 'vitest';
import { ARENAS } from '../shared/combat/arenas.ts';
import { bossesOf } from '../shared/combat/bosses.ts';
import type { GameState } from '../shared/types.ts';

const A = ARENAS.find((a) => a.id === 'boss_breakwood')!;
const bag = (st: GameState, id: string) => (id === st.activeId ? st.inventory : st.slices[id]!.inventory);
const qty = (st: GameState, id: string, item: string) => bag(st, id).reduce((n, r) => n + (r.id === item ? (r.qty ?? 1) : 0), 0);

async function fight() {
  const { RoomSim } = await import('../server/world/room-sim.ts');
  const r = new RoomSim({ seed: 41, hardcore: false });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'jacqueline' });
  const st = r.game.state;
  st.familyMode = true;
  r.place('dad', A.x + 3, A.z, 0);
  r.place('kid', A.x + 5, A.z, 0);
  for (let i = 0; i < 200 && !bossesOf(st).some((b) => b.id === A.id); i++) r.advance(0.05);
  expect(bossesOf(st).some((b) => b.id === A.id)).toBe(true);
  bag(st, 'kid').push({ id: 'blunt_arrow', qty: 6 } as never, { id: 'meat', qty: 2 } as never);
  r.takeEvents();
  const give = (by: string, cmd: { to: string; itemId: string; qty?: number; uid?: string }) => {
    r.command(by, { type: 'squireGive', ...cmd } as never);
    return r.takeEvents();
  };
  const toasts = (ev: { byPlayer: Record<string, { type: string; key?: string }[]> }, id: string) => (ev.byPlayer[id] ?? []).filter((e) => e.type === 'toast').map((e) => e.key);
  return { r, st, give, toasts };
}

describe('SQ2 squireGive on the room server', () => {
  it('arrows move from the child to the grown-up; both get their line; the help is counted', async () => {
    const { st, give, toasts } = await fight();
    const d0 = qty(st, 'dad', 'blunt_arrow');
    const ev = give('kid', { to: 'dad', itemId: 'blunt_arrow', qty: 5 });
    expect(qty(st, 'kid', 'blunt_arrow')).toBe(1);
    expect(qty(st, 'dad', 'blunt_arrow')).toBe(d0 + 5);
    expect(toasts(ev, 'dad')).toContain('toast.squire_thanks');
    expect(toasts(ev, 'kid')).toContain('toast.squire_gave');
    expect(st.combat!.sqHelp!.kid).toBe(1);
  });

  it('never the last food: refused with a reason, nothing moves; one of two is fine', async () => {
    const { st, give, toasts } = await fight();
    const m0 = qty(st, 'dad', 'meat');
    expect(toasts(give('kid', { to: 'dad', itemId: 'meat', qty: 2 }), 'kid')).toContain('toast.squire_last_food');
    expect(qty(st, 'kid', 'meat')).toBe(2);
    give('kid', { to: 'dad', itemId: 'meat', qty: 1 });
    expect(qty(st, 'kid', 'meat')).toBe(1);
    expect(qty(st, 'dad', 'meat')).toBe(m0 + 1);
    expect(toasts(give('kid', { to: 'dad', itemId: 'meat', qty: 1 }), 'kid')).toContain('toast.squire_last_food');
  });

  it('refusals: too far, not a child, not ammo / food / tool, none left, the tool in hand, a full bag', async () => {
    const { r, st, give, toasts } = await fight();
    expect(toasts(give('dad', { to: 'kid', itemId: 'blunt_arrow', qty: 1 }), 'dad')).toContain('toast.squire_not_child');
    expect(toasts(give('kid', { to: 'dad', itemId: 'wood', qty: 1 }), 'kid')).toContain('toast.squire_not_allowed');
    expect(toasts(give('kid', { to: 'dad', itemId: 'bread', qty: 1 }), 'kid')).toContain('toast.squire_none');
    const kidBag = bag(st, 'kid');
    for (let i = kidBag.length - 1; i >= 0; i--) if (kidBag[i]!.id === 'axe') kidBag.splice(i, 1);
    const tool = { id: 'axe', qty: 1, uid: 'qa-axe', g: 0, dur: 100 } as never as { id: string; uid?: string };
    kidBag.push(tool as never);
    {
      const sl = st.slices.kid!;
      sl.hotbar = ['axe', ...sl.hotbar.slice(1)] as never;
      sl.hotbarIndex = 0;
      expect(toasts(give('kid', { to: 'dad', itemId: 'axe', uid: 'qa-axe' }), 'kid')).toContain('toast.squire_in_hand');
      // a second working axe in the bag: the spare one can go
      kidBag.push({ id: 'axe', qty: 1, uid: 'qa-axe2', g: 1, dur: 80 } as never);
      give('kid', { to: 'dad', itemId: 'axe', uid: 'qa-axe2' });
      expect(bag(st, 'dad').some((x) => x.uid === 'qa-axe2')).toBe(true);
      expect(kidBag.some((x) => x.uid === 'qa-axe2')).toBe(false);
    }
    const dadBag = bag(st, 'dad');
    for (let i = 0; i < 80; i++) dadBag.push({ id: 'qa_junk_' + i, qty: 1 } as never);
    expect(toasts(give('kid', { to: 'dad', itemId: 'blunt_arrow', qty: 1 }), 'kid')).toContain('toast.squire_full');
    dadBag.splice(dadBag.length - 80, 80);
    r.place('kid', A.x + 20, A.z, 0);
    r.advance(0.05);
    r.takeEvents();
    expect(toasts(give('kid', { to: 'dad', itemId: 'blunt_arrow', qty: 1 }), 'kid')).toContain('toast.squire_far');
    expect(qty(st, 'kid', 'blunt_arrow')).toBe(6); // nothing ever moved
  });

  it('no boss fight: refused', async () => {
    const { st, give, toasts } = await fight();
    st.combat!.bosses!.length = 0;
    expect(toasts(give('kid', { to: 'dad', itemId: 'blunt_arrow', qty: 1 }), 'kid')).toContain('toast.squire_no_fight');
  });
});
