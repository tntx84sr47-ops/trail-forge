/**
 * LEAD G-8c: the courier road quest (data/quests.json courier_road) advances only from real deliveries via courierDelivered signals.
 */
import { describe, it, expect } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { COURIER_FAR_M, courierDelivered, courierRank, routeMetres } from '../shared/courier.ts';
import { activate, ensureQuests, currentStep } from '../shared/quests.ts';

function room() {
  const r = new RoomSim({ seed: 21 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  const [a, b] = s.villages;
  return { s, a: a!.id, b: b!.id };
}
const acc = (s: GameState) => s as unknown as { coins: number };
const env = () => ({ events: [] as never[] });

function start() {
  const x = room();
  const q = ensureQuests(x.s);
  q.done.prologue = 1;
  activate(x.s, env() as never);
  return x;
}

describe('G-8c courier road quest', () => {
  it('is a family side quest that unlocks after the prologue', () => {
    const { s } = start();
    expect(ensureQuests(s).active.courier_road, 'active').toBeTruthy();
    expect(currentStep(s, 'courier_road')?.step.id).toBe('far');
  });

  function pairs(s: ReturnType<typeof room>['s']) {
    const v = s.villages.map((x) => x.id);
    const all: [string, string, number][] = [];
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) all.push([v[i]!, v[j]!, routeMetres(s, v[i]!, v[j]!)]);
    return all.sort((x, y) => x[2] - y[2]);
  }

  it('a short hop is a trip but not a far one; a long route is far', () => {
    const { s } = start();
    const p = pairs(s);
    const [sa, sb, sm] = p[0]!;
    const [la, lb, lm] = p[p.length - 1]!;
    expect(sm).toBeLessThan(COURIER_FAR_M);
    expect(lm).toBeGreaterThanOrEqual(COURIER_FAR_M);
    courierDelivered(s, env() as never, 'dad', sa, sb, 5, false);
    expect(currentStep(s, 'courier_road')?.step.id, 'short hop stays on far').toBe('far');
    courierDelivered(s, env() as never, 'dad', la, lb, 5, false);
    expect(currentStep(s, 'courier_road')?.step.id).toBe('trips');
  });

  it('the chain runs far -> five trips -> rank 2 and pays 80 coins and the courier title once', () => {
    const { s } = start();
    const [la, lb] = pairs(s).pop()!;
    const q = ensureQuests(s);
    const coins0 = acc(s).coins;
    let n = 0;
    while (q.active.courier_road && n++ < 60) {
      s.simTime += 2000; // outside the same-route window, so every trip pays full
      courierDelivered(s, env() as never, 'dad', n % 2 ? la : lb, n % 2 ? lb : la, 40, true);
    }
    expect(q.active.courier_road, 'finished').toBeFalsy();
    expect(q.done.courier_road).not.toBeUndefined();
    expect(courierRank(s, 'dad')).toBeGreaterThanOrEqual(2);
    expect(acc(s).coins - coins0).toBe(80);
    expect(q.flags['title:courier']).toBe(true);
    // later deliveries do not pay again
    courierDelivered(s, env() as never, 'dad', la, lb, 40, true);
    expect(acc(s).coins - coins0).toBe(80);
  });
});
