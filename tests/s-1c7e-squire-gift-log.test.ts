/* S-1c7e8f9 — a squire hand-over (squireGive) is logged as `item_gift`, so the family «Last gifts» list shows it. */
import { describe, expect, it } from 'vitest';
import { ARENAS } from '../shared/combat/arenas.ts';
import { bossesOf } from '../shared/combat/bosses.ts';
import { recentGifts } from '../shared/gift-log.ts';
import type { GameState } from '../shared/types.ts';

const A = ARENAS.find((a) => a.id === 'boss_breakwood')!;
const bag = (st: GameState, id: string) => (id === st.activeId ? st.inventory : st.slices[id]!.inventory);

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
  bag(st, 'kid').push({ id: 'blunt_arrow', qty: 6 } as never, { id: 'meat', qty: 2 } as never);
  r.takeEvents();
  const give = (cmd: { to: string; itemId: string; qty?: number; uid?: string }) => {
    r.command('kid', { type: 'squireGive', ...cmd } as never);
    const ev = r.takeEvents() as { byPlayer: Record<string, { type: string; key?: string }[]> };
    return (ev.byPlayer.kid ?? []).filter((e) => e.type === 'toast').map((e) => e.key);
  };
  return { st, give };
}

describe('S-1c7e8f9 squire gifts in «Last gifts»', () => {
  it('arrows handed over show as kid → dad, Blunt arrow ×5', async () => {
    const { st, give } = await fight();
    const n0 = recentGifts(st).length;
    give({ to: 'dad', itemId: 'blunt_arrow', qty: 5 });
    const g = recentGifts(st);
    expect(g.length).toBe(n0 + 1);
    expect(g[0]).toMatchObject({ from: 'kid', to: 'dad', coins: 0, item: { id: 'blunt_arrow', qty: 5, more: 0 } });
  });

  it('a tool row shows ×1; a refused hand-over logs nothing', async () => {
    const { st, give } = await fight();
    bag(st, 'kid').push({ id: 'axe', qty: 1, uid: 'qa-axe8', g: 0, dur: 90 } as never, { id: 'axe', qty: 1, uid: 'qa-axe9', g: 1, dur: 80 } as never); // a spare: never the only tool in her hand
    expect(give({ to: 'dad', itemId: 'axe', uid: 'qa-axe9' })).toContain('toast.squire_gave');
    expect(recentGifts(st)[0]).toMatchObject({ from: 'kid', to: 'dad', item: { id: 'axe', qty: 1 } });
    const n = (st.changeLog ?? []).length;
    give({ to: 'dad', itemId: 'meat', qty: 2 }); // the last food: refused
    give({ to: 'dad', itemId: 'wood', qty: 1 }); // not allowed
    expect((st.changeLog ?? []).length).toBe(n);
  });
});
