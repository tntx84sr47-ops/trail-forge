/**
 * Lost Lights Turtle (gentle giant, no attacks): "return 5 lost lights".
 * Five little lights drift 16 m around the arena. Stand on one for 1 s to pick it up; walk within 5 m of the
 * turtle to give it back. Each returned light calms a fifth of the bar; five = calmed. Tools do nothing.
 */
import { chargeStations, mem, near, num, ring, stationsOf, type BossMechanic } from './boss-kit.ts';

export const TURTLE_LIGHTS = 5;
const KEY = 'light';
export const turtleLights = (home: { x: number; z: number }) => ring(home, TURTLE_LIGHTS, 16, 0.3);

export const lostLightsTurtle: BossMechanic = {
  summary: 'Pick up the five lost lights (stand 1 s) and bring each within 5 m of the turtle.',
  tick(c, dt) {
    const m = mem(c.b);
    for (const _ of chargeStations(c.b, KEY, turtleLights(c.b.home), c.live, dt, 1, 1.6)) {
      m.held = num(c.b, 'held') + 1;
      c.env.events.push(c.ev('station', { attack: 'lost_light' }));
    }
    // K5 fix: never hand a light over during the phase pause (it would be used up without calming: a soft-lock).
    while (num(c.b, 'held') > 0 && c.b.mode !== 'phase' && c.live.some((p) => near(p.pos, c.b, 5))) {
      m.held = num(c.b, 'held') - 1;
      m.given = num(c.b, 'given') + 1;
      c.env.events.push(c.ev('offer', { attack: 'lost_light' }));
      if (c.hurt(num(c.b, 'given') >= TURTLE_LIGHTS ? c.b.bar : c.b.barMax / TURTLE_LIGHTS, 'mech')) break;
    }
  },
  hurt: (_c, how, amount) => (how === 'mech' ? amount : 0),
  stations: (b) => stationsOf(b, 'lost_light', KEY, turtleLights(b.home), 1),
};
