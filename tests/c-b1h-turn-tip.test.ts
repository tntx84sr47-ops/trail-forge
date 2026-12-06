// C-B1h: Family tip the first time a pack takes turns on the player (client/src/combat/turn-tip.ts, pure).
import { describe, it, expect } from 'vitest';
import { GAP_SEC, HOLD_SEC, MAX_TIPS, TurnTip, turnScene, turnTipText, type TipMob } from '../client/src/combat/turn-tip.ts';
import { MOB_DEFS } from '../shared/combat/mobs.ts';

const scene = (id = 'touched_wolf', me = 'p1'): TipMob[] => [
  { id, mode: 'telegraph', target: me },
  { id, mode: 'approach', target: me, wt: 1 },
];

function run(tip: TurnTip, mobs: TipMob[], sec: number, gentle = true, blocked = false, ru = true) {
  const said: string[] = [];
  for (let t = 0; t < sec; t += 0.1) tip.tick(mobs, 'p1', gentle, ru, 0.1, (s) => said.push(s), blocked);
  return said;
}

describe('C-B1h take-turns tip', () => {
  it('the scene needs one biter AND one waiter on ME; RU and EN lines exist for every turn-taker', () => {
    expect(turnScene(scene(), 'p1')).toBe('touched_wolf');
    expect(turnScene(scene(), 'p2')).toBeNull();
    expect(turnScene([scene()[0]!], 'p1')).toBeNull();
    expect(turnScene([scene()[1]!], 'p1')).toBeNull();
    for (const [id, d] of Object.entries(MOB_DEFS)) {
      if (!(d as { turns?: boolean }).turns) continue;
      expect(turnTipText(id, true), id).toMatch(/[а-я]/);
      expect(turnTipText(id, false), id).toMatch(/take turns/);
    }
  });

  it('shows after HOLD_SEC of the scene, at most MAX_TIPS times, GAP_SEC apart; EN when not RU', () => {
    const tip = new TurnTip();
    expect(run(tip, scene(), HOLD_SEC - 0.3)).toEqual([]);
    const first = run(tip, scene(), 1);
    expect(first).toEqual(['Волки нападают по очереди — отойди, пока один замахивается']);
    expect(run(tip, scene(), GAP_SEC - 5)).toEqual([]);
    expect(run(tip, scene('touched_boar'), 10, true, false, false)).toEqual(['Boars take turns — step back while one winds up']);
    expect(run(tip, scene(), GAP_SEC * 3)).toEqual([]); // MAX_TIPS reached
    expect(MAX_TIPS).toBe(2);
  });

  it('never in Hardcore; waits while a more important banner line is up', () => {
    expect(run(new TurnTip(), scene(), 30, false)).toEqual([]);
    const tip = new TurnTip();
    expect(run(tip, scene(), 5, true, true)).toEqual([]);
    expect(run(tip, scene(), 0.2)).toHaveLength(1); // shows as soon as the banner is free
  });
});
