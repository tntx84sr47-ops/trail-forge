/**
 * ITEMS I-D1/I-D2 rest:
 *  - workshopWorth(…, at) prices at the chosen exchange hub (sell where it is dearest); a non-hub falls back to the nearest;
 *    different hubs give their own regional numbers; the net stays −wage at every hub (IP5 inputs-based refs);
 *  - guideTo(state, v): compass card + distance to a village, `arrived` inside its market pad; unknown village → null.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { exchangeHubs } from '../shared/orderbook.ts';
import { jobQuote } from '../shared/production.ts';
import { compassCard } from '../shared/pack-dest-guide.ts';
import { guideTo, hubFor, workshopWorth } from '../shared/workshop-worth.ts';

describe('I-D1 hub selector', () => {
  it('worth at each hub: own numbers, net −wage everywhere; bad hub → nearest', () => {
    const s = createGame({ seed: 5 }).state;
    const hubs = exchangeHubs(s);
    expect(hubs.length).toBeGreaterThan(1);
    const site = 'tannery:forest';
    const q = jobQuote(s, site, 10);
    const ws = hubs.map((h) => workshopWorth(s, site, 10, q.wage, h)!);
    ws.forEach((w, i) => {
      expect(w.hub).toBe(hubs[i]);
      expect(Math.abs(w.net + q.wage)).toBeLessThanOrEqual(1);
    });
    expect(new Set(ws.map((w) => w.inputs)).size).toBeGreaterThan(1); // regional prices differ
    expect(workshopWorth(s, site, 10, q.wage, 'nowhere')!.hub).toBe(hubFor(s, 'forest'));
    expect(workshopWorth(s, site, 10, q.wage)!.hub).toBe(hubFor(s, 'forest'));
  });
});

describe('I-D2 guide', () => {
  it('compass card and distance to the village, arrived inside the market pad', () => {
    const s = createGame({ seed: 5 }).state;
    const v = s.villages.find((x) => x.id === 'meadow')!;
    s.player.position.x = v.center.x - 300;
    s.player.position.z = v.center.z;
    const g = guideTo(s, 'meadow')!;
    expect(g.card).toBe(compassCard(300, 0));
    expect(g.card).toBe('E');
    expect(g.dist).toBe(300);
    expect(g.arrived).toBe(false);
    s.player.position.x = v.center.x;
    expect(guideTo(s, 'meadow')!.arrived).toBe(true);
    expect(guideTo(s, 'nowhere')).toBeNull();
  });
});
