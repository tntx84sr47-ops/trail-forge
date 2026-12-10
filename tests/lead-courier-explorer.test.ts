/** LEAD G-8c Explorer: the first of the family to reach a village or map place earns courier XP, once per place per world. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { courierExplored, courierInfo, EXPLORE_XP_PLACE, EXPLORE_XP_VILLAGE } from '../shared/courier.ts';
import { ledger } from '../shared/invariants.ts';
import { villageMarket } from '../shared/market.ts';

const env = () => ({ events: [] as never[] });
function room() {
  const r = new RoomSim({ seed: 21 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  return { r, s: r.game.state };
}

describe('G-8c explorer', () => {
  it('a village pays more than a map place; camp and region keys pay nothing; the count is kept', () => {
    const { s } = room();
    expect(courierExplored(s, env(), 'dad', ['camp', 'region:lake'])).toBe(0);
    expect(courierExplored(s, env(), 'dad', ['v1', 'poi:x'])).toBe(EXPLORE_XP_VILLAGE + EXPLORE_XP_PLACE);
    const i = courierInfo(s, 'dad');
    expect(i.found).toBe(2);
    expect(i.xp).toBe(EXPLORE_XP_VILLAGE + EXPLORE_XP_PLACE);
    expect(i.deliveries).toBe(0);
    expect(courierExplored(s, env(), 'dad', [5, null, {}] as unknown as string[])).toBe(0); // junk from a damaged save is ignored
  });
  it('walking up to a village in the real game pays its finder once; walking away and back pays nothing more', () => {
    const { r, s } = room();
    const v = s.villages.find((x) => !s.discovered.includes(x.id))!;
    const c = villageMarket(s, v.id)!.center;
    const before = courierInfo(s, s.activeId).xp;
    s.player.position.x = c.x;
    s.player.position.z = c.z;
    for (let i = 0; i < 30; i++) r.game.tick(0.1);
    expect(s.discovered).toContain(v.id);
    const first = courierInfo(s, s.activeId).xp;
    expect(first - before).toBeGreaterThanOrEqual(EXPLORE_XP_VILLAGE);
    s.player.position.x = 0;
    s.player.position.z = 0;
    for (let i = 0; i < 10; i++) r.game.tick(0.1);
    s.player.position.x = c.x;
    s.player.position.z = c.z;
    for (let i = 0; i < 30; i++) r.game.tick(0.1);
    expect(courierInfo(s, s.activeId).xp).toBe(first);
  });
  it('xp is capped at the top rank and nothing else changes (no coins)', () => {
    const { s } = room();
    const coins = JSON.stringify(ledger(s));
    courierExplored(s, env(), 'dad', Array.from({ length: 500 }, (_, i) => 'v' + i));
    expect(courierInfo(s, 'dad').rank).toBe(5);
    expect(JSON.stringify(ledger(s))).toBe(coins);
  });
});
